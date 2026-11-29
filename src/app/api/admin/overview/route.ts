import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { resolveIsAdminUser } from "@/lib/admin-auth";
import { getAdminOverview } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!(await resolveIsAdminUser(user))) {
    return NextResponse.json({ error: "Bạn không có quyền truy cập trang quản trị." }, { status: 403 });
  }
  const overview = await getAdminOverview();
  return NextResponse.json({ success: true, ...overview });
}
