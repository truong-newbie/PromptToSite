import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createPayosPaymentLink } from "@/lib/payos";
import { PLAN_LIMITS, createBillingOrder } from "@/lib/store";
import { PlanTier } from "@/lib/types";

export const dynamic = "force-dynamic";

const PAID_TIERS: PlanTier[] = ["starter", "pro", "agency"];

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Vui lòng đăng nhập để nâng cấp gói." }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const planTier = String(body.planTier || "") as PlanTier;
    if (!PAID_TIERS.includes(planTier)) {
      return NextResponse.json({ error: "Gói nâng cấp không hợp lệ." }, { status: 400 });
    }

    const plan = PLAN_LIMITS[planTier];
    const order = await createBillingOrder(user.id, planTier, plan.priceVnd);

    const origin = (process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(req.url).origin).replace(/\/$/, "");
    const returnUrl = `${origin}/pricing?status=PAID&orderCode=${order.orderCode}`;
    const cancelUrl = `${origin}/pricing?status=CANCELLED&orderCode=${order.orderCode}`;

    const link = await createPayosPaymentLink({
      orderCode: order.orderCode,
      amount: plan.priceVnd,
      description: `P2S ${planTier.toUpperCase()} ${String(order.orderCode).slice(-5)}`,
      returnUrl,
      cancelUrl,
    });

    return NextResponse.json({
      success: true,
      orderCode: order.orderCode,
      planTier,
      planName: plan.name,
      amount: link.amount,
      description: link.description,
      checkoutUrl: link.checkoutUrl,
      qrCode: link.qrCode,
      bin: link.bin,
      accountNumber: link.accountNumber,
      accountName: link.accountName,
      sandboxMode: link.sandboxMode,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Không khởi tạo được thanh toán PayOS." }, { status: 500 });
  }
}
