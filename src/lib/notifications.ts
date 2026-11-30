import crypto from "crypto";
import { LeadSubmission } from "./types";
import { escapeHtml } from "./blocks/template-engine";

/**
 * Gửi thông báo khách hàng mới qua Email (Resend API) và Webhook (HMAC-SHA256) (Mục C3).
 * Chạy bất đồng bộ để không làm chậm tốc độ phản hồi khi khách bấm gửi form.
 */
export async function sendEmailLeadNotification(
  lead: LeadSubmission,
  recipientEmail: string
): Promise<{ success: boolean; error?: string }> {
  const to = recipientEmail.trim();
  if (!to) return { success: false, error: "Chưa cấu hình địa chỉ email nhận." };

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "PromptToSite <onboarding@resend.dev>";

  if (!apiKey) {
    // Ở môi trường dev chưa có RESEND_API_KEY, ghi log mô phỏng thành công
    console.info(`[Email Notification Demo] Gửi tới ${to}: Khách mới ${lead.fullName} - ${lead.phone}`);
    return { success: true };
  }

  try {
    const html = `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:16px">
        <h2 style="color:#0f172a;margin:0 0 12px">🔔 Khách hàng mới từ ${escapeHtml(lead.projectName || "PromptToSite")}</h2>
        <p style="margin:6px 0"><strong>Họ và tên:</strong> ${escapeHtml(lead.fullName)}</p>
        <p style="margin:6px 0"><strong>Số điện thoại:</strong> <a href="tel:${escapeHtml(lead.phone)}">${escapeHtml(lead.phone)}</a></p>
        <p style="margin:6px 0"><strong>Ghi chú nhu cầu:</strong> ${escapeHtml(lead.note || "Không có")}</p>
        <p style="margin:6px 0;color:#64748b;font-size:12px">Thời gian: ${escapeHtml(lead.submittedAt)}</p>
      </div>
    `;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `[PromptToSite] Khách hàng mới: ${lead.fullName} (${lead.phone})`,
        html,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const errText = await res.text();
      return { success: false, error: `Resend lỗi ${res.status}: ${errText}` };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Lỗi gửi email Resend" };
  }
}

const PRIVATE_HOST_RE = /^(localhost|.*\.localhost|.*\.local|.*\.internal|0\.0\.0\.0|::1)$/i;
const PRIVATE_IPV4_RE = /^(127\.|10\.|169\.254\.|192\.168\.|0\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|172\.(1[6-9]|2\d|3[01])\.)/;
const PRIVATE_IPV6_RE = /^(fc[0-9a-f]{2}:|fd[0-9a-f]{2}:|fe80:|::ffff:(127\.|10\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.))/i;

/** Kiểm tra URL Webhook công khai hợp lệ, chặn đích localhost và dải mạng nội bộ (SSRF). */
export function isSafePublicWebhookUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return Boolean(host && !PRIVATE_HOST_RE.test(host) && !PRIVATE_IPV4_RE.test(host) && !PRIVATE_IPV6_RE.test(host));
}

export async function dispatchLeadWebhook(
  lead: LeadSubmission,
  webhookUrl: string,
  webhookSecret?: string,
  maxRetries = 3
): Promise<{ success: boolean; status?: number; error?: string }> {
  const url = webhookUrl.trim();
  if (!isSafePublicWebhookUrl(url)) {
    return { success: false, error: "URL Webhook không hợp lệ hoặc thuộc mạng nội bộ không được phép" };
  }

  const payload = JSON.stringify({
    event: "lead.created",
    timestamp: new Date().toISOString(),
    lead,
    flat: {
      id: lead.id,
      fullName: lead.fullName,
      phone: lead.phone,
      email: lead.email || "",
      note: lead.note || "",
      projectName: lead.projectName || "",
      siteSlug: lead.siteSlug || "",
      utmSource: lead.attribution?.utmSource || "",
      utmCampaign: lead.attribution?.utmCampaign || "",
      selectedPackage: lead.attribution?.selectedPackage || "",
      abVariant: lead.attribution?.abVariant || "",
      submittedAt: lead.submittedAt,
    },
    site: {
      projectId: lead.projectId,
      projectName: lead.projectName,
      siteSlug: lead.siteSlug,
    },
  });

  const secret = webhookSecret?.trim() || "prompttosite-webhook-secret";
  const signature = crypto.createHmac("sha256", secret).update(payload).digest("hex");

  let lastError = "Không gửi được webhook";
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-P2S-Signature": `sha256=${signature}`,
          "X-P2S-Attempt": String(attempt),
        },
        body: payload,
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        return { success: true, status: res.status };
      }
      lastError = `HTTP ${res.status}`;
    } catch (err: any) {
      lastError = err?.message || "Lỗi kết nối webhook";
    }
    if (attempt < maxRetries) {
      await new Promise((r) => setTimeout(r, attempt * 600));
    }
  }
  return { success: false, error: lastError };
}

/**
 * Gửi email cảm ơn / tài liệu tự động cho khách vừa đăng ký trên Landing Page (Resend API).
 */
