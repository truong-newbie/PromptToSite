import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUsageSummary } from "@/lib/quota";
import { isPayosConfigured } from "@/lib/payos";
import { listBillingOrders } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ authenticated: false, payosConfigured: isPayosConfigured() }, { status: 401 });
  }

  const [summary, orders] = await Promise.all([
    getUsageSummary(user.id),
    listBillingOrders(user.id),
  ]);

  return NextResponse.json({
    success: true,
    authenticated: true,
    payosConfigured: isPayosConfigured(),
    ...summary,
    orders,
  });
}
