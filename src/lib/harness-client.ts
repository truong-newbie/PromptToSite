import crypto from "crypto";
import type { BlockDocumentV2 } from "./blocks/v2/types";

export function isHarnessEnabled(): boolean {
  return Boolean(process.env.HARNESS_URL?.trim());
}

function getHarnessConfig() {
  return {
    baseUrl: process.env.HARNESS_URL!.trim().replace(/\/$/, ""),
    secret: process.env.HARNESS_HMAC_SECRET?.trim() || "",
  };
}

async function callHarness<T>(method: string, reqPath: string, bodyObj?: unknown): Promise<T | null> {
  if (!isHarnessEnabled()) return null;
  const { baseUrl, secret } = getHarnessConfig();
  const bodyStr = bodyObj !== undefined ? JSON.stringify(bodyObj) : "";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const sig = secret
    ? crypto
        .createHmac("sha256", secret)
        .update(`${timestamp}\n${method}\n${reqPath}\n${bodyStr}`, "utf8")
        .digest("hex")
    : "";

  const res = await fetch(`${baseUrl}${reqPath}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(secret ? { "X-P2S-Timestamp": timestamp, "X-P2S-Service-Signature": sig } : {}),
    },
    body: bodyObj !== undefined ? bodyStr : undefined,
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) return null;
  return (await res.json()) as T;
}

export async function syncWorkspaceToHarness(
  userId: string,
  projectId: string,
  blockDoc: BlockDocumentV2
): Promise<boolean> {
  try {
    const res = await callHarness<{ success?: boolean }>(
      "PUT",
      `/internal/workspaces/${encodeURIComponent(userId)}/${encodeURIComponent(projectId)}`,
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
  opts: { slug: string; leadEndpoint: string; privacyUrl: string; hidePlatformBadge?: boolean }
): Promise<{ html: string; publicUrl?: string } | null> {
  try {
    const res = await callHarness<{ success?: boolean; html?: string; publicUrl?: string }>(
      "POST",
      `/internal/workspaces/${encodeURIComponent(userId)}/${encodeURIComponent(projectId)}/build`,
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

export async function proxyMcpToHarness(rawBody: string, authHeader: string): Promise<Response | null> {
  if (!isHarnessEnabled()) return null;
  const { baseUrl } = getHarnessConfig();
  try {
    return await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
      body: rawBody,
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return null;
  }
}