export async function sendCustomerAutoReplyEmail(
  lead: LeadSubmission,
  opts: { subject?: string; bodyText?: string; giftUrl?: string; brandName?: string }
): Promise<{ success: boolean; error?: string }> {
  const to = (lead.email || "").trim().toLowerCase();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return { success: false, error: "Khách không để lại email hợp lệ." };
  }

  const brand = (opts.brandName || lead.projectName || "PromptToSite").trim();
  const subject = (opts.subject || `Cảm ơn ${lead.fullName} đã đăng ký tại ${brand}`).trim().slice(0, 140);
  const bodyText = (
    opts.bodyText ||
    `Chào ${lead.fullName},\n\nChúng tôi đã nhận được thông tin đăng ký của bạn và sẽ liên hệ tư vấn trong thời gian sớm nhất.`
  ).trim();
  const safeGiftUrl = opts.giftUrl && /^https?:\/\//i.test(opts.giftUrl.trim()) ? opts.giftUrl.trim() : "";

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "PromptToSite <onboarding@resend.dev>";

  if (!apiKey) {
    console.info(`[Auto-Reply Email Demo] Gửi tới ${to}: ${subject}`);
    return { success: true };
  }

  try {
    const paragraphs = bodyText
      .split(/\n+/)
      .map((p) => `<p style="margin:8px 0;color:#334155;line-height:1.6">${escapeHtml(p)}</p>`)
      .join("");
    const ctaHtml = safeGiftUrl
      ? `<div style="margin:20px 0"><a href="${escapeHtml(safeGiftUrl)}" style="display:inline-block;background:#2563eb;color:#fff;padding:11px 22px;border-radius:10px;text-decoration:none;font-weight:700">Xem tài liệu / Ưu đãi ngay</a></div>`
      : "";
    const html = `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px">
      <h2 style="color:#0f172a;margin:0 0 12px">${escapeHtml(brand)}</h2>
      ${paragraphs}
      ${ctaHtml}
      <p style="margin-top:20px;color:#94a3b8;font-size:12px">Email này được gửi tự động từ ${escapeHtml(brand)}.</p>
    </div>`;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return { success: false, error: `Resend lỗi ${res.status}` };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Lỗi gửi auto-reply" };
  }
}

export function normalizeVnPhoneForCapi(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.startsWith("0") && digits.length >= 9) return `84${digits.slice(1)}`;
  return digits;
}

function sha256Lower(value: string): string {
  return crypto.createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

/**
 * Gửi sự kiện Lead server-side tới Meta Conversions API (CAPI) có chống trùng lặp bằng event_id.
 */
export async function sendMetaCapiLeadEvent(params: {
  pixelId: string;
  accessToken: string;
  eventId: string;
  phone?: string;
  email?: string;
  ip?: string;
  userAgent?: string;
  sourceUrl?: string;
  testEventCode?: string;
}): Promise<{ success: boolean; status?: number; error?: string }> {
  const pixelId = params.pixelId.trim();
  const token = params.accessToken.trim();
  if (!/^\d{5,20}$/.test(pixelId) || !token) {
    return { success: false, error: "Thiếu Pixel ID hợp lệ hoặc Meta CAPI Access Token." };
  }

  const userData: Record<string, any> = {};
  if (params.phone) {
    const normPhone = normalizeVnPhoneForCapi(params.phone);
    if (normPhone) userData.ph = [sha256Lower(normPhone)];
  }
  if (params.email) {
    userData.em = [sha256Lower(params.email)];
  }
  if (params.ip && params.ip !== "unknown") userData.client_ip_address = params.ip;
  if (params.userAgent) userData.client_user_agent = params.userAgent;

  const payload: Record<string, any> = {
    data: [
      {
        event_name: "Lead",
        event_time: Math.floor(Date.now() / 1000),
        event_id: params.eventId,
        action_source: "website",
        ...(params.sourceUrl ? { event_source_url: params.sourceUrl } : {}),
        user_data: userData,
      },
    ],
    ...(params.testEventCode?.trim() ? { test_event_code: params.testEventCode.trim() } : {}),
  };

  try {
    const res = await fetch(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(token)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) {
      return { success: false, status: res.status, error: `Meta CAPI HTTP ${res.status}` };
    }
    return { success: true, status: res.status };
  } catch (err: any) {
    return { success: false, error: err?.message || "Lỗi kết nối Meta CAPI" };
  }
}

/**
 * Gửi email Magic Link đăng nhập (qua Resend API hoặc in URL ở môi trường dev).
 */
export async function sendMagicLinkEmail(
  recipientEmail: string,
  magicUrl: string
): Promise<{ success: boolean; mode: "resend" | "dev"; error?: string }> {
  const to = recipientEmail.trim().toLowerCase();
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "PromptToSite <onboarding@resend.dev>";

  if (!apiKey) {
    console.info(`[PromptToSite Magic Link Dev] Đăng nhập cho ${to}: ${magicUrl}`);
    return { success: true, mode: "dev" };
  }

  try {
    const html = `
      <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px">
        <h2 style="color:#0f172a;margin:0 0 12px">Đăng nhập vào PromptToSite</h2>
        <p style="color:#475569;line-height:1.6">Nhấp vào nút bên dưới để truy cập Web Studio của bạn. Liên kết có hiệu lực trong <strong>15 phút</strong> và chỉ dùng được một lần.</p>
        <div style="margin:24px 0">
          <a href="${escapeHtml(magicUrl)}" style="display:inline-block;background:#1d4ed8;color:#ffffff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:700">Đăng nhập ngay</a>
        </div>
        <p style="color:#94a3b8;font-size:12px">Nếu bạn không yêu cầu đăng nhập, vui lòng bỏ qua email này.</p>
      </div>
    `;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: "[PromptToSite] Liên kết đăng nhập của bạn",
        html,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const errText = await res.text();
      return { success: false, mode: "resend", error: `Resend lỗi ${res.status}: ${errText}` };
    }
    return { success: true, mode: "resend" };
  } catch (err: any) {
    return { success: false, mode: "resend", error: err?.message || "Lỗi gửi email Magic Link" };
  }
}


