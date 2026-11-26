import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/ratelimit";
import { createMagicLinkToken } from "@/lib/store";
import { sendMagicLinkEmail } from "@/lib/notifications";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    const rl = await checkRateLimit(`magic:${ip}`, 5, 60);
    if (rl.limited) {
      return NextResponse.json(
        { error: "Bạn gửi quá nhiều yêu cầu, vui lòng thử lại sau 1 phút." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    if (!email || !EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Địa chỉ email không hợp lệ." }, { status: 400 });
    }

    const rawToken = await createMagicLinkToken(email, 15);
    const origin = (process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(req.url).origin).replace(/\/$/, "");
    const magicUrl = `${origin}/api/auth/magic-link/verify?token=${encodeURIComponent(rawToken)}`;

    const mail = await sendMagicLinkEmail(email, magicUrl);
    if (!mail.success) {
      return NextResponse.json({ error: mail.error || "Không gửi được email đăng nhập." }, { status: 500 });
    }

    const isDevLocal = process.env.NODE_ENV !== "production" && mail.mode === "dev";
    return NextResponse.json({
      success: true,
      mode: mail.mode,
      message:
        mail.mode === "resend"
          ? "Đã gửi liên kết đăng nhập tới email của bạn (hiệu lực 15 phút)."
          : "Chế độ dev: chưa cấu hình RESEND_API_KEY nên đã tạo liên kết dùng thử cục bộ.",
      ...(isDevLocal ? { devMagicLink: magicUrl } : {}),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Lỗi tạo Magic Link" }, { status: 500 });
  }
}
