import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/crypto";
import { getProjectById, getProjectIntegration, getProjectIntegrations, getSite, saveProjectIntegration } from "@/lib/store";
import { dispatchLeadWebhook, isSafePublicWebhookUrl, sendCustomerAutoReplyEmail, sendEmailLeadNotification, sendMetaCapiLeadEvent } from "@/lib/notifications";

export const dynamic = "force-dynamic";

async function resolveOwnedProjectId(userId: string, rawProjectId: string): Promise<string | null> {
  const requested = rawProjectId.trim();
  if (requested) {
    const owned = await getProjectById(requested, userId);
    return owned ? requested : null;
  }
  const site = await getSite(undefined, userId);
  return site?.projectId || "proj_default";
}

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const projectId = await resolveOwnedProjectId(user.id, searchParams.get("projectId") || "");
  if (!projectId) return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });

  const list = await getProjectIntegrations(projectId);
  const emailInt = list.find((i) => i.type === "email");
  const autoReplyInt = list.find((i) => i.type === "auto_reply");
  const webhookInt = list.find((i) => i.type === "webhook");
  const adsInt = list.find((i) => i.type === "ads");
  const vietqrInt = list.find((i) => i.type === "vietqr");
  const logInt = list.find((i) => i.type === "delivery_log");

  const encSecret = String(webhookInt?.config?.encryptedSecret || "");
  const plainSecret = encSecret ? decryptSecret(encSecret) : "";

  const encCapi = String(adsInt?.config?.encryptedToken || "");
  const plainCapi = encCapi ? decryptSecret(encCapi) : "";

  return NextResponse.json({
    success: true,
    projectId,
    email: {
      recipient: String(emailInt?.config?.recipient || ""),
      isActive: emailInt ? emailInt.isActive : false,
    },
    autoReply: {
      subject: String(autoReplyInt?.config?.subject || ""),
      bodyText: String(autoReplyInt?.config?.bodyText || ""),
      giftUrl: String(autoReplyInt?.config?.giftUrl || ""),
      isActive: autoReplyInt ? autoReplyInt.isActive : false,
    },
    webhook: {
      url: String(webhookInt?.config?.url || ""),
      maskedSecret: plainSecret ? maskSecret(plainSecret) : "",
      isActive: webhookInt ? webhookInt.isActive : false,
    },
    ads: {
      pixelId: String(adsInt?.config?.pixelId || ""),
      maskedToken: plainCapi ? maskSecret(plainCapi) : "",
      testEventCode: String(adsInt?.config?.testEventCode || ""),
      isActive: adsInt ? adsInt.isActive : false,
    },
    vietqr: {
      bankId: String(vietqrInt?.config?.bankId || "MB"),
      accountNo: String(vietqrInt?.config?.accountNo || ""),
      accountName: String(vietqrInt?.config?.accountName || ""),
      defaultAmount: Number(vietqrInt?.config?.defaultAmount || 500000),
      isActive: vietqrInt ? vietqrInt.isActive : false,
    },
    recentDeliveries: Array.isArray(logInt?.config?.recentDeliveries) ? logInt!.config.recentDeliveries : [],
  });
}

