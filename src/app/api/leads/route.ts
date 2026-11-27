import { NextResponse } from "next/server";
import { sendTelegramNotification } from "@/lib/telegram";
import { addLead, getLeads, getProjectById, getProjectIntegration, getPublished, getSite, incrementLeadUsage } from "@/lib/store";
import { decryptSecret } from "@/lib/crypto";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit, getTrustedClientIp } from "@/lib/ratelimit";
import { dispatchLeadWebhook, sendEmailLeadNotification } from "@/lib/notifications";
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
    const note = String(body.note ?? "").trim().slice(0, 300);
    const brandName = String(body.brandName ?? "").trim().slice(0, 80);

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

    // Gửi thông báo Email & Webhook bất đồng bộ (không chặn phản hồi form của khách) (C3)
    void (async () => {
      try {
        const [emailInt, webhookInt] = await Promise.all([
          getProjectIntegration(projectId, "email"),
          getProjectIntegration(projectId, "webhook"),
        ]);
        if (emailInt?.isActive && emailInt.config?.recipient) {
          await sendEmailLeadNotification(visibleLead, String(emailInt.config.recipient));
        }
        if (webhookInt?.isActive && webhookInt.config?.url) {
          const encSec = String(webhookInt.config.encryptedSecret || "");
          const sec = encSec ? decryptSecret(encSec) : "";
          await dispatchLeadWebhook(visibleLead, String(webhookInt.config.url), sec, 3);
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
        "Ghi Chú Nhu Cầu",
        "Dự Án / Thương Hiệu",
        "Nguồn (UTM Source)",
        "Chiến dịch (UTM Campaign)",
        "Gói quan tâm",
      ]
        .map(csvCell)
        .join(",");
      const rows = leads.map((l, i) =>
        [
          i + 1,
          l.submittedAt,
          l.fullName,
          `'${l.phone}`,
          l.note,
          l.projectName,
          l.attribution?.utmSource || "",
          l.attribution?.utmCampaign || "",
          l.attribution?.selectedPackage || "",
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
