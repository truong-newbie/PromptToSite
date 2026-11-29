import { NextResponse } from "next/server";
import { isBlockDocumentV2 } from "@/lib/blocks/template-engine";
import { IndustryType } from "@/lib/types";
import { getCurrentUser } from "@/lib/auth";
import { reserveAiUsage, refundAiUsage } from "@/lib/store";
import { checkRateLimit } from "@/lib/ratelimit";
import {
  HarnessCallError,
  HarnessUnavailableError,
  generateViaHarness,
  isHarnessEnabled,
  patchBlockViaHarness,
} from "@/lib/harness-client";

export const dynamic = "force-dynamic";

const ALLOWED_VISION_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(req: Request) {
  let reservedCredit = false;
  let userIdForRefund = "";

  try {
    const body = await req.json();
    const prompt = String(body.prompt ?? "").trim().slice(0, 4000);
    const rawProvider = String(body.provider ?? "auto").trim().toLowerCase();
    const normalizedProvider = rawProvider === "gemini" || rawProvider === "openai" || rawProvider === "mock" ? rawProvider : "auto";
    const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    const explicitIndustry = body.industry as IndustryType | undefined;
    const mode =
      body.mode === "patch_block"
        ? "patch_block"
        : body.mode === "ab_variant"
          ? "ab_variant"
          : body.mode === "marketing_kit"
            ? "marketing_kit"
            : "full";

    let imageData: { mimeType: string; base64Data: string } | undefined;
    if (body.imageData && typeof body.imageData === "object") {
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

    if (!prompt && !imageData && mode !== "ab_variant" && mode !== "marketing_kit") {
      return NextResponse.json({ error: "Vui lòng nhập mô tả trang web hoặc đính kèm ảnh sản phẩm." }, { status: 400 });
    }

    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    userIdForRefund = user.id;

    const rl = await checkRateLimit(`generate:${user.id}`, 10, 60);
    if (rl.limited) {
      return NextResponse.json({ error: "Bạn đang gọi AI quá nhanh. Vui lòng thử lại sau.", upgradeRequired: false }, { status: 429 });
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
    let upgradeRequired = false;
    let quotaFallbackReason: string | undefined;

    if (useSystemAi) {
      const ok = await reserveAiUsage(user.id);
      if (!ok) {
        effectiveProvider = "mock";
        upgradeRequired = true;
        quotaFallbackReason = "Bạn đã hết lượt AI hệ thống trong tháng. Đã chuyển sang Smart Engine miễn phí.";
      } else {
        reservedCredit = true;
      }
    }

    if (mode === "marketing_kit") {
      const brand = String(body.brandName || prompt || "Thương hiệu").trim().slice(0, 80);
      const baseUrl = String(body.siteUrl || "").trim().slice(0, 260);
      const withUtm = (source: string) => {
        if (!baseUrl) return `[link-trang-cua-ban]?utm_source=${source}&utm_campaign=launch`;
        try {
          const u = new URL(baseUrl);
          u.searchParams.set("utm_source", source);
          u.searchParams.set("utm_campaign", "launch");
          return u.toString();
        } catch {
          return `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}utm_source=${source}&utm_campaign=launch`;
        }
      };
      const urls = [withUtm("facebook"), withUtm("tiktok"), withUtm("zalo")];
      const out = await generateViaHarness(user.id, {
        mode: "marketing_kit",
        prompt: prompt || brand,
        provider: effectiveProvider,
        userApiKey: apiKey,
        blockDoc: isBlockDocumentV2(body.blockDoc) ? body.blockDoc : undefined,
      });
      if (reservedCredit && out.provider === "smart-template-engine") {
        await refundAiUsage(user.id);
        reservedCredit = false;
      }
      const rawPosts = Array.isArray(out.data?.posts) ? out.data.posts : [];
      const posts = rawPosts.slice(0, 3).map((p: any, idx: number) => {
        let content = String(p?.body || p?.content || "").trim();
        if (!content.includes(urls[idx])) content = `${content}\n\n👉 ${urls[idx]}`.trim();
        return {
          channel: String(p?.channel || ["Facebook Ads", "TikTok / Reels", "Zalo OA"][idx]),
          utmUrl: urls[idx],
          title: String(p?.hook || p?.title || `Bài viết ${brand}`),
          content,
        };
      });
      return NextResponse.json({ success: true, mode: "marketing_kit", provider: out.provider || "smart-template-engine", posts });
    }

    if (mode === "ab_variant") {
      const out = await generateViaHarness(user.id, {
        mode: "ab_variant",
        prompt: prompt || String(body.brandName || "Thương hiệu"),
        provider: effectiveProvider,
        userApiKey: apiKey,
        blockDoc: isBlockDocumentV2(body.blockDoc) ? body.blockDoc : undefined,
      });
      if (reservedCredit && out.provider === "smart-template-engine") {
        await refundAiUsage(user.id);
        reservedCredit = false;
      }
      return NextResponse.json({
        success: true,
        mode: "ab_variant",
        provider: out.provider || "smart-template-engine",
        variants: Array.isArray(out.data?.variants) ? out.data.variants : [],
      });
    }

    if (mode === "patch_block") {
      if (!isBlockDocumentV2(body.blockDoc) || typeof body.targetBlockId !== "string" || !body.targetBlockId.trim()) {
        if (reservedCredit) {
          await refundAiUsage(user.id).catch(() => {});
          reservedCredit = false;
        }
        return NextResponse.json({ error: "Thiếu blockDoc hoặc targetBlockId hợp lệ cho chế độ patch_block." }, { status: 400 });
      }
      const quickAction = typeof body.quickAction === "string" ? body.quickAction.trim() : undefined;
      const out = await patchBlockViaHarness(user.id, {
        blockDoc: body.blockDoc,
        blockId: body.targetBlockId,
        prompt,
        ...(quickAction ? { quickAction } : {}),
        provider: effectiveProvider,
        userApiKey: isByok ? apiKey : "",
      });
      if (reservedCredit && out.provider === "smart-template-engine") {
        await refundAiUsage(user.id);
        reservedCredit = false;
      }
      return NextResponse.json({
        success: true,
        mode: "patch_block",
        patchedBlockId: body.targetBlockId,
        provider: out.provider || "smart-template-engine",
        aiMode: isByok ? "byok" : out.provider === "smart-template-engine" ? "smart-engine" : "system",
        creditCharged: reservedCredit,
        upgradeRequired,
        fallbackReason: quotaFallbackReason,
        industry: explicitIndustry || "general",
        blockDoc: out.blockDoc,
        html: out.html,
        blockHtml: out.blockHtml,
      });
    }

    const out = await generateViaHarness(user.id, {
      mode: "full",
      prompt,
      industry: explicitIndustry,
      provider: effectiveProvider,
      userApiKey: isByok ? apiKey : "",
      brandHint: typeof body.brandName === "string" ? body.brandName : undefined,
      imageData,
    });
    if (reservedCredit && out.provider === "smart-template-engine") {
      await refundAiUsage(user.id);
      reservedCredit = false;
    }

    return NextResponse.json({
      success: true,
      mode: "full",
      provider: out.provider || "smart-template-engine",
      aiMode: isByok ? "byok" : out.provider === "smart-template-engine" ? "smart-engine" : "system",
      creditCharged: reservedCredit,
      upgradeRequired,
      fallbackReason: quotaFallbackReason || out.notice,
      industry: out.industry || explicitIndustry || "general",
      blockDoc: out.blockDoc,
      html: out.html,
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
    return NextResponse.json({ error: err?.message || "Lỗi tạo trang bằng AI" }, { status: 500 });
  }
}
