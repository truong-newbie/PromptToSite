import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { resetUserAiUsage, updateUserPlan } from "@/lib/store";
import { PlanTier } from "@/lib/types";

export const dynamic = "force-dynamic";

const ALLOWED_TIERS: PlanTier[] = ["free", "starter", "pro", "agency"];

export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const body = await req.json().catch(() => ({}));
  const targetUserId = String(body.userId || "").trim();
  const action = String(body.action || "set_plan").trim();

  if (!targetUserId) {
    return NextResponse.json({ error: "Thiếu userId." }, { status: 400 });
  }

  if (action === "reset_ai") {
    const updated = await resetUserAiUsage(targetUserId);
    return NextResponse.json({ success: true, subscription: updated });
  }

  const planTier = String(body.planTier || "") as PlanTier;
  const months = Math.min(24, Math.max(1, Math.round(Number(body.months) || 1)));
  if (!ALLOWED_TIERS.includes(planTier)) {
    return NextResponse.json({ error: "Gói cước không hợp lệ." }, { status: 400 });
  }

  const updated = await updateUserPlan(targetUserId, planTier, months);
  return NextResponse.json({ success: true, subscription: updated });
}
