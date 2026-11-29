import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { resolveIsAdminUser } from "@/lib/admin-auth";
import { updateUserPlan } from "@/lib/store";
import { PlanTier } from "@/lib/types";

export const dynamic = "force-dynamic";

const ALLOWED_TIERS: PlanTier[] = ["free", "starter", "pro", "agency"];

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!(await resolveIsAdminUser(user))) {
    return NextResponse.json({ error: "Bạn không có quyền thực hiện thao tác này." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const targetUserId = String(body.userId || "").trim();
  const planTier = String(body.planTier || "") as PlanTier;
  const months = Math.min(24, Math.max(1, Math.round(Number(body.months) || 1)));

  if (!targetUserId || !ALLOWED_TIERS.includes(planTier)) {
    return NextResponse.json({ error: "Thiếu userId hoặc gói cước không hợp lệ." }, { status: 400 });
  }

  const updated = await updateUserPlan(targetUserId, planTier);
  return NextResponse.json({ success: true, subscription: updated });
}
