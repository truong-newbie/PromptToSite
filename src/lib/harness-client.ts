import crypto from "crypto";
import type { BlockDocumentV2 } from "./blocks/v2/types";

export class HarnessUnavailableError extends Error {
  readonly status = 503;
  constructor(message = "Core Engine (Go Harness) chưa được kết nối hoặc đang bảo trì.") {
    super(message);
    this.name = "HarnessUnavailableError";
  }
}

export class HarnessCallError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "HarnessCallError";
    this.status = status;
  }
}

export function isHarnessEnabled(): boolean {
  const url = process.env.HARNESS_URL?.trim();
  const secret = process.env.HARNESS_HMAC_SECRET?.trim();
  return Boolean(url && secret && secret.length >= 32);
}

function getHarnessConfig() {
  if (!isHarnessEnabled()) {
    throw new HarnessUnavailableError();
  }
  return {
    baseUrl: process.env.HARNESS_URL!.trim().replace(/\/$/, ""),
    secret: process.env.HARNESS_HMAC_SECRET!.trim(),
  };
}

export function signHarnessPayload(
  secret: string,
  timestamp: string,
  method: string,
  escapedPath: string,
  userId: string,
  bodyStr: string
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}\n${method}\n${escapedPath}\n${userId}\n${bodyStr}`, "utf8")
    .digest("hex");
}

export function verifyInboundHarnessRequest(
  headers: Headers,
  method: string,
  pathname: string,
  rawBody: string
): boolean {
  const secret = process.env.HARNESS_HMAC_SECRET?.trim() || "";
  if (secret.length < 32) return false;
  const tsStr = (headers.get("x-p2s-timestamp") || "").trim();
  const sigHex = (headers.get("x-p2s-service-signature") || "").trim();
  const userId = (headers.get("x-p2s-user-id") || "").trim();
  if (!tsStr || !sigHex || !userId) return false;
  const ts = Number(tsStr);
  if (!Number.isFinite(ts) || Math.abs(Math.floor(Date.now() / 1000) - ts) > 60) return false;
  const expected = signHarnessPayload(secret, tsStr, method, pathname, userId, rawBody);
  const sigBuf = Buffer.from(sigHex, "hex");
  const expBuf = Buffer.from(expected, "hex");
  if (sigBuf.length === 0 || sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

async function callHarness<T>(
  method: string,
  reqPath: string,
  userId: string,
  bodyObj?: unknown,
  timeoutMs = 10_000
): Promise<T> {
  const { baseUrl, secret } = getHarnessConfig();
  const safeUserId = userId.trim() || "system";
  const bodyStr = bodyObj !== undefined ? JSON.stringify(bodyObj) : "";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const sig = signHarnessPayload(secret, timestamp, method, reqPath, safeUserId, bodyStr);

  let res: Response;
  try {
    res = await fetch(`${baseUrl}${reqPath}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-P2S-Timestamp": timestamp,
        "X-P2S-User-Id": safeUserId,
        "X-P2S-Service-Signature": sig,
      },
      body: bodyObj !== undefined ? bodyStr : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err: any) {
    throw new HarnessUnavailableError(err?.message || "Không thể kết nối Core Engine.");
  }

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new HarnessCallError(res.status, data?.error || `Core Engine trả về lỗi ${res.status}`);
  }
  return data;
}

export async function generateViaHarness(
  userId: string,
  payload: {
    mode?: "full" | "ab_variant" | "marketing_kit";
    prompt: string;
    industry?: string;
    provider?: string;
    userApiKey?: string;
    brandHint?: string;
    imageData?: { mimeType: string; base64Data: string };
    blockDoc?: BlockDocumentV2;
  }
): Promise<{
  success: boolean;
  industry?: string;
  blockDoc?: BlockDocumentV2;
  html?: string;
  provider?: string;
  notice?: string;
  data?: any;
}> {
  return callHarness("POST", "/internal/generate", userId, payload, 45_000);
}

export async function generateStageViaHarness(
  userId: string,
  payload: {
    stage: "blueprint" | "body" | "conversion";
    prompt: string;
    industry?: string;
    provider?: string;
    userApiKey?: string;
    brandHint?: string;
    imageData?: { mimeType: string; base64Data: string };
    blockDoc?: BlockDocumentV2;
  }
): Promise<{
  success: boolean;
  stage: "blueprint" | "body" | "conversion";
  industry: string;
  blockDoc: BlockDocumentV2;
  updatedBlockIds: string[];
  blocksHtml: Record<string, string>;
  shellHtml?: string;
  provider?: string;
  notice?: string;
}> {
  return callHarness("POST", "/internal/generate-stage", userId, payload, 45_000);
}

export async function patchBlockViaHarness(
  userId: string,
  payload: {
    blockDoc: BlockDocumentV2;
    blockId: string;
    prompt: string;
    quickAction?: string;
    provider?: string;
    userApiKey?: string;
  }
): Promise<{
  success: boolean;
  blockId?: string;
  blockDoc: BlockDocumentV2;
  html: string;
  blockHtml?: string;
  provider?: string;
}> {
  return callHarness("POST", "/internal/patch-block", userId, payload, 45_000);
}

export async function renderHtmlViaHarness(
  userId: string,
  blockDoc: BlockDocumentV2,
  options: {
    editMode?: boolean;
    readOnly?: boolean;
    leadEndpoint?: string;
    privacyUrl?: string;
    hidePlatformBadge?: boolean;
    canonicalUrl?: string;
    disablePixels?: boolean;
  } = {}
): Promise<string> {
  const res = await callHarness<{ success?: boolean; html?: string }>(
    "POST",
    "/internal/render",
    userId,
    { blockDoc, options },
    10_000
  );
  if (typeof res.html !== "string") {
    throw new HarnessCallError(502, "Core Engine không trả về HTML hợp lệ.");
  }
  return res.html;
}

export async function syncWorkspaceToHarness(
  userId: string,
  projectId: string,
  blockDoc: BlockDocumentV2
): Promise<boolean> {
  if (!isHarnessEnabled()) return false;
  try {
    const res = await callHarness<{ success?: boolean }>(
      "PUT",
      `/internal/workspaces/${encodeURIComponent(userId)}/${encodeURIComponent(projectId)}`,
      userId,
      blockDoc
    );
    return Boolean(res?.success);
  } catch {
    return false;
  }
}

export async function buildWorkspaceViaHarness(
  userId: string,
  projectId: string,
  opts: {
    slug: string;
    leadEndpoint: string;
    privacyUrl: string;
    hidePlatformBadge?: boolean;
    canonicalUrl?: string;
    disablePixels?: boolean;
  }
): Promise<{ html: string; publicUrl?: string } | null> {
  if (!isHarnessEnabled()) return null;
  try {
    const res = await callHarness<{ success?: boolean; html?: string; publicUrl?: string }>(
      "POST",
      `/internal/workspaces/${encodeURIComponent(userId)}/${encodeURIComponent(projectId)}/build`,
      userId,
      opts
    );
    if (res?.success && typeof res.html === "string") {
      return { html: res.html, publicUrl: res.publicUrl };
    }
    return null;
  } catch {
    return null;
  }
}
