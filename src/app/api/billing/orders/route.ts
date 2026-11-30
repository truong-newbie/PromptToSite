import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUsageSummary } from "@/lib/quota";
import { getPayosPaymentStatus, isPayosConfigured } from "@/lib/payos";
import { getBillingOrderByCode, listBillingOrders, markOrderPaid } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ authenticated: false, payosConfigured: isPayosConfigured() }, { status: 401 });
  }

  const url = new URL(req.url);
  const checkOrderCode = Number(url.searchParams.get("orderCode") || 0);
  let checkedOrder = null;

  if (Number.isFinite(checkOrderCode) && checkOrderCode > 0) {
    const existing = await getBillingOrderByCode(checkOrderCode);
    if (existing && existing.userId === user.id) {
      checkedOrder = existing;
      // Fallback đối soát trực tiếp server-to-server nếu webhook PayOS đến chậm
      if (existing.status === "pending" && isPayosConfigured()) {
        const payosInfo = await getPayosPaymentStatus(checkOrderCode);
        if (payosInfo && payosInfo.status === "PAID" && payosInfo.amountPaid >= existing.amount) {
          const updated = await markOrderPaid(checkOrderCode);
          if (updated) checkedOrder = updated;
        }
      }
    }
  }

  const [summary, orders] = await Promise.all([
    getUsageSummary(user.id),
    listBillingOrders(user.id),
  ]);

  return NextResponse.json({
    success: true,
    authenticated: true,
    payosConfigured: isPayosConfigured(),
    ...(checkedOrder ? { checkedOrder } : {}),
    ...summary,
    orders,
  });
}
