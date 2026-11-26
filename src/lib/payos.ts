import crypto from "crypto";

export function isPayosConfigured(): boolean {
  return Boolean(
    process.env.PAYOS_CLIENT_ID?.trim() &&
      process.env.PAYOS_API_KEY?.trim() &&
      process.env.PAYOS_CHECKSUM_KEY?.trim()
  );
}

function sortObjToQueryString(data: Record<string, any>): string {
  return Object.keys(data)
    .sort()
    .map((key) => {
      let val = data[key];
      if (val === null || val === undefined) val = "";
      else if (typeof val === "object") val = JSON.stringify(val);
      return `${key}=${val}`;
    })
    .join("&");
}

export function signPayosData(data: Record<string, any>, checksumKey: string): string {
  const str = sortObjToQueryString(data);
  return crypto.createHmac("sha256", checksumKey).update(str, "utf8").digest("hex");
}

export function verifyPayosWebhookSignature(
  data: Record<string, any>,
  signature: string,
  checksumKey = process.env.PAYOS_CHECKSUM_KEY?.trim() || ""
): boolean {
  if (!checksumKey || !signature || !data || typeof data !== "object") return false;
  const expected = signPayosData(data, checksumKey);
  try {
    const a = Buffer.from(signature.trim().toLowerCase(), "hex");
    const b = Buffer.from(expected.toLowerCase(), "hex");
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function createPayosPaymentLink(input: {
  orderCode: number;
  amount: number;
  description: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<{ checkoutUrl: string; qrCode?: string; sandboxMode: boolean }> {
  if (!isPayosConfigured()) {
    const sandboxUrl = `${input.returnUrl}${input.returnUrl.includes("?") ? "&" : "?"}sandbox=1&orderCode=${input.orderCode}&amount=${input.amount}`;
    return { checkoutUrl: sandboxUrl, sandboxMode: true };
  }

  const clientId = process.env.PAYOS_CLIENT_ID!.trim();
  const apiKey = process.env.PAYOS_API_KEY!.trim();
  const checksumKey = process.env.PAYOS_CHECKSUM_KEY!.trim();

  const desc = input.description.slice(0, 25);
  const signature = signPayosData(
    {
      amount: input.amount,
      cancelUrl: input.cancelUrl,
      description: desc,
      orderCode: input.orderCode,
      returnUrl: input.returnUrl,
    },
    checksumKey
  );

  const res = await fetch("https://api-merchant.payos.vn/v2/payment-requests", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-client-id": clientId,
      "x-api-key": apiKey,
    },
    body: JSON.stringify({
      orderCode: input.orderCode,
      amount: input.amount,
      description: desc,
      returnUrl: input.returnUrl,
      cancelUrl: input.cancelUrl,
      signature,
    }),
    signal: AbortSignal.timeout(12_000),
  });

  const payload = await res.json();
  if (!res.ok || payload.code !== "00" || !payload.data?.checkoutUrl) {
    throw new Error(payload?.desc || `PayOS lỗi HTTP ${res.status}`);
  }

  return {
    checkoutUrl: String(payload.data.checkoutUrl),
    qrCode: payload.data.qrCode ? String(payload.data.qrCode) : undefined,
    sandboxMode: false,
  };
}
