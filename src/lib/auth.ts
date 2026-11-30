import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ensureDefaultProject, getOrCreateUser, StoredUser } from "./store";

export const SESSION_COOKIE = "p2s_session";
export const OAUTH_STATE_COOKIE = "p2s_google_oauth";
export const SESSION_TTL_SEC = 24 * 3600; // 24 giờ

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  role: "user" | "admin";
  isDemo?: boolean;
  exp: number;
}

export function getAuthSecret(): string {
  const envSecret = process.env.AUTH_SECRET?.trim();
  if (envSecret) {
    if (process.env.NODE_ENV === "production" && process.env.DEMO_MODE !== "true" &&
      (envSecret.length < 32 || envSecret.includes("prompttosite-dev"))) {
      throw new Error("AUTH_SECRET production không hợp lệ.");
    }
    return envSecret;
  }
  if (process.env.NODE_ENV === "production" && process.env.DEMO_MODE !== "true") {
    throw new Error("Thiếu AUTH_SECRET trong môi trường production.");
  }
  return "prompttosite-dev-auth-secret-key-2026";
}

export function isDemoModeEnabled(): boolean {
  const v = process.env.DEMO_MODE?.trim().toLowerCase();
  if (v === "true" || v === "1") return true;
  if (v === "false" || v === "0") return false;
  return process.env.NODE_ENV !== "production";
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

export function signSessionToken(payload: Omit<SessionUser, "exp">, ttlSec = SESSION_TTL_SEC): string {
  const data: SessionUser = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSec,
  };
  const body = Buffer.from(JSON.stringify(data), "utf-8").toString("base64url");
  const sig = crypto.createHmac("sha256", getAuthSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySessionToken(token?: string | null): SessionUser | null {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = crypto.createHmac("sha256", getAuthSecret()).update(body).digest("base64url");
  try {
    if (
      sig.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
    ) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf-8")) as SessionUser;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SEC,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
}

/**
 * Lấy thông tin người dùng hiện tại từ cookie phiên làm việc.
 * Không tự động đăng nhập ngầm khi thiếu cookie để đảm bảo cô lập dữ liệu thật.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = cookies();
    const raw = cookieStore.get(SESSION_COOKIE)?.value;
    return verifySessionToken(raw);
  } catch {
    return null;
  }
}

export async function createSessionForUser(
  user: StoredUser,
  isDemo = false
): Promise<{ user: StoredUser; token: string; defaultProjectId: string }> {
  const proj = await ensureDefaultProject(user.id);
  const token = signSessionToken({
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    role: user.role,
    isDemo,
  });
  return { user, token, defaultProjectId: proj.id };
}

export async function loginAndCreateDefaultProject(
  email: string,
  fullName?: string,
  isDemo = false
): Promise<{ user: StoredUser; token: string; defaultProjectId: string }> {
  const user = await getOrCreateUser(email, fullName);
  return createSessionForUser(user, isDemo);
}

/** Chỉ cho phép đường dẫn nội bộ dạng `/...` (chặn open-redirect `//evil.com`, `https://...`, `\`). */
export function sanitizeNextPath(raw?: string | null): string | null {
  const s = (raw || "").trim();
  if (!s || s.length > 300) return null;
  if (!s.startsWith("/") || s.startsWith("//") || s.includes("\\")) return null;
  return s;
}

/** Xác định origin chuẩn cho Google OAuth callback (ưu tiên localhost khi chạy cục bộ). */
export function resolveGoogleAuthOrigin(req: Request): string {
  const reqOrigin = new URL(req.url).origin.replace(/\/$/, "");
  const fwdHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").trim();
  const isLocalReq =
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(reqOrigin) ||
    /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(fwdHost);
  if (isLocalReq) {
    return fwdHost ? `http://${fwdHost}` : reqOrigin;
  }
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  if (envUrl) return envUrl;
  const fwdProto = req.headers.get("x-forwarded-proto") || "https";
  return fwdHost ? `${fwdProto}://${fwdHost}` : reqOrigin;
}
