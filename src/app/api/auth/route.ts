import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  createSessionForUser,
  getCurrentUser,
  isDemoModeEnabled,
  isGoogleOAuthConfigured,
  loginAndCreateDefaultProject,
  setSessionCookie,
} from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { resolveIsAdminUser } from "@/lib/admin-auth";
import { isHarnessEnabled } from "@/lib/harness-client";
import { checkRateLimit } from "@/lib/ratelimit";
import {
  PLAN_LIMITS,
  createUserWithPassword,
  getUserByEmail,
  getUserSubscription,
} from "@/lib/store";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET() {
  const demoMode = isDemoModeEnabled();
  const googleEnabled = isGoogleOAuthConfigured();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { authenticated: false, demoMode, googleEnabled },
      { status: 401 }
    );
  }
  const [subscription, isAdmin] = await Promise.all([
    getUserSubscription(user.id),
    resolveIsAdminUser(user),
  ]);
  const planInfo = PLAN_LIMITS[subscription.planTier] || PLAN_LIMITS.free;
  return NextResponse.json({
    authenticated: true,
    user,
    isAdmin,
    subscription,
    planInfo,
    systemAiEnabled: Boolean(
      process.env.GEMINI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim() || isHarnessEnabled()
    ),
    demoMode,
    googleEnabled,
  });
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    const rl = await checkRateLimit(`auth:${ip}`, 15, 60);
    if (rl.limited) {
      return NextResponse.json(
        { error: "Bạn thao tác quá nhanh, vui lòng thử lại sau 1 phút." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const mode = String(body.mode || "login");

    if (mode === "google") {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập Google qua đường dẫn /api/auth/google." },
        { status: 400 }
      );
    }

    if (mode === "demo") {
      if (!isDemoModeEnabled()) {
        return NextResponse.json({ error: "Chế độ dùng thử đang tắt." }, { status: 403 });
      }
      const { user, token, defaultProjectId } = await loginAndCreateDefaultProject(
        "demo@prompttosite.vn",
        "Khách Dùng Thử (BGK Demo)",
        true
      );
      const res = NextResponse.json({
        success: true,
        user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role, isDemo: true },
        defaultProjectId,
      });
      setSessionCookie(res, token);
      return res;
    }

    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const fullName = String(body.fullName || "").trim().slice(0, 80);

    if (!email || !EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Vui lòng nhập địa chỉ email hợp lệ." }, { status: 400 });
    }

    if (mode === "register") {
      if (password.length < 6) {
        return NextResponse.json(
          { error: "Mật khẩu phải có ít nhất 6 ký tự." },
          { status: 400 }
        );
      }
      const existing = await getUserByEmail(email);
      if (existing) {
        return NextResponse.json(
          { error: "Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng Magic Link." },
          { status: 409 }
        );
      }
      const passwordHash = await hashPassword(password);
      const created = await createUserWithPassword({ email, fullName, passwordHash });
      const { token, defaultProjectId } = await createSessionForUser(created, false);
      const res = NextResponse.json({
        success: true,
        user: { id: created.id, email: created.email, fullName: created.fullName, role: created.role },
        defaultProjectId,
      });
      setSessionCookie(res, token);
      return res;
    }

    // mode === "login"
    if (!password) {
      return NextResponse.json(
        { error: "Vui lòng nhập mật khẩu (hoặc chuyển sang đăng nhập bằng Magic Link)." },
        { status: 400 }
      );
    }
    const existing = await getUserByEmail(email);
    if (!existing || !(await verifyPassword(password, existing.passwordHash))) {
      return NextResponse.json(
        { error: "Email hoặc mật khẩu không chính xác." },
        { status: 401 }
      );
    }

    const { token, defaultProjectId } = await createSessionForUser(existing, false);
    const res = NextResponse.json({
      success: true,
      user: {
        id: existing.id,
        email: existing.email,
        fullName: existing.fullName,
        avatarUrl: existing.avatarUrl,
        role: existing.role,
      },
      defaultProjectId,
    });
    setSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("Lỗi đăng nhập:", err);
    return NextResponse.json({ error: "Không thể đăng nhập lúc này." }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  clearSessionCookie(res);
  return res;
}
