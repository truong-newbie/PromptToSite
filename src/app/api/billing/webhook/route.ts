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

    // Bắt buộc kiểm tra chữ ký HMAC-SHA256 từ PayOS (fail-closed)
    if (isPayosConfigured() || process.env.PAYOS_CHECKSUM_KEY?.trim()) {
      if (!data || !verifyPayosWebhookSignature(data, signature)) {
        return NextResponse.json({ error: "Invalid PayOS webhook signature" }, { status: 401 });
      }
    } else if (process.env.NODE_ENV === "production" || !payload.sandboxApprove) {
      return NextResponse.json({ error: "PayOS chưa được cấu hình trên máy chủ" }, { status: 401 });
    }

    const orderCode = Number(data?.orderCode ?? payload.orderCode);
    if (!Number.isFinite(orderCode) || orderCode <= 0) {
      return NextResponse.json({ error: "Missing orderCode" }, { status: 400 });
    }

    // PayOS bắn test-ping (orderCode: 123) khi xác thực Webhook URL trên my.payos.vn -> trả 200 OK không đụng DB
    if (orderCode === 123 && !payload.sandboxApprove) {
      return NextResponse.json({ success: true, testPing: true });
    }

    // Chỉ chấp nhận giao dịch thành công (code === "00") khi chạy PayOS thật
    if (!payload.sandboxApprove) {
      const topCode = String(payload.code ?? "");
      const dataCode = String(data?.code ?? "");
      if (payload.success === false || topCode !== "00" || dataCode !== "00") {
        return NextResponse.json({ success: false, ignored: true, reason: "Transaction not successful" });
      }
    }

    const order = await getBillingOrderByCode(orderCode);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Idempotency: nếu đơn đã thanh toán trước đó thì trả 200 ngay, không cộng trùng
    if (order.status === "paid") {
      return NextResponse.json({ success: true, alreadyPaid: true, order });
    }

    const paidAmount = Number(data?.amount);
    if (!Number.isFinite(paidAmount) || paidAmount < order.amount) {
      return NextResponse.json({ error: "Insufficient payment amount" }, { status: 400 });
    }

    const updated = await markOrderPaid(orderCode);
    return NextResponse.json({ success: true, order: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Webhook processing failed" }, { status: 500 });
  }
}
