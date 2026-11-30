"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Mail,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Lock,
  CheckCircle2,
  UserPlus,
  LogIn,
  Wand2,
} from "lucide-react";
import { PromptToSiteLogo } from "@/components/Logo";

type AuthTab = "login" | "register" | "magic";

const OAUTH_ERRORS: Record<string, string> = {
  google_not_configured: "Đăng nhập Google tạm chưa được bật trên máy chủ này.",
  google_denied: "Bạn đã hủy đăng nhập Google hoặc Google từ chối cấp quyền.",
  google_state_invalid: "Phiên xác thực Google đã hết hạn. Vui lòng thử lại.",
  google_token_failed: "Không trao đổi được mã xác thực với Google.",
  google_userinfo_failed: "Không lấy được thông tin tài khoản từ Google.",
  google_no_email: "Tài khoản Google không cung cấp địa chỉ email.",
  google_server_error: "Lỗi máy chủ khi đăng nhập Google.",
  invalid_magic_link: "Liên kết đăng nhập không hợp lệ hoặc đã hết hạn (15 phút).",
};

interface LoginClientProps {
  initialDemoMode: boolean;
  initialGoogleEnabled: boolean;
}

function LoginFormContent({ initialDemoMode, initialGoogleEnabled }: LoginClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [authTab, setAuthTab] = useState<AuthTab>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [devMagicLink, setDevMagicLink] = useState("");
  const [demoMode] = useState<boolean>(initialDemoMode);
  const [googleEnabled] = useState<boolean>(initialGoogleEnabled);

  const rawNext = searchParams.get("next")?.trim() || "";
  const safeNext =
    rawNext && rawNext.length <= 300 && rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.includes("\\")
      ? rawNext
      : null;

  useEffect(() => {
    const errCode = searchParams.get("error");
    if (errCode && OAUTH_ERRORS[errCode]) {
      setError(OAUTH_ERRORS[errCode]);
    }
  }, [searchParams]);

  async function handleDemoLogin() {
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "demo" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Không thể bật chế độ dùng thử.");
        setLoading(false);
        return;
      }
      router.push(safeNext || (data.defaultProjectId ? `/?project=${data.defaultProjectId}` : "/"));
      router.refresh();
    } catch {
      setError("Không thể kết nối máy chủ.");
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setDevMagicLink("");
    setLoading(true);

    try {
      if (authTab === "magic") {
        const res = await fetch("/api/auth/magic-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        setLoading(false);
        if (!res.ok) {
          setError(data.error || "Không gửi được Magic Link.");
          return;
        }
        setNotice(data.message || "Vui lòng kiểm tra email của bạn.");
        if (data.devMagicLink) setDevMagicLink(data.devMagicLink);
        return;
      }

      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: authTab === "register" ? "register" : "login",
          email,
          password,
          fullName: authTab === "register" ? fullName : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Đăng nhập thất bại.");
        setLoading(false);
        return;
      }
      router.push(safeNext || (data.defaultProjectId ? `/?project=${data.defaultProjectId}` : "/"));
      router.refresh();
    } catch {
      setError("Không thể kết nối máy chủ.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-10 overflow-x-hidden">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/90 shadow-xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-2xl">
            <PromptToSiteLogo className="w-12 h-12 group-hover:scale-105 transition-transform" />
          </Link>
          <div className="pt-1">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Prompt<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-cyan-600">ToSite</span>
            </h1>
            <p className="text-xs text-slate-500 max-w-xs mt-1">
              Đăng nhập để mở Web Studio, quản lý dự án và khách hàng tiềm năng CRM
            </p>
          </div>
        </div>

        {demoMode && (
          <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200/80 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
              <Sparkles className="w-4 h-4 text-blue-600" />
              <span>Dùng thử nhanh không cần tài khoản</span>
            </div>
            <p className="text-[11px] text-blue-700 leading-relaxed">
              Trải nghiệm ngay Web Studio 9 khối, chỉnh sửa trực quan và CRM trong 24 giờ.
            </p>
            <button
              type="button"
              disabled={loading}
              onClick={handleDemoLogin}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              <span>Vào dùng thử ngay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {googleEnabled && (
          <a
            href={safeNext ? `/api/auth/google?next=${encodeURIComponent(safeNext)}` : "/api/auth/google"}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl border bg-white hover:bg-slate-50 text-slate-700 border-slate-200 text-xs font-semibold transition flex items-center justify-center gap-2.5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
            </svg>
            <span>Tiếp tục với Google</span>
          </a>
        )}

        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => { setAuthTab("login"); setError(""); setNotice(""); }}
            className={`min-h-[40px] py-2 rounded-lg flex items-center justify-center gap-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              authTab === "login" ? "bg-white text-slate-900 shadow-sm" : "text-slate-700 hover:text-slate-900"
            }`}
          >
            <LogIn className="w-3.5 h-3.5" /> Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => { setAuthTab("register"); setError(""); setNotice(""); }}
            className={`min-h-[40px] py-2 rounded-lg flex items-center justify-center gap-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              authTab === "register" ? "bg-white text-slate-900 shadow-sm" : "text-slate-700 hover:text-slate-900"
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" /> Đăng ký
          </button>
          <button
            type="button"
            onClick={() => { setAuthTab("magic"); setError(""); setNotice(""); }}
            className={`min-h-[40px] py-2 rounded-lg flex items-center justify-center gap-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              authTab === "magic" ? "bg-white text-slate-900 shadow-sm" : "text-slate-700 hover:text-slate-900"
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" /> Magic Link
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {authTab === "register" && (
            <div>
              <label htmlFor="auth-fullname" className="block text-xs font-semibold text-slate-700 mb-1">Họ và tên</label>
              <input
                id="auth-fullname"
                name="fullName"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nguyễn Văn A"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1">Địa chỉ Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@congty.vn"
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {authTab !== "magic" && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 mb-1">
                Mật khẩu {authTab === "register" && <span className="text-slate-400 font-normal">(tối thiểu 6 ký tự)</span>}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  name="password"
                  type="password"
                  autoComplete={authTab === "register" ? "new-password" : "current-password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2" role="alert">
              {error}
            </p>
          )}

          {notice && (
            <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5 space-y-1.5" role="status">
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{notice}</span>
              </div>
              {devMagicLink && (
                <a
                  href={devMagicLink}
                  className="inline-flex items-center gap-1 text-blue-700 font-bold underline break-all"
                >
                  Mở liên kết đăng nhập cục bộ ngay
                </a>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
          >
            {loading
              ? "Đang xử lý..."
              : authTab === "register"
              ? "Tạo tài khoản mới"
              : authTab === "magic"
              ? "Gửi liên kết đăng nhập qua Email"
              : "Đăng nhập"}
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 gap-2">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" /> Bảo mật phiên HTTP-only
          </span>
          <Link href="/showcase" className="inline-flex items-center min-h-[44px] text-blue-700 hover:underline font-medium flex-shrink-0">
            Xem trang giới thiệu
          </Link>
        </div>
      </div>
    </div>
  );
}

export function LoginClient(props: LoginClientProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 flex items-center justify-center text-xs text-slate-500">Đang tải...</div>}>
      <LoginFormContent {...props} />
    </Suspense>
  );
}
