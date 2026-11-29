import crypto from "crypto";
import { NextResponse } from "next/server";
import { isBlockDocumentV2 } from "@/lib/blocks/template-engine";
import { IndustryType } from "@/lib/types";
import { getCurrentUser } from "@/lib/auth";
import { reserveAiUsage, refundAiUsage } from "@/lib/store";
import { checkRateLimit } from "@/lib/ratelimit";
import {
  HarnessCallError,
  HarnessUnavailableError,
  generateStageViaHarness,
  isHarnessEnabled,
} from "@/lib/harness-client";

export const dynamic = "force-dynamic";

const ALLOWED_VISION_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const VALID_STAGES = new Set(["blueprint", "body", "conversion"] as const);
type StageName = "blueprint" | "body" | "conversion";

function stageSecret(): string {
  return (process.env.AUTH_SECRET || process.env.HARNESS_HMAC_SECRET || "").trim();
}

function signStageToken(userId: string, effectiveProvider: string): string {
  const secret = stageSecret();
  if (secret.length < 16) return "";
  const exp = Math.floor(Date.now() / 1000) + 300; // 5 phút
  const payload = Buffer.from(JSON.stringify({ uid: userId, prov: effectiveProvider, exp }), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload, "utf8").digest("base64url");
  return `${payload}.${sig}`;
}

function verifyStageToken(token: string, userId: string): { ok: boolean; effectiveProvider?: string } {
  const secret = stageSecret();
  if (!token || secret.length < 16) return { ok: false };
  const parts = token.split(".");
  if (parts.length !== 2) return { ok: false };
  const [payload, sig] = parts;
  const expected = crypto.createHmac("sha256", secret).update(payload, "utf8").digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length === 0 || sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false };
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: string;
      prov?: string;
      exp?: number;
    };
    if (parsed.uid !== userId || typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) {
      return { ok: false };
    }
    return { ok: true, effectiveProvider: typeof parsed.prov === "string" && parsed.prov ? parsed.prov : "mock" };
  } catch {
    return { ok: false };
  }
}

export async function POST(req: Request) {
  let reservedCredit = false;
  let userIdForRefund = "";

  try {
    const body = await req.json();
    const rawStage = String(body.stage ?? "blueprint").trim().toLowerCase();
    if (!VALID_STAGES.has(rawStage as StageName)) {
      return NextResponse.json({ error: "Giai đoạn tạo trang không hợp lệ." }, { status: 400 });
    }
    const stage = rawStage as StageName;

    const prompt = String(body.prompt ?? "").trim().slice(0, 4000);
    const rawProvider = String(body.provider ?? "auto").trim().toLowerCase();
    const normalizedProvider = rawProvider === "gemini" || rawProvider === "openai" || rawProvider === "mock" ? rawProvider : "auto";
    const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    const explicitIndustry = body.industry as IndustryType | undefined;

    let imageData: { mimeType: string; base64Data: string } | undefined;
    if (stage === "blueprint" && body.imageData && typeof body.imageData === "object") {
      const mimeType = String(body.imageData.mimeType || "").trim().toLowerCase();
      const base64Data = String(body.imageData.base64 || "").replace(/^data:[^;]+;base64,/, "").trim();
      if (!ALLOWED_VISION_MIMES.has(mimeType)) {
        return NextResponse.json({ error: "Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP." }, { status: 400 });
      }
      if (!base64Data || base64Data.length > 4_200_000) {
        return NextResponse.json({ error: "Ảnh đính kèm vượt quá giới hạn 3MB." }, { status: 400 });
      }
      imageData = { mimeType, base64Data };
    }

    if (!prompt && !imageData) {
      return NextResponse.json({ error: "Vui lòng nhập mô tả trang web hoặc đính kèm ảnh sản phẩm." }, { status: 400 });
    }

    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    userIdForRefund = user.id;

    // 3 giai đoạn / 1 lần tạo => giới hạn rộng hơn route single-shot
    const rl = await checkRateLimit(`generate-stage:${user.id}`, 30, 60);
    if (rl.limited) {
      return NextResponse.json({ error: "Bạn đang gọi AI quá nhanh. Vui lòng thử lại sau." }, { status: 429 });
    }

    if (!isHarnessEnabled()) {
      return NextResponse.json(
        { error: "Core Engine (Go Harness) chưa được cấu hình trên máy chủ." },
        { status: 503 }
      );
    }

    const isByok = (normalizedProvider === "gemini" || normalizedProvider === "openai") && Boolean(apiKey);
    const useSystemAi = !isByok && normalizedProvider !== "mock";
    let effectiveProvider = isByok ? normalizedProvider : normalizedProvider === "mock" ? "mock" : "auto";
    const effectiveApiKey = isByok ? apiKey : "";
    let upgradeRequired = false;
    let quotaFallbackReason: string | undefined;

    if (useSystemAi) {
      if (stage === "blueprint") {
        const ok = await reserveAiUsage(user.id);
        if (!ok) {
          effectiveProvider = "mock";
          upgradeRequired = true;
          quotaFallbackReason = "Bạn đã hết lượt AI hệ thống trong tháng. Đã chuyển sang Smart Engine miễn phí.";
        } else {
          reservedCredit = true;
        }
      } else {
        // Fail-closed: stage body/conversion bắt buộc mang stageToken hợp lệ do blueprint cấp
        const rawTok = typeof body.stageToken === "string" ? body.stageToken.trim() : "";
        const verified = verifyStageToken(rawTok, user.id);
        if (!verified.ok) {
          effectiveProvider = "mock";
        } else {
          effectiveProvider = verified.effectiveProvider || "mock";
        }
      }
    }

    const out = await generateStageViaHarness(user.id, {
      stage,
      prompt,
      industry: explicitIndustry,
      provider: effectiveProvider,
      userApiKey: effectiveApiKey,
      brandHint: typeof body.brandName === "string" ? body.brandName : undefined,
      imageData,
      blockDoc: isBlockDocumentV2(body.blockDoc) ? body.blockDoc : undefined,
    });

    if (reservedCredit && out.provider === "smart-template-engine") {
      await refundAiUsage(user.id);
      reservedCredit = false;
    }

    const tokenProvider = useSystemAi ? (reservedCredit ? effectiveProvider : "mock") : effectiveProvider;
    const issuedStageToken = stage === "blueprint" ? signStageToken(user.id, tokenProvider) : undefined;

    return NextResponse.json({
      success: true,
      stage: out.stage,
      industry: out.industry || explicitIndustry || "general",
      blockDoc: out.blockDoc,
      updatedBlockIds: Array.isArray(out.updatedBlockIds) ? out.updatedBlockIds : [],
      blocksHtml: out.blocksHtml || {},
      shellHtml: out.shellHtml,
      ...(issuedStageToken ? { stageToken: issuedStageToken } : {}),
      provider: out.provider || "smart-template-engine",
      aiMode: apiKey ? "byok" : out.provider === "smart-template-engine" ? "smart-engine" : "system",
      creditCharged: reservedCredit,
      upgradeRequired,
      fallbackReason: quotaFallbackReason || out.notice,
    });
  } catch (err: any) {
    if (reservedCredit && userIdForRefund) {
      await refundAiUsage(userIdForRefund).catch(() => {});
    }
    if (err instanceof HarnessUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    if (err instanceof HarnessCallError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: err?.message || "Lỗi tạo trang theo giai đoạn" }, { status: 500 });
  }
}
