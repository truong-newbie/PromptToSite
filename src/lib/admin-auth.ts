import { NextResponse } from "next/server";
import { getCurrentUser, type SessionUser } from "./auth";
import { getUserById } from "./store/users";

function isEmailInAdminList(email: string): boolean {
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return false;
  const allowed = new Set(
    raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  return allowed.has(email.toLowerCase());
}

export function isAdminUser(user: SessionUser | null): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  return isEmailInAdminList(user.email);
}

/**
 * Kiểm tra quyền admin trực tiếp từ DB (ngoài ADMIN_EMAILS) để khi vừa cấp `role = 'admin'`
 * trong database thì chỉ cần F5 là có hiệu lực ngay, không cần đăng xuất/đăng nhập lại.
 */
export async function resolveIsAdminUser(user: SessionUser | null): Promise<boolean> {
  if (!user) return false;
  if (isEmailInAdminList(user.email)) return true;
  const dbUser = await getUserById(user.id).catch(() => null);
  if (dbUser) return dbUser.role === "admin";
  return user.role === "admin";
}

/**
 * Guard dùng chung cho mọi route `/api/admin/*`: trả 401 nếu chưa đăng nhập, 403 nếu không phải admin.
 */
export async function requireAdmin(): Promise<
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, response: NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 }) };
  }
  if (!(await resolveIsAdminUser(user))) {
    return { ok: false, response: NextResponse.json({ error: "Bạn không có quyền thực hiện thao tác quản trị." }, { status: 403 }) };
  }
  return { ok: true, user };
}
