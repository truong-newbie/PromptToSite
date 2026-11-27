import { NextResponse } from "next/server";
import {
  BLOCK_CATALOG,
  BlockDocumentV2,
  INDUSTRY_PRESETS,
  TemplateBlockConfig,
  extractV1FromV2,
  generateLandingPageHtml,
  isBlockDocumentV2,
  migrateConfigV1ToV2,
  normalizeBlockDocument,
  normalizeConfig,
  patchSingleBlockProps,
} from "@/lib/blocks/template-engine";
import { detectIndustry, extractSemanticConfig } from "@/lib/industry";
import { IndustryType } from "@/lib/types";
import { getCurrentUser } from "@/lib/auth";
import { assertCanUseAi } from "@/lib/quota";
import { reserveAiUsage, refundAiUsage } from "@/lib/store";
import { checkRateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

const CRO_SYSTEM_PROMPT = `Bạn là một Giám đốc Tối ưu Tỷ lệ Chuyển đổi (CRO Expert) và Chuyên gia Copywriting bán hàng hàng đầu tại Việt Nam.
Nhiệm vụ của bạn là nhận câu lệnh (prompt) từ người dùng và tạo ra một cấu trúc nội dung Landing Page bán hàng đạt chuẩn AIDA nhằm tối đa hóa tỷ lệ chuyển đổi.

YÊU CẦU ĐẦU RA BẮT BUỘC:
Trả về DUY NHẤT một chuỗi JSON hợp lệ (không kèm markdown backticks) theo cấu trúc sau:
{
  "brandName": "Tên thương hiệu ngắn gọn",
  "tagline": "Slogan/Định vị thương hiệu USP viết hoa",
  "headline": "Tiêu đề Hero đánh trúng nỗi đau hoặc mong muốn tột bậc",
  "subheadline": "Mô tả giải pháp cụ thể, dẫn chứng công nghệ, cam kết",
  "discountText": "Lời kêu gọi khẩn cấp (Ưu đãi giới hạn, giảm % hoặc quà tặng)",
  "primaryColorHex": "#màu hex chính 6 ký tự",
  "accentColorHex": "#màu hex phụ tạo điểm nhấn CTA",
  "heroImage": "URL https ảnh Unsplash chất lượng cao liên quan đến ngành",
  "hotline": "Số hotline liên hệ",
  "heroVariant": "split-image | centered-banner | dark-spotlight",
  "featuresVariant": "three-col-cards | alternating-rows | icon-list",
  "features": [
    { "title": "Lợi thế 1", "desc": "Mô tả chi tiết 1-2 câu", "icon": "emoji" },
    { "title": "Lợi thế 2", "desc": "Mô tả chi tiết 1-2 câu", "icon": "emoji" },
    { "title": "Lợi thế 3", "desc": "Mô tả chi tiết 1-2 câu", "icon": "emoji" }
  ],
  "pricing": [
    { "name": "Gói 1", "price": "giá bán", "originalPrice": "giá gốc", "desc": "mô tả gói" },
    { "name": "Gói 2", "price": "giá bán", "originalPrice": "giá gốc", "desc": "mô tả gói", "badge": "BÁN CHẠY NHẤT" },
    { "title": "Gói 3", "name": "Gói 3", "price": "giá bán", "originalPrice": "giá gốc", "desc": "mô tả gói" }
  ],
  "testimonials": [
    { "name": "Tên khách hàng kèm độ tuổi, địa phương", "role": "Nghề nghiệp", "comment": "Cảm nhận chân thực", "rating": 5 },
    { "name": "Tên khách hàng kèm độ tuổi, địa phương", "role": "Nghề nghiệp", "comment": "Cảm nhận chân thực", "rating": 5 }
  ],
  "faq": [
    { "question": "Câu hỏi 1", "answer": "Trả lời thuyết phục 1-2 câu" },
    { "question": "Câu hỏi 2", "answer": "Trả lời thuyết phục 1-2 câu" },
    { "question": "Câu hỏi 3", "answer": "Trả lời thuyết phục 1-2 câu" }
  ]
}`;

const TIMEOUT_MS = 25_000;

type AiCredentials = {
  provider: "gemini" | "openai";
  apiKey: string;
  aiMode: "byok" | "system";
  isSystemKey: boolean;
} | null;

function resolveAiCredentials(requestedProvider: string, userApiKey: string): AiCredentials {
  if (requestedProvider === "gemini" || requestedProvider === "openai") {
    if (!userApiKey) return null;
    return { provider: requestedProvider, apiKey: userApiKey, aiMode: "byok", isSystemKey: false };
  }
  if (requestedProvider === "mock") return null;
  if (requestedProvider === "auto") {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) return { provider: "gemini", apiKey: geminiKey, aiMode: "system", isSystemKey: true };
    const openaiKey = process.env.OPENAI_API_KEY?.trim();
    if (openaiKey) return { provider: "openai", apiKey: openaiKey, aiMode: "system", isSystemKey: true };
  }
  return null;
}

