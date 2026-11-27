import { NextResponse } from "next/server";
import { sendTelegramNotification } from "@/lib/telegram";
import { addLead, getLeads, getProjectById, getProjectIntegration, getPublished, getSite, incrementLeadUsage, saveProjectIntegration } from "@/lib/store";
import { decryptSecret } from "@/lib/crypto";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit, getTrustedClientIp } from "@/lib/ratelimit";
import { dispatchLeadWebhook, sendCustomerAutoReplyEmail, sendEmailLeadNotification, sendMetaCapiLeadEvent } from "@/lib/notifications";
import { applyLeadSoftCap, getLeadVisibilityQuota } from "@/lib/quota";

export const dynamic = "force-dynamic";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

const PHONE_RE = /^(\+84|0)\d{9,10}$/;

export async function POST(req: Request) {
  try {
    const ip = getTrustedClientIp(req);
    const rl = await checkRateLimit(`leads:${ip}`, 10, 60);
    if (rl.limited) {
      return NextResponse.json({ error: "Bạn gửi quá nhanh, vui lòng thử lại sau ít phút." }, { status: 429, headers: CORS });
    }

    const body = await req.json();
    if (body.website || body.honeypot) {
      return NextResponse.json({ success: true }, { status: 200, headers: CORS });
    }
    const fullName = String(body.fullName ?? "").trim().slice(0, 80);
    const phone = String(body.phone ?? "").replace(/[\s.\-]/g, "");
    const rawEmail = String(body.email ?? "").trim().toLowerCase().slice(0, 120);
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : undefined;
    const note = String(body.note ?? "").trim().slice(0, 300);
    const brandName = String(body.brandName ?? "").trim().slice(0, 80);
    const eventId = String(body.eventId ?? "").trim().slice(0, 80) || `lead_${Date.now()}`;
    const sourceUrl = typeof body.sourceUrl === "string" && /^https?:\/\//i.test(body.sourceUrl) ? body.sourceUrl.slice(0, 300) : undefined;

    if (fullName.length < 2) {
      return NextResponse.json({ error: "Vui lòng nhập họ và tên." }, { status: 400, headers: CORS });
    }
    if (!PHONE_RE.test(phone)) {
      return NextResponse.json({ error: "Số điện thoại không hợp lệ." }, { status: 400, headers: CORS });
    }

    const siteSlug = new URL(req.url).searchParams.get("site") || undefined;
    const published = siteSlug ? await getPublished(siteSlug) : null;
    if (published) {
      const siteRl = await checkRateLimit(`leads:site:${published.slug}:${ip}`, 30, 60);
      if (siteRl.limited) return NextResponse.json({ error: "Bạn gửi quá nhanh, vui lòng thử lại sau." }, { status: 429, headers: CORS });
    }
    let currentSite = null;
    if (!published) {
      const caller = await getCurrentUser();
      if (!caller || !body.projectId) {
        return NextResponse.json({ error: "Trang chưa được xuất bản." }, { status: 400, headers: CORS });
      }
      currentSite = await getSite(body.projectId, caller.id);
      if (!currentSite) {
        return NextResponse.json({ error: "Không tìm thấy dự án hợp lệ." }, { status: 403, headers: CORS });
      }
    }
    const projectId = published?.projectId || currentSite?.projectId || "proj_default";

    // Tra cứu cấu hình Telegram đã mã hóa từ phía máy chủ theo projectId (A4)
    let botToken: string | undefined;
    let chatId: string | undefined;
    const tgIntegration = await getProjectIntegration(projectId, "telegram");
    if (tgIntegration && tgIntegration.isActive && tgIntegration.config) {
      const enc = String(tgIntegration.config.encryptedToken || "");
      botToken = enc ? decryptSecret(enc) : undefined;
      chatId = tgIntegration.config.chatId ? String(tgIntegration.config.chatId) : undefined;
    }
    // Hỗ trợ tương thích ngược nếu bản xuất bản cũ có lưu telegram
    if (!botToken && published?.telegram?.botToken) botToken = published.telegram.botToken;
    if (!chatId && published?.telegram?.chatId) chatId = published.telegram.chatId;

    const rawAttr = body.attribution && typeof body.attribution === "object" ? body.attribution : null;
    const pickAttr = (k: string, max = 100) =>
      rawAttr && typeof rawAttr[k] === "string" && rawAttr[k].trim() ? rawAttr[k].trim().slice(0, max) : undefined;
    const attribution = rawAttr
      ? {
          ...(pickAttr("utmSource") ? { utmSource: pickAttr("utmSource") } : {}),
          ...(pickAttr("utmMedium") ? { utmMedium: pickAttr("utmMedium") } : {}),
          ...(pickAttr("utmCampaign") ? { utmCampaign: pickAttr("utmCampaign") } : {}),
          ...(pickAttr("utmContent") ? { utmContent: pickAttr("utmContent") } : {}),
          ...(pickAttr("utmTerm") ? { utmTerm: pickAttr("utmTerm") } : {}),
          ...(pickAttr("referrer", 200) ? { referrer: pickAttr("referrer", 200) } : {}),
          ...(pickAttr("selectedPackage") ? { selectedPackage: pickAttr("selectedPackage") } : {}),
          ...(rawAttr.abVariant === "A" || rawAttr.abVariant === "B" ? { abVariant: rawAttr.abVariant as "A" | "B" } : {}),
        }
      : undefined;

    const lead = await addLead({
      projectId,
      projectName: brandName || published?.brandName || currentSite?.name || "Landing Page Bán Hàng",
      siteSlug,
      fullName,
      phone,
      email,
      note,
      consentAt: body.consentAt || new Date().toISOString(),
      ipAddress: ip,
      userAgent: req.headers.get("user-agent") || undefined,
      attribution: attribution && Object.keys(attribution).length > 0 ? attribution : undefined,
    });

    let visibleLead = lead;
    if (projectId && projectId !== "proj_default") {
      const ownerProj = await getProjectById(projectId).catch(() => null);
      if (ownerProj?.userId) {
        await incrementLeadUsage(ownerProj.userId);
        [visibleLead] = await applyLeadSoftCap(ownerProj.userId, [lead]);
      }
    }

    const telegramNotification = await sendTelegramNotification(visibleLead, botToken, chatId);

    // Gửi thông báo Email, Auto-Reply, Webhook & Meta CAPI bất đồng bộ (không chặn phản hồi form của khách)
    void (async () => {
      try {
        const [emailInt, autoReplyInt, webhookInt, adsInt, logInt] = await Promise.all([
          getProjectIntegration(projectId, "email"),
          getProjectIntegration(projectId, "auto_reply"),
          getProjectIntegration(projectId, "webhook"),
          getProjectIntegration(projectId, "ads"),
          getProjectIntegration(projectId, "delivery_log"),
        ]);
        const newLogs: { at: string; channel: string; ok: boolean; status?: number; error?: string }[] = [];
        const nowIso = new Date().toISOString();

        if (emailInt?.isActive && emailInt.config?.recipient) {
          const r = await sendEmailLeadNotification(visibleLead, String(emailInt.config.recipient));
          newLogs.push({ at: nowIso, channel: "email", ok: r.success, error: r.error });
        }
        if (autoReplyInt?.isActive && visibleLead.email) {
          const r = await sendCustomerAutoReplyEmail(visibleLead, {
            subject: String(autoReplyInt.config?.subject || ""),
            bodyText: String(autoReplyInt.config?.bodyText || ""),
            giftUrl: String(autoReplyInt.config?.giftUrl || ""),
            brandName: visibleLead.projectName,
          });
          newLogs.push({ at: nowIso, channel: "auto_reply", ok: r.success, error: r.error });
        }
        if (webhookInt?.isActive && webhookInt.config?.url) {
          const encSec = String(webhookInt.config.encryptedSecret || "");
          const sec = encSec ? decryptSecret(encSec) : "";
          const r = await dispatchLeadWebhook(visibleLead, String(webhookInt.config.url), sec, 3);
          newLogs.push({ at: nowIso, channel: "webhook", ok: r.success, status: r.status, error: r.error });
        }
        if (adsInt?.isActive && adsInt.config?.pixelId && adsInt.config?.encryptedToken) {
          const accessToken = decryptSecret(String(adsInt.config.encryptedToken));
          const r = await sendMetaCapiLeadEvent({
            pixelId: String(adsInt.config.pixelId),
            accessToken,
            eventId,
            phone: lead.phone,
            email: lead.email,
            ip,
            userAgent: req.headers.get("user-agent") || undefined,
            sourceUrl,
            testEventCode: String(adsInt.config.testEventCode || ""),
          });
          newLogs.push({ at: nowIso, channel: "meta_capi", ok: r.success, status: r.status, error: r.error });
        }

        if (newLogs.length > 0 && projectId && projectId !== "proj_default") {
          const prev = Array.isArray(logInt?.config?.recentDeliveries) ? logInt!.config.recentDeliveries : [];
          const merged = [...newLogs, ...prev].slice(0, 20);
          await saveProjectIntegration(projectId, "delivery_log", { recentDeliveries: merged }, true);
        }
      } catch {
        // Không làm ảnh hưởng luồng chính
      }
    })();

    return NextResponse.json(
      { success: true, lead: visibleLead, telegramNotification, totalLeads: (await getLeads({ projectId })).length },
      { headers: CORS }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Lỗi xử lý Lead" }, { status: 500, headers: CORS });
  }
}

// Chặn công thức Excel (=, +, -, @) trong ô CSV do khách nhập.
function csvCell(value: unknown): string {
  let s = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") || undefined;
    const allUserLeads = await getLeads({ userId: user.id });
    const leadQuota = await getLeadVisibilityQuota(user.id, allUserLeads);
    const rawLeads = projectId && projectId !== "all"
      ? allUserLeads.filter((l) => l.projectId === projectId)
      : allUserLeads;
    const leads = await applyLeadSoftCap(user.id, rawLeads, leadQuota);

    if (searchParams.get("export") === "csv") {
      if (leadQuota.lockedCount > 0) {
        return NextResponse.json(
          { error: "Gói hiện tại đã đạt giới hạn Lead. Vui lòng nâng cấp để xuất toàn bộ CRM.", upgradeRequired: true, limitType: "leads" },
          { status: 402 }
        );
      }
      const header = [
        "STT",
        "Thời Gian Đăng Ký",
        "Họ Và Tên",
        "Số Điện Thoại",
        "Email",
        "Trạng Thái",
        "Ghi Chú Nhu Cầu",
        "Ghi Chú Sale",
        "Hẹn Gọi Lại",
        "Dự Án / Thương Hiệu",
        "Nguồn (UTM Source)",
        "Chiến dịch (UTM Campaign)",
        "Gói quan tâm",
        "Biến thể A/B",
      ]
        .map(csvCell)
        .join(",");
      const rows = leads.map((l, i) =>
        [
          i + 1,
          l.submittedAt,
          l.fullName,
          `'${l.phone}`,
          l.email || "",
          l.status || "new",
          l.note,
          l.staffNote || "",
          l.followUpAt || "",
          l.projectName,
          l.attribution?.utmSource || "",
          l.attribution?.utmCampaign || "",
          l.attribution?.selectedPackage || "",
          l.attribution?.abVariant || "",
        ]
          .map(csvCell)
          .join(",")
      );
      const csv = "\uFEFF" + [header, ...rows].join("\r\n") + "\r\n";

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="PromptToSite_Leads_${Date.now()}.csv"`,
        },
      });
    }

    return NextResponse.json({
      success: true,
      leads,
      total: leads.length,
      leadQuota: {
        used: leadQuota.leadsThisMonth,
        limit: leadQuota.maxLeadsPerMonth,
        lockedCount: leadQuota.lockedCount,
        planName: leadQuota.planName,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Lỗi lấy danh sách Lead" }, { status: 500 });
  }
}
