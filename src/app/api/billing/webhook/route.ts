import { NextRequest, NextResponse } from "next/server";
import { isPayosConfigured, verifyPayosWebhookSignature } from "@/lib/payos";
import { getBillingOrderByCode, markOrderPaid } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json().catch(() => null);
    if (!payload || typeof payload !== "object") {
      return NextResponse.json({ error: "Invalid webhook body" }, { status: 400 });
    }

    const data = payload.data as Record<string, any> | undefined;
    const signature = String(payload.signature || "");

    // Bắt buộc kiểm tra chữ ký HMAC-SHA256 từ PayOS
    if (isPayosConfigured() || process.env.PAYOS_CHECKSUM_KEY?.trim()) {
      if (!data || !verifyPayosWebhookSignature(data, signature)) {
        return NextResponse.json({ error: "Invalid PayOS webhook signature" }, { status: 401 });
      }
    } else if (process.env.NODE_ENV === "production" || !payload.sandboxApprove) {
      return NextResponse.json({ error: "PayOS chưa được cấu hình trên máy chủ" }, { status: 401 });
    }

    const orderCode = Number(data?.orderCode ?? payload.orderCode);
    if (!Number.isFinite(orderCode)) {
      return NextResponse.json({ error: "Missing orderCode" }, { status: 400 });
    }

    const order = await getBillingOrderByCode(orderCode);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Idempotency: nếu đơn đã thanh toán trước đó thì trả 200 ngay, không cộng trùng
    if (order.status === "paid") {
      return NextResponse.json({ success: true, alreadyPaid: true, order });
    }

    const paidAmount = Number(data?.amount ?? order.amount);
    if (paidAmount < order.amount) {
      return NextResponse.json({ error: "Insufficient payment amount" }, { status: 400 });
    }

    const updated = await markOrderPaid(orderCode);
    return NextResponse.json({ success: true, order: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Webhook processing failed" }, { status: 500 });
  }
}