export async function PUT(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

    const body = await req.json();
    const projectId = await resolveOwnedProjectId(user.id, String(body.projectId || ""));
    if (!projectId) return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });

    const type = body.type as "email" | "auto_reply" | "webhook" | "ads" | "vietqr";
    if (type === "vietqr") {
      const bankId = String(body.bankId || "MB").trim().toUpperCase().slice(0, 16);
      const accountNo = String(body.accountNo || "").replace(/\s+/g, "").slice(0, 32);
      const accountName = String(body.accountName || "").trim().toUpperCase().slice(0, 80);
      const defaultAmount = Math.max(0, Math.round(Number(body.defaultAmount) || 0));
      const isActive = Boolean(body.isActive && accountNo);
      await saveProjectIntegration(projectId, "vietqr", { bankId, accountNo, accountName, defaultAmount }, isActive);
      return NextResponse.json({ success: true, type: "vietqr", bankId, accountNo, accountName, defaultAmount, isActive });
    }
    if (type === "email") {
      const recipient = String(body.recipient || "").trim();
      const isActive = Boolean(body.isActive);
      await saveProjectIntegration(projectId, "email", { recipient }, isActive);
      return NextResponse.json({ success: true, type: "email", recipient, isActive });
    }

    if (type === "auto_reply") {
      const subject = String(body.subject || "").trim().slice(0, 140);
      const bodyText = String(body.bodyText || "").trim().slice(0, 1200);
      const giftUrl = String(body.giftUrl || "").trim().slice(0, 300);
      const isActive = Boolean(body.isActive);
      await saveProjectIntegration(projectId, "auto_reply", { subject, bodyText, giftUrl }, isActive);
      return NextResponse.json({ success: true, type: "auto_reply", subject, bodyText, giftUrl, isActive });
    }

    if (type === "webhook") {
      const url = String(body.url || "").trim();
      const isActive = Boolean(body.isActive);
      if ((url || isActive) && !isSafePublicWebhookUrl(url)) {
        return NextResponse.json(
          { error: "URL Webhook không hợp lệ hoặc thuộc mạng nội bộ không được phép" },
          { status: 400 }
        );
      }
      const existing = await getProjectIntegration(projectId, "webhook");
      const prevEnc = String(existing?.config?.encryptedSecret || "");
      const rawSecret = typeof body.secret === "string" ? body.secret.trim() : "";
      const encryptedSecret = rawSecret ? encryptSecret(rawSecret) : prevEnc;
      await saveProjectIntegration(projectId, "webhook", { url, encryptedSecret }, isActive);
      const plain = encryptedSecret ? decryptSecret(encryptedSecret) : "";
      return NextResponse.json({
        success: true,
        type: "webhook",
        url,
        maskedSecret: plain ? maskSecret(plain) : "",
        isActive,
      });
    }

    if (type === "ads") {
      const existing = await getProjectIntegration(projectId, "ads");
      const prevEnc = String(existing?.config?.encryptedToken || "");
      const pixelId = String(body.pixelId || "").trim().replace(/[^\d]/g, "").slice(0, 20);
      const rawToken = typeof body.accessToken === "string" ? body.accessToken.trim() : "";
      const encryptedToken = rawToken ? encryptSecret(rawToken) : prevEnc;
      const testEventCode = String(body.testEventCode || "").trim().slice(0, 40);
      const isActive = Boolean(body.isActive);
      await saveProjectIntegration(projectId, "ads", { pixelId, encryptedToken, testEventCode }, isActive);
      const plain = encryptedToken ? decryptSecret(encryptedToken) : "";
      return NextResponse.json({
        success: true,
        type: "ads",
        pixelId,
        maskedToken: plain ? maskSecret(plain) : "",
        testEventCode,
        isActive,
      });
    }

    return NextResponse.json({ error: "Loại tích hợp không hợp lệ" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Lưu tích hợp thất bại" }, { status: 400 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

    const body = await req.json();
    const projectId = await resolveOwnedProjectId(user.id, String(body.projectId || ""));
    if (!projectId) return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });

    const type = body.type as "email" | "auto_reply" | "webhook" | "ads";
    const sampleLead = {
      id: "lead_test_sample",
      projectId,
      projectName: "Dự án thử nghiệm PromptToSite",
      fullName: "Nguyễn Văn An (Khách thử)",
      phone: "0988123456",
      email: String(body.testEmail || user.email || "demo@prompttosite.vn"),
      note: "Kiểm tra kết nối thông báo tự động",
      submittedAt: new Date().toLocaleString("vi-VN"),
    };

    if (type === "email") {
      const res = await sendEmailLeadNotification(sampleLead, String(body.recipient || ""));
      return NextResponse.json(res, { status: res.success ? 200 : 400 });
    }

    if (type === "auto_reply") {
      const res = await sendCustomerAutoReplyEmail(sampleLead, {
        subject: String(body.subject || ""),
        bodyText: String(body.bodyText || ""),
        giftUrl: String(body.giftUrl || ""),
      });
      return NextResponse.json(res, { status: res.success ? 200 : 400 });
    }

    if (type === "webhook") {
      const existing = await getProjectIntegration(projectId, "webhook");
      const targetUrl = String(body.url || existing?.config?.url || "").trim();
      const rawSecret =
        typeof body.secret === "string" && body.secret.trim()
          ? body.secret.trim()
          : existing?.config?.encryptedSecret
            ? decryptSecret(String(existing.config.encryptedSecret))
            : "";
      const res = await dispatchLeadWebhook(sampleLead, targetUrl, rawSecret, 1);
      return NextResponse.json(res, { status: res.success ? 200 : 400 });
    }

    if (type === "ads") {
      const existing = await getProjectIntegration(projectId, "ads");
      const rawToken = typeof body.accessToken === "string" && body.accessToken.trim()
        ? body.accessToken.trim()
        : existing?.config?.encryptedToken
          ? decryptSecret(String(existing.config.encryptedToken))
          : "";
      const res = await sendMetaCapiLeadEvent({
        pixelId: String(body.pixelId || existing?.config?.pixelId || ""),
        accessToken: rawToken,
        eventId: `test_${Date.now()}`,
        phone: sampleLead.phone,
        email: sampleLead.email,
        testEventCode: String(body.testEventCode || existing?.config?.testEventCode || ""),
      });
      return NextResponse.json(res, { status: res.success ? 200 : 400 });
    }

    return NextResponse.json({ error: "Loại thử nghiệm không hợp lệ" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Lỗi gửi thử" }, { status: 500 });
  }
}

