import type { SessionUser } from "./auth";

export function isAdminUser(user: SessionUser | null): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return false;
  const allowed = new Set(
    raw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  return allowed.has(user.email.toLowerCase());
}
