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
import { incrementAiUsage } from "@/lib/store";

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

async function callGemini(systemPrompt: string, userPrompt: string, apiKey: string): Promise<unknown> {
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.7 },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Gemini trả về lỗi ${res.status}`);
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini không trả về nội dung");
  return JSON.parse(text);
}

async function callOpenAI(systemPrompt: string, userPrompt: string, apiKey: string): Promise<unknown> {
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
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`OpenAI trả về lỗi ${res.status}`);
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI không trả về nội dung");
  return JSON.parse(content);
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
    const isByok = Boolean(apiKey);
    if (user) {
      const check = await assertCanUseAi(user.id, isByok);
      if (!check.allowed) {
        return NextResponse.json(
          { error: check.error, upgradeRequired: true, limitType: check.limitType },
          { status: check.status }
        );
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
      let fallbackReason: string | undefined;

      if ((provider === "gemini" || provider === "openai") && apiKey) {
        try {
          const catalog = BLOCK_CATALOG[target.type];
          const patchSys = `Bạn là chuyên gia CRO & Copywriter. Hãy cập nhật DUY NHẤT JSON props (và tùy chọn variant trong [${catalog.variants.map((v) => v.id).join(", ")}]) cho khối "${target.type}" dựa trên yêu cầu của người dùng. Trả về JSON dạng { "variant": "...", "props": { ...giữ nguyên các key hiện có... } }.`;
          const patchUser = `Props hiện tại:\n${JSON.stringify(target.props, null, 2)}\n\nYêu cầu sửa khối này: "${prompt}"`;
          const raw = (provider === "gemini"
            ? await callGemini(patchSys, patchUser, apiKey)
            : await callOpenAI(patchSys, patchUser, apiKey)) as Record<string, any>;
          if (raw && typeof raw.props === "object") {
            nextProps = raw.props;
          } else if (raw && typeof raw === "object") {
            nextProps = raw;
          }
          if (typeof raw?.variant === "string" && catalog.variants.some((v) => v.id === raw.variant)) {
            nextVariant = raw.variant;
          }
          usedProvider = provider === "gemini" ? "gemini-2.0-flash" : "gpt-4o-mini";
        } catch (err: any) {
          fallbackReason = `${err?.message || "Gọi AI thất bại"}. Đã cập nhật khối bằng Smart Engine.`;
        }
      } else if (provider === "gemini" || provider === "openai") {
        fallbackReason = "Chưa nhập API key nên đã dùng Smart Engine cho khối này.";
      }

      if (!nextProps) {
        nextProps = smartPatchBlockOffline(target.props, target.type, prompt);
      }

      const nextDoc = patchSingleBlockProps(baseDoc, target.id, nextProps, nextVariant);
      const config = extractV1FromV2(nextDoc, INDUSTRY_PRESETS[industry]);
      if (user && !isByok) await incrementAiUsage(user.id);
      return NextResponse.json({
        success: true,
        mode: "patch_block",
        patchedBlockId: target.id,
        provider: usedProvider,
        fallbackReason,
        industry,
        config,
        blockDoc: nextDoc,
        html: generateLandingPageHtml(nextDoc),
      });
    }

    // Chế độ sinh toàn bộ Landing Page 9 khối (Full)
    let rawObj: Record<string, any> | null = null;
    let config: TemplateBlockConfig | null = null;
    let industry: IndustryType = "general";
    let usedProvider = "smart-template-engine";
    let fallbackReason: string | undefined;

    if ((provider === "gemini" || provider === "openai") && !apiKey) {
      fallbackReason = "Chưa nhập API key nên đã dùng Smart Template Engine.";
    } else if (provider === "gemini" || provider === "openai") {
      try {
        const raw =
          provider === "gemini"
            ? await callGemini(CRO_SYSTEM_PROMPT, `Tạo Landing Page cho yêu cầu: "${prompt}"`, apiKey)
            : await callOpenAI(CRO_SYSTEM_PROMPT, `Tạo Landing Page cho yêu cầu: "${prompt}"`, apiKey);
        rawObj = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
        industry = explicitIndustry && explicitIndustry in INDUSTRY_PRESETS ? explicitIndustry : detectIndustry(prompt);
        config = normalizeConfig(rawObj, INDUSTRY_PRESETS[industry]);
        usedProvider = provider === "gemini" ? "gemini-2.0-flash" : "gpt-4o-mini";
      } catch (err: any) {
        fallbackReason = `${err?.message || "Gọi AI thất bại"}. Đã chuyển sang Smart Template Engine.`;
      }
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

    if (user && !isByok) await incrementAiUsage(user.id);
    return NextResponse.json({
      success: true,
      mode: "full",
      provider: usedProvider,
      fallbackReason,
      industry,
      config,
      blockDoc,
      html: generateLandingPageHtml(blockDoc),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Lỗi tạo trang bằng AI" }, { status: 500 });
  }
}
