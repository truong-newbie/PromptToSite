import crypto from "crypto";

export interface PayosPaymentLinkResult {
  checkoutUrl: string;
  qrCode?: string;
  bin?: string;
  accountNumber?: string;
  accountName?: string;
  amount: number;
  description: string;
  sandboxMode: boolean;
}

export interface PayosPaymentStatusResult {
  status: string;
  amount: number;
  amountPaid: number;
}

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
  const sigTrimmed = signature.trim();
  if (!checksumKey || !/^[0-9a-f]{64}$/i.test(sigTrimmed) || !data || typeof data !== "object") return false;
  const expected = signPayosData(data, checksumKey);
  try {
    const a = Buffer.from(sigTrimmed.toLowerCase(), "hex");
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
}): Promise<PayosPaymentLinkResult> {
  const desc = input.description.slice(0, 25);
  if (!isPayosConfigured()) {
    const sandboxUrl = `${input.returnUrl}${input.returnUrl.includes("?") ? "&" : "?"}sandbox=1&orderCode=${input.orderCode}&amount=${input.amount}`;
    return {
      checkoutUrl: sandboxUrl,
      amount: input.amount,
      description: desc,
      sandboxMode: true,
    };
  }

  const clientId = process.env.PAYOS_CLIENT_ID!.trim();
  const apiKey = process.env.PAYOS_API_KEY!.trim();
  const checksumKey = process.env.PAYOS_CHECKSUM_KEY!.trim();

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

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload || payload.code !== "00" || !payload.data?.checkoutUrl) {
    throw new Error(payload?.desc || `PayOS lỗi HTTP ${res.status}`);
  }

  const d = payload.data;
  return {
    checkoutUrl: String(d.checkoutUrl),
    qrCode: d.qrCode ? String(d.qrCode) : undefined,
    bin: d.bin ? String(d.bin) : undefined,
    accountNumber: d.accountNumber ? String(d.accountNumber) : undefined,
    accountName: d.accountName ? String(d.accountName) : undefined,
    amount: Number(d.amount ?? input.amount),
    description: String(d.description || desc),
    sandboxMode: false,
  };
}

export async function getPayosPaymentStatus(orderCode: number): Promise<PayosPaymentStatusResult | null> {
  if (!isPayosConfigured() || !Number.isFinite(orderCode) || orderCode <= 0) {
    return null;
  }
  const clientId = process.env.PAYOS_CLIENT_ID!.trim();
  const apiKey = process.env.PAYOS_API_KEY!.trim();

  try {
    const res = await fetch(`https://api-merchant.payos.vn/v2/payment-requests/${Math.floor(orderCode)}`, {
      method: "GET",
      headers: {
        "x-client-id": clientId,
        "x-api-key": apiKey,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload || payload.code !== "00" || !payload.data) {
      return null;
    }
    return {
      status: String(payload.data.status || "").toUpperCase(),
      amount: Number(payload.data.amount ?? 0),
      amountPaid: Number(payload.data.amountPaid ?? 0),
    };
  } catch {
    return null;
  }
}
