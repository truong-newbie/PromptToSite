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

async function callGeminiModel(
  model: string,
  systemPrompt: string,
  userPrompt: string,
  apiKey: string
): Promise<unknown> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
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
  apiKey: string
): Promise<{ raw: unknown; modelName: string }> {
  let lastError: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      const raw = await callGeminiModel(model, systemPrompt, userPrompt, apiKey);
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
  credentials: NonNullable<AiCredentials>
): Promise<{ raw: unknown; modelName: string }> {
  if (credentials.provider === "openai") {
    return callOpenAI(systemPrompt, userPrompt, credentials.apiKey);
  }
  try {
    return await callGemini(systemPrompt, userPrompt, credentials.apiKey);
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
    const mode = body.mode === "patch_block" ? "patch_block" : "full";

    if (!prompt) {
      return NextResponse.json({ error: "Vui lòng nhập mô tả trang web." }, { status: 400 });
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
          `Tạo Landing Page cho yêu cầu: "${prompt}"`,
          credentials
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
