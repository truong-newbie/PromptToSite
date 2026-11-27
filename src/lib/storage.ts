import crypto from "crypto";
import fs from "fs/promises";
import path from "path";

export interface UploadObjectResult {
  url: string;
  key: string;
  provider: "r2" | "local" | "inline";
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(buf: Buffer): string {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ENDPOINT?.trim() &&
      process.env.R2_BUCKET?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim()
  );
}

async function putObjectR2(key: string, body: Buffer, contentType: string, cacheControl?: string): Promise<UploadObjectResult> {
  const endpoint = process.env.R2_ENDPOINT!.trim().replace(/\/$/, "");
  const bucket = process.env.R2_BUCKET!.trim();
  const accessKey = process.env.R2_ACCESS_KEY_ID!.trim();
  const secretKey = process.env.R2_SECRET_ACCESS_KEY!.trim();
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, "");

  const cleanKey = key.replace(/^\/+/, "");
  const targetUrl = new URL(`${endpoint}/${bucket}/${cleanKey}`);

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const region = "auto";
  const service = "s3";
  const payloadHash = sha256Hex(body);

  const cacheHeader = cacheControl ? `x-amz-meta-cache-control:${cacheControl}\n` : "";
  const canonicalHeaders = `host:${targetUrl.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n${cacheHeader}`;
  const signedHeaders = `host;x-amz-content-sha256;x-amz-date${cacheControl ? ";x-amz-meta-cache-control" : ""}`;
  const canonicalRequest = [
    "PUT",
    targetUrl.pathname,
    targetUrl.search.replace(/^\?/, ""),
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(Buffer.from(canonicalRequest, "utf8"))].join("\n");

  const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign, "utf8").digest("hex");

  const authHeader = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(targetUrl.toString(), {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
      ...(cacheControl ? { "x-amz-meta-cache-control": cacheControl } : {}),
      "x-amz-date": amzDate,
      "x-amz-content-sha256": payloadHash,
      Authorization: authHeader,
    },
    body: new Uint8Array(body),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`R2 upload failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  return {
    key: cleanKey,
    url: publicUrl ? `${publicUrl}/${cleanKey}` : targetUrl.toString(),
    provider: "r2",
  };
}

/**
 * Lưu tệp tĩnh / ảnh upload thông qua Cloudflare R2 (nếu đã cấu hình) hoặc fallback đĩa cục bộ / Data URL.
 */
export async function uploadAssetObject(
  key: string,
  body: Buffer,
  contentType: string,
  options?: { allowDataUrlFallback?: boolean; cacheControl?: string }
): Promise<UploadObjectResult> {
  if (isR2Configured()) {
    return putObjectR2(key, body, contentType, options?.cacheControl);
  }

  const cleanKey = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, "").replace(/^[/\\]+/, "");
  try {
    const dest = path.join(process.cwd(), "public", "uploads", cleanKey);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.writeFile(dest, body);
    return {
      key: cleanKey,
      url: `/uploads/${cleanKey.replace(/\\/g, "/")}`,
      provider: "local",
    };
  } catch {
    if (options?.allowDataUrlFallback) {
      return {
        key: cleanKey,
        url: `data:${contentType};base64,${body.toString("base64")}`,
        provider: "inline",
      };
    }
    throw new Error("Không thể lưu trữ file tĩnh (chưa cấu hình R2 và ổ đĩa chỉ đọc).");
  }
}