function defaultFallbackMessage(requestedProvider: string): string {
  if (requestedProvider === "gemini" || requestedProvider === "openai") {
    return "Chưa nhập API key BYOK nên đã dùng Smart Engine miễn phí.";
  }
  if (requestedProvider === "mock") {
    return "Đang dùng chế độ Smart Engine miễn phí.";
  }
  return "Máy chủ chưa cấu hình AI hệ thống. Đã dùng Smart Engine miễn phí.";
}

function llmHttpSucceeded(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "httpStatus200" in error);
}

const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"] as const;

type VisionImageInput = { mimeType: string; base64: string };

const ALLOWED_VISION_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

async function callGeminiModel(
  model: string,
  systemPrompt: string,
  userPrompt: string,
  apiKey: string,
  imageData?: VisionImageInput
): Promise<unknown> {
  const parts: Record<string, any>[] = [{ text: `${systemPrompt}\n\n${userPrompt}` }];
  if (imageData) {
    parts.push({ inlineData: { mimeType: imageData.mimeType, data: imageData.base64 } });
  }
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.7, maxOutputTokens: 2048 },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Gemini (${model}) trả về lỗi ${res.status}`);
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw Object.assign(new Error(`Gemini (${model}) không trả về nội dung`), { httpStatus200: true });
  try {
    return JSON.parse(text);
  } catch {
    throw Object.assign(new Error(`Gemini (${model}) trả JSON không hợp lệ`), { httpStatus200: true });
  }
}

async function callGemini(
  systemPrompt: string,
  userPrompt: string,
  apiKey: string,
  imageData?: VisionImageInput
): Promise<{ raw: unknown; modelName: string }> {
  let lastError: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      const raw = await callGeminiModel(model, systemPrompt, userPrompt, apiKey, imageData);
      return { raw, modelName: model };
    } catch (err) {
      lastError = err;
      if (llmHttpSucceeded(err)) throw err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Gemini không phản hồi");
}

async function callOpenAI(
  systemPrompt: string,
  userPrompt: string,
  apiKey: string
): Promise<{ raw: unknown; modelName: string }> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 2048,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`OpenAI trả về lỗi ${res.status}`);
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw Object.assign(new Error("OpenAI không trả về nội dung"), { httpStatus200: true });
  try {
    return { raw: JSON.parse(content), modelName: "gpt-4o-mini" };
  } catch {
    throw Object.assign(new Error("OpenAI trả JSON không hợp lệ"), { httpStatus200: true });
  }
}

async function callConfiguredLlm(
  systemPrompt: string,
  userPrompt: string,
  credentials: NonNullable<AiCredentials>,
  imageData?: VisionImageInput
): Promise<{ raw: unknown; modelName: string }> {
  if (credentials.provider === "openai") {
    return callOpenAI(systemPrompt, userPrompt, credentials.apiKey);
  }
  try {
    return await callGemini(systemPrompt, userPrompt, credentials.apiKey, imageData);
  } catch (err) {
    const openaiKey = process.env.OPENAI_API_KEY?.trim();
    if (credentials.aiMode === "system" && !llmHttpSucceeded(err) && openaiKey) {
      return callOpenAI(systemPrompt, userPrompt, openaiKey);
    }
    throw err;
  }
}

function smartPatchBlockOffline(
  blockProps: Record<string, any>,
  blockType: string,
  prompt: string
): Record<string, any> {
  const next = JSON.parse(JSON.stringify(blockProps)) as Record<string, any>;
  const pct = prompt.match(/\d{1,2}\s*%/);
  const phone = prompt.match(/(0\d{9,10}|\+84\d{9,10})/);
  if (phone && "hotline" in next) next.hotline = phone[0];
  if (pct && blockType === "navbar") {
    next.discountText = `Ưu đãi đặc biệt: Giảm ${pct[0]} ngay hôm nay`;
  }
  if (blockType === "hero") {
    if (prompt.length > 10 && !pct) {
      next.headline = prompt.slice(0, 120);
    } else if (pct) {
      next.badge = `Ưu đãi độc quyền ${pct[0]}`;
    }
  } else if (blockType === "cta") {
    if (prompt.length > 6) next.subheading = prompt.slice(0, 180);
  } else if (blockType === "faq" && Array.isArray(next.items)) {
    next.items = [
      ...next.items.slice(0, 4),
      { question: prompt.slice(0, 100), answer: "Chúng tôi hỗ trợ trực tiếp và cam kết minh bạch bằng văn bản." },
    ];
  } else if ("heading" in next && prompt.length > 6) {
    next.heading = prompt.slice(0, 100);
  }
  return next;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const prompt = String(body.prompt ?? "").trim().slice(0, 1000);
    const provider = String(body.provider ?? "mock");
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

    let imageData: VisionImageInput | undefined;
    if (body.imageData && typeof body.imageData === "object") {
      const mimeType = String(body.imageData.mimeType || "").trim().toLowerCase();
      const base64 = String(body.imageData.base64 || "").replace(/^data:[^;]+;base64,/, "").trim();
      if (!ALLOWED_VISION_MIMES.has(mimeType)) {
        return NextResponse.json({ error: "Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP." }, { status: 400 });
      }
      if (!base64 || base64.length > 4_200_000) {
        return NextResponse.json({ error: "Ảnh đính kèm vượt quá giới hạn 3MB." }, { status: 400 });
      }
      imageData = { mimeType, base64 };
    }

    if (!prompt && !imageData && mode !== "ab_variant" && mode !== "marketing_kit") {
      return NextResponse.json({ error: "Vui lòng nhập mô tả trang web hoặc đính kèm ảnh sản phẩm." }, { status: 400 });
    }

    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    const rl = await checkRateLimit(`generate:${user.id}`, 10, 60);
    if (rl.limited) return NextResponse.json({ error: "Bạn đang gọi AI quá nhanh. Vui lòng thử lại sau.", upgradeRequired: false }, { status: 429 });

    let credentials = resolveAiCredentials(provider, apiKey);
    let upgradeRequired = false;
    let quotaFallbackReason: string | undefined;
    if (credentials?.isSystemKey) {
      const reserved = await reserveAiUsage(user.id);
      if (!reserved) {
        credentials = null;
        upgradeRequired = true;
        quotaFallbackReason = "Bạn đã hết lượt AI hệ thống trong tháng. Đã chuyển sang Smart Engine miễn phí.";
      }
    }

    // Chế độ sinh AI Marketing Kit 3 bài Ads gắn sẵn link UTM (Phase 02)
    if (mode === "marketing_kit") {
      const brand = String(body.brandName || prompt || "Thương hiệu").trim().slice(0, 80);
      const headline = String(body.headline || "").trim().slice(0, 160);
      const discount = String(body.discountText || "Ưu đãi giới hạn hôm nay").trim().slice(0, 140);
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
      const fbUrl = withUtm("facebook");
      const ttUrl = withUtm("tiktok");
      const zaloUrl = withUtm("zalo");

      const fallbackPosts = [
        {
          channel: "Facebook Ads",
          utmUrl: fbUrl,
          title: `Bài viết chuyển đổi Facebook cho ${brand}`,
          content: `🔥 ${discount}\n\n${headline || `${brand} mang đến giải pháp tối ưu giúp bạn tiết kiệm thời gian và đạt kết quả rõ rệt.`}\n\n✅ Quy trình minh bạch, tư vấn 1:1 tận tâm\n✅ Quà tặng & ưu đãi giữ suất chỉ áp dụng trong hôm nay\n✅ Hàng trăm khách hàng đã trải nghiệm và đánh giá 5 sao\n\n👉 Đăng ký nhận tư vấn & giữ suất ưu đãi ngay tại đây:\n${fbUrl}\n\n#${brand.replace(/\s+/g, "")} #UuDaiHomNay`,
        },
        {
          channel: "TikTok / Reels",
          utmUrl: ttUrl,
          title: "Kịch bản video ngắn 30s + Caption",
          content: `[0-3s Hook]: Đừng vội chọn dịch vụ nếu bạn chưa xem ưu đãi này từ ${brand}!\n[4-15s Nội dung]: ${headline || `Giải pháp thực tế từ ${brand} giúp giải quyết đúng vấn đề của bạn mà không phát sinh chi phí ẩn.`}\n[16-25s Ưu đãi]: Hiện đang có ${discount}.\n[26-30s CTA]: Bấm ngay link ở bio/comment để giữ suất trước khi hết nhé!\n\n📌 Caption: ${discount} — Xem chi tiết & đăng ký tại: ${ttUrl}`,
        },
        {
          channel: "Zalo OA / Tin nhắn",
          utmUrl: zaloUrl,
          title: "Tin nhắn gửi khách cũ / nhóm Zalo",
          content: `Chào anh/chị, ${brand} gửi tặng riêng mình chương trình: ${discount}.\n\nAnh/chị xem nhanh bảng giá chi tiết và đăng ký giữ suất tại đây nhé (chỉ mất 30 giây):\n${zaloUrl}\n\nCần hỗ trợ thêm anh/chị nhắn lại trực tiếp trên Zalo này để bên em tư vấn ngay ạ!`,
        },
      ];

      let posts = fallbackPosts;
      let usedProvider = "smart-template-engine";
      if (credentials) {
        try {
          const kitSys = `Bạn là Giám đốc Performance Marketing Việt Nam. Hãy viết 3 bài quảng cáo thực chiến (1: Facebook Ads chuyển đổi, 2: Kịch bản TikTok/Reels 30s + caption, 3: Tin nhắn Zalo OA). BẮT BUỘC giữ nguyên chính xác đường link UTM được cung cấp cho từng kênh. Trả về JSON dạng { "posts": [{ "channel": "...", "title": "...", "content": "..." }] }.`;
          const kitUser = `Thương hiệu: ${brand}\nTiêu đề chính: ${headline}\nƯu đãi: ${discount}\nLink Facebook: ${fbUrl}\nLink TikTok: ${ttUrl}\nLink Zalo: ${zaloUrl}`;
          const { raw, modelName } = await callConfiguredLlm(kitSys, kitUser, credentials);
          const list = (raw as any)?.posts;
          if (Array.isArray(list) && list.length >= 3) {
            const urls = [fbUrl, ttUrl, zaloUrl];
            posts = list.slice(0, 3).map((p: any, idx: number) => {
              let content = String(p?.content || fallbackPosts[idx].content).trim();
              if (!content.includes(urls[idx])) content += `\n\n👉 ${urls[idx]}`;
              return {
                channel: String(p?.channel || fallbackPosts[idx].channel).slice(0, 40),
                utmUrl: urls[idx],
                title: String(p?.title || fallbackPosts[idx].title).slice(0, 100),
                content,
              };
            });
            usedProvider = modelName;
          }
        } catch (err) {
          if (credentials.isSystemKey && !llmHttpSucceeded(err)) await refundAiUsage(user.id);
        }
      }
      return NextResponse.json({ success: true, mode: "marketing_kit", provider: usedProvider, posts });
    }

    // Chế độ sinh gợi ý Bản B cho A/B Testing Hero (Phase 05)
    if (mode === "ab_variant") {
      const brand = String(body.brandName || prompt || "Thương hiệu").trim().slice(0, 80);
      const currentHeadline = String(body.headline || "").trim().slice(0, 140);
      const fallbackVariants = [
        {
          angle: "Đánh vào kết quả nhanh",
          headline: `${brand} — Giải Pháp Tối Ưu Giúp Bạn Thấy Kết Quả Rõ Rệt Ngay Tuần Đầu`,
          subheadline: "Quy trình chuẩn hóa, minh bạch chi phí, đội ngũ chuyên gia đồng hành 1:1.",
          primaryCta: "Nhận Tư Vấn Miễn Phí",
        },
        {
          angle: "Khan hiếm & Ưu đãi hôm nay",
          headline: `Ưu Đãi Độc Quyền ${brand} — Giữ Suất Giảm Giá Đặc Biệt Trong Hôm Nay`,
          subheadline: "Số lượng suất ưu đãi có hạn. Đăng ký trước để khóa mức giá tốt nhất.",
          primaryCta: "Giữ Suất Ưu Đãi Ngay",
        },
        {
          angle: "Bằng chứng xã hội & Cam kết",
          headline: `Hơn 1.000+ Khách Hàng Đã Tin Chọn ${brand} — Cam Kết Hài Lòng 100%`,
          subheadline: "Đánh giá 4.9/5 từ khách hàng thực tế, hỗ trợ tư vấn chi tiết trước khi quyết định.",
          primaryCta: "Xem Bảng Giá & Ưu Đãi",
        },
      ];

      let variants = fallbackVariants;
      let usedProvider = "smart-template-engine";
      if (credentials) {
        try {
          const abSys = `Bạn là chuyên gia CRO Việt Nam. Hãy tạo 3 phương án Hero Bản B để chạy A/B Testing theo 3 góc tiếp cận khác nhau (Kết quả nhanh, Khan hiếm/Ưu đãi, Bằng chứng xã hội). Trả về JSON dạng { "variants": [{ "angle": "...", "headline": "...", "subheadline": "...", "primaryCta": "..." }] }.`;
          const abUser = `Thương hiệu: ${brand}\nTiêu đề Bản A hiện tại: ${currentHeadline || "(chưa có)"}`;
          const { raw, modelName } = await callConfiguredLlm(abSys, abUser, credentials);
          const list = (raw as any)?.variants;
          if (Array.isArray(list) && list.length >= 2) {
            variants = list.slice(0, 3).map((v: any, idx: number) => ({
              angle: String(v?.angle || fallbackVariants[idx]?.angle || `Gợi ý #${idx + 1}`).slice(0, 60),
              headline: String(v?.headline || fallbackVariants[idx]?.headline || "").slice(0, 140),
              subheadline: String(v?.subheadline || fallbackVariants[idx]?.subheadline || "").slice(0, 200),
              primaryCta: String(v?.primaryCta || fallbackVariants[idx]?.primaryCta || "Đăng Ký Ngay").slice(0, 40),
            }));
            usedProvider = modelName;
          }
        } catch (err) {
          if (credentials.isSystemKey && !llmHttpSucceeded(err)) await refundAiUsage(user.id);
        }
      }
      return NextResponse.json({ success: true, mode: "ab_variant", provider: usedProvider, variants });
    }

    // Chế độ chỉnh sửa riêng 1 khối (Phase 2)
    if (mode === "patch_block" && isBlockDocumentV2(body.blockDoc) && typeof body.targetBlockId === "string") {
      const industry = explicitIndustry && explicitIndustry in INDUSTRY_PRESETS ? explicitIndustry : "general";
      const baseDoc = normalizeBlockDocument(body.blockDoc, INDUSTRY_PRESETS[industry], industry);
      const target = baseDoc.blocks.find((b) => b.id === body.targetBlockId);
      if (!target) {
        return NextResponse.json({ error: "Không tìm thấy khối cần chỉnh sửa." }, { status: 404 });
      }

      let nextProps: Record<string, any> | null = null;
      let nextVariant: string | undefined;
      let usedProvider = "smart-template-engine";
      let aiMode: "byok" | "system" | "smart-engine" = "smart-engine";
      let creditCharged = false;
      let fallbackReason: string | undefined;
      const propsJson = JSON.stringify(target.props);
      const patchProps = propsJson.length > 4096 ? propsJson.slice(0, 4096) : propsJson;

      if (credentials) {
        try {
          const catalog = BLOCK_CATALOG[target.type];
          const patchSys = `Bạn là chuyên gia CRO & Copywriter. Hãy cập nhật DUY NHẤT JSON props (và tùy chọn variant trong [${catalog.variants.map((v) => v.id).join(", ")}]) cho khối "${target.type}" dựa trên yêu cầu của người dùng. Trả về JSON dạng { "variant": "...", "props": { ...giữ nguyên các key hiện có... } }.`;
          const patchUser = `Props hiện tại:\n${patchProps}\n\nYêu cầu sửa khối này: "${prompt}"`;
          const { raw: rawRes, modelName } = await callConfiguredLlm(patchSys, patchUser, credentials);
          const raw = rawRes as Record<string, any>;
          if (raw && typeof raw.props === "object") {
            nextProps = raw.props;
          } else if (raw && typeof raw === "object") {
            nextProps = raw;
          }
          if (typeof raw?.variant === "string" && catalog.variants.some((v) => v.id === raw.variant)) {
            nextVariant = raw.variant;
          }
          usedProvider = modelName;
          aiMode = credentials.aiMode;
          creditCharged = credentials.isSystemKey;
        } catch (err: any) {
          console.warn("[AI generate patch fallback]", err instanceof Error ? err.message : "unknown");
          if (credentials.isSystemKey && !llmHttpSucceeded(err)) await refundAiUsage(user.id);
          aiMode = "smart-engine";
          creditCharged = llmHttpSucceeded(err) && credentials.isSystemKey;
          fallbackReason = "AI hệ thống tạm thời không khả dụng. Đã cập nhật khối bằng Smart Engine.";
        }
      } else {
        fallbackReason = quotaFallbackReason || defaultFallbackMessage(provider);
      }

      if (!nextProps) {
        nextProps = smartPatchBlockOffline(target.props, target.type, prompt);
      }

      const nextDoc = patchSingleBlockProps(baseDoc, target.id, nextProps, nextVariant);
      const config = extractV1FromV2(nextDoc, INDUSTRY_PRESETS[industry]);
      return NextResponse.json({
        success: true,
        mode: "patch_block",
        patchedBlockId: target.id,
        provider: usedProvider,
        aiMode,
        creditCharged,
        upgradeRequired,
        fallbackReason,
        industry,
        config,
        blockDoc: nextDoc,
        html: generateLandingPageHtml(nextDoc, { disablePixels: true }),
      });
    }

    // Chế độ sinh toàn bộ Landing Page 9 khối (Full)
    let rawObj: Record<string, any> | null = null;
    let config: TemplateBlockConfig | null = null;
    let industry: IndustryType = "general";
    let usedProvider = "smart-template-engine";
    let aiMode: "byok" | "system" | "smart-engine" = "smart-engine";
    let creditCharged = false;
    let fallbackReason: string | undefined;

    if (credentials) {
      try {
        const { raw, modelName } = await callConfiguredLlm(
          CRO_SYSTEM_PROMPT,
          imageData
            ? `Phân tích hình ảnh sản phẩm/tờ rơi đính kèm để rút tên thương hiệu, điểm nổi bật, bảng giá và tạo Landing Page bán hàng hoàn chỉnh. Yêu cầu bổ sung: "${prompt || "Tạo trang bán hàng chuẩn chuyển đổi theo ảnh sản phẩm"}"`
            : `Tạo Landing Page cho yêu cầu: "${prompt}"`,
          credentials,
          imageData
        );
        rawObj = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
        industry = explicitIndustry && explicitIndustry in INDUSTRY_PRESETS ? explicitIndustry : detectIndustry(prompt);
        config = normalizeConfig(rawObj, INDUSTRY_PRESETS[industry]);
        usedProvider = modelName;
        aiMode = credentials.aiMode;
        creditCharged = credentials.isSystemKey;
      } catch (err: any) {
        console.warn("[AI generate full fallback]", err instanceof Error ? err.message : "unknown");
        if (credentials.isSystemKey && !llmHttpSucceeded(err)) await refundAiUsage(user.id);
        aiMode = "smart-engine";
        creditCharged = llmHttpSucceeded(err) && credentials.isSystemKey;
        fallbackReason = "AI hệ thống tạm thời không khả dụng. Đã chuyển sang Smart Engine.";
      }
    } else {
      fallbackReason = quotaFallbackReason || defaultFallbackMessage(provider);
    }

    if (!config) {
      const extracted = extractSemanticConfig(prompt, explicitIndustry);
      config = extracted.config;
      industry = extracted.industry;
    }

    let blockDoc: BlockDocumentV2 = migrateConfigV1ToV2(config, industry);
    if (rawObj) {
      if (typeof rawObj.heroVariant === "string" && BLOCK_CATALOG.hero.variants.some((v) => v.id === rawObj!.heroVariant)) {
        const heroBlk = blockDoc.blocks.find((b) => b.type === "hero");
        if (heroBlk) heroBlk.variant = rawObj.heroVariant;
      }
      if (typeof rawObj.featuresVariant === "string" && BLOCK_CATALOG.features.variants.some((v) => v.id === rawObj!.featuresVariant)) {
        const featBlk = blockDoc.blocks.find((b) => b.type === "features");
        if (featBlk) featBlk.variant = rawObj.featuresVariant;
      }
      if (Array.isArray(rawObj.faq) && rawObj.faq.length > 0) {
        const faqBlk = blockDoc.blocks.find((b) => b.type === "faq");
        if (faqBlk) {
          faqBlk.props.items = rawObj.faq.slice(0, 5).map((q: any) => ({
            question: String(q?.question || "Câu hỏi thường gặp").slice(0, 140),
            answer: String(q?.answer || "Chúng tôi cam kết hỗ trợ tận tình.").slice(0, 320),
          }));
        }
      }
    }

    return NextResponse.json({
      success: true,
      mode: "full",
      provider: usedProvider,
      aiMode,
      creditCharged,
      upgradeRequired,
      fallbackReason,
      industry,
      config,
      blockDoc,
      html: generateLandingPageHtml(blockDoc, { disablePixels: true }),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Lỗi tạo trang bằng AI" }, { status: 500 });
  }
}
