import { IndustryType } from "../../types";
import type { TemplateBlockConfig } from "../template-engine";
import { normalizeMarketingConfig } from "../../marketing";
import { BLOCK_CATALOG, BlockDocumentV2, BlockItem, BlockType, resolveFontOption } from "./types";

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const safeHex = (v: unknown, fallback: string) =>
  typeof v === "string" && HEX_RE.test(v.trim()) ? v.trim() : fallback;

const safeStr = (v: unknown, fallback: string, max = 400) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : fallback;

const INDUSTRY_SOCIAL_PROOF: Record<IndustryType, { value: string; label: string }[]> = {
  spa: [
    { value: "12.000+", label: "Khách hàng phục vụ" },
    { value: "98%", label: "Đánh giá hài lòng" },
    { value: "15 năm", label: "Kinh nghiệm bác sĩ" },
    { value: "100%", label: "Cam kết bằng văn bản" },
  ],
  coffee: [
    { value: "100%", label: "Hạt chín cây tuyển chọn" },
    { value: "4.9/5★", label: "Điểm đánh giá" },
    { value: "50.000+", label: "Đơn giao toàn quốc" },
    { value: "24h", label: "Rang mới mỗi ngày" },
  ],
  course: [
    { value: "8.500+", label: "Học viên tốt nghiệp" },
    { value: "5x", label: "Tăng hiệu suất công việc" },
    { value: "1:1", label: "Mentor sửa đồ án" },
    { value: "96%", label: "Áp dụng ngay sau khóa" },
  ],
  fashion: [
    { value: "25.000+", label: "Sản phẩm đã bán" },
    { value: "7 ngày", label: "Đổi size tận nơi" },
    { value: "4.9/5★", label: "Khách hàng yêu thích" },
    { value: "100%", label: "Chất liệu tuyển chọn" },
  ],
  general: [
    { value: "500+", label: "Doanh nghiệp tin dùng" },
    { value: "99%", label: "Đúng tiến độ cam kết" },
    { value: "15 phút", label: "Hỗ trợ kỹ thuật" },
    { value: "24/7", label: "Đồng hành vận hành" },
  ],
};

const INDUSTRY_FAQ: Record<IndustryType, { question: string; answer: string }[]> = {
  spa: [
    { question: "Liệu trình có đau hay cần thời gian nghỉ dưỡng không?", answer: "Công nghệ không xâm lấn giúp bạn sinh hoạt và đi làm bình thường ngay sau buổi trị liệu." },
    { question: "Nếu không đạt hiệu quả cam kết thì sao?", answer: "Chúng tôi ký văn bản cam kết rõ ràng và hoàn tiền 100% nếu không đạt kết quả như đã tư vấn." },
    { question: "Đặt lịch trước có mất thêm phụ phí không?", answer: "Hoàn toàn miễn phí thăm khám, soi da và tư vấn 1:1 cùng bác sĩ chuyên khoa." },
  ],
  coffee: [
    { question: "Cà phê có tẩm ướp bơ hay hương liệu không?", answer: "100% rang mộc nguyên chất từ hạt chín cây Cầu Đất và Pleiku, giữ nguyên vị ngọt hậu tự nhiên." },
    { question: "Có hỗ trợ xay sẵn theo dụng cụ pha không?", answer: "Có, bạn chỉ cần ghi chú pha phin, espresso hay pour over khi đặt hàng." },
    { question: "Thời gian giao hàng toàn quốc mất bao lâu?", answer: "Nội thành giao trong 2–4 giờ; các tỉnh thành khác từ 1–3 ngày làm việc." },
  ],
  course: [
    { question: "Người chưa biết lập trình có học được không?", answer: "Hoàn toàn được. Lộ trình đi từ tư duy cơ bản đến thực hành từng bước không cần viết code phức tạp." },
    { question: "Nếu bận không tham gia buổi trực tiếp thì sao?", answer: "Mỗi buổi học đều có video ghi hình chuẩn HD và mentor hỗ trợ giải đáp trong nhóm kín." },
    { question: "Học xong có được cấp chứng chỉ và tài liệu không?", answer: "Học viên hoàn thành đồ án được cấp chứng chỉ và tặng trọn đời thư viện template cập nhật mới." },
  ],
  fashion: [
    { question: "Nếu mặc không vừa size có được đổi không?", answer: "Hỗ trợ đổi size và đổi mẫu tận nơi trong 7 ngày, không tốn thêm chi phí phát sinh." },
    { question: "Sản phẩm thực tế có giống hình chụp không?", answer: "100% ảnh thật do studio tự chụp. Khách hàng được kiểm tra hàng trước khi thanh toán." },
    { question: "Mua từ 2 sản phẩm có ưu đãi gì?", answer: "Giảm ngay 30% và miễn phí vận chuyển nhanh toàn quốc kèm hộp quà cao cấp." },
  ],
  general: [
    { question: "Thời gian triển khai mất bao lâu?", answer: "Đội ngũ bàn giao nhanh trong ngày và đồng hành tối ưu trong suốt thời gian sử dụng." },
    { question: "Có phát sinh chi phí ẩn sau khi ký gói không?", answer: "Không. Mọi chi phí đều được niêm yết công khai trên bảng giá và ghi rõ trong hợp đồng." },
    { question: "Chế độ bảo hành và hỗ trợ kỹ thuật thế nào?", answer: "Hỗ trợ trực tiếp 24/7 qua hotline và Telegram trong vòng 15 phút." },
  ],
};

export function isBlockDocumentV2(raw: unknown): raw is BlockDocumentV2 {
  return Boolean(
    raw &&
      typeof raw === "object" &&
      (raw as any).schemaVersion === 2 &&
      Array.isArray((raw as any).blocks) &&
      (raw as any).theme
  );
}

export function migrateConfigV1ToV2(
  v1: TemplateBlockConfig,
  industry: IndustryType = "general"
): BlockDocumentV2 {
  const proofItems = INDUSTRY_SOCIAL_PROOF[industry] || INDUSTRY_SOCIAL_PROOF.general;
  const faqItems = INDUSTRY_FAQ[industry] || INDUSTRY_FAQ.general;

  return {
    schemaVersion: 2,
    theme: {
      brandName: v1.brandName,
      primaryColorHex: safeHex(v1.primaryColorHex, "#1d4ed8"),
      accentColorHex: safeHex(v1.accentColorHex, "#0284c7"),
      hidePlatformBadge: false,
    },
    blocks: [
      {
        id: "blk_navbar",
        type: "navbar",
        variant: "cta-bar",
        visible: true,
        props: {
          showAnnouncement: true,
          discountText: v1.discountText,
          brandName: v1.brandName,
          tagline: v1.tagline,
          hotline: v1.hotline,
          ctaText: "Đăng Ký",
        },
      },
      {
        id: "blk_hero",
        type: "hero",
        variant: "split-image",
        visible: true,
        props: {
          badge: "Cam kết dịch vụ chất lượng cao",
          headline: v1.headline,
          subheadline: v1.subheadline,
          primaryCta: "Đăng Ký Tư Vấn Miễn Phí",
          secondaryCta: "Xem Bảng Giá",
          trustNote: "Được nhiều khách hàng tin tưởng lựa chọn",
          heroImage: v1.heroImage,
          cardTitle: "Dịch vụ chu đáo, tận tâm",
          cardSubtitle: "Tư vấn hỗ trợ trực tiếp trên toàn quốc",
        },
      },
      {
        id: "blk_social",
        type: "socialProof",
        variant: "stats-grid",
        visible: true,
        props: {
          heading: "CON SỐ BIẾT NÓI",
          items: proofItems.map((x) => ({ ...x })),
        },
      },
      {
        id: "blk_features",
        type: "features",
        variant: "three-col-cards",
        visible: true,
        props: {
          eyebrow: "Lợi Thế Nổi Bật",
          heading: "Tại Sao Khách Hàng Luôn Tin Chọn Chúng Tôi?",
          items: v1.features.map((f) => ({ ...f })),
        },
      },
      {
        id: "blk_gallery",
        type: "gallery",
        variant: "grid-showcase",
        visible: false,
        props: {
          eyebrow: "Hình Ảnh Thực Tế",
          heading: "Không Gian & Kết Quả Khách Hàng",
          subheading: "Cập nhật hình ảnh thực tế để tăng độ tin cậy và tỷ lệ chốt đơn.",
          beforeLabel: "TRƯỚC",
          afterLabel: "SAU",
          beforeImage: v1.heroImage,
          afterImage: v1.heroImage,
          items: [
            { image: v1.heroImage, caption: `${v1.brandName} — Hình ảnh thực tế 1` },
            { image: v1.heroImage, caption: `${v1.brandName} — Hình ảnh thực tế 2` },
            { image: v1.heroImage, caption: `${v1.brandName} — Hình ảnh thực tế 3` },
          ],
        },
      },
      {
        id: "blk_video",
        type: "video",
        variant: "centered-cinema",
        visible: false,
        props: {
          eyebrow: "Video Trải Nghiệm",
          heading: `Khám Phá Thực Tế Tại ${v1.brandName}`,
          subheading: "Xem video 60 giây giới thiệu quy trình và cảm nhận thực tế từ khách hàng.",
          videoUrl: "",
          embedUrl: "",
        },
      },
      {
        id: "blk_pricing",
        type: "pricing",
        variant: "three-tier-cards",
        visible: true,
        props: {
          eyebrow: "Bảng Giá Công Khai",
          heading: "Các Gói Dịch Vụ Phổ Biến",
          subheading: "Chi phí hợp lý, minh bạch, cam kết không phát sinh phụ phí.",
          items: v1.pricing.map((p) => ({ ...p })),
        },
      },
      {
        id: "blk_testimonials",
        type: "testimonials",
        variant: "two-col-quotes",
        visible: true,
        props: {
          eyebrow: "Đánh Giá Thực Tế",
          heading: "Cảm Nhận Từ Khách Hàng",
          items: v1.testimonials.map((t) => ({ ...t })),
        },
      },
      {
        id: "blk_faq",
        type: "faq",
        variant: "accordion",
        visible: true,
        props: {
          eyebrow: "Giải Đáp Thắc Mắc",
          heading: "Câu Hỏi Thường Gặp",
          items: faqItems.map((q) => ({ ...q })),
        },
      },
      {
        id: "blk_cta",
        type: "cta",
        variant: "lead-form-centered",
        visible: true,
        props: {
          heading: "Đăng Ký Nhận Tư Vấn",
          subheading: "Chuyên viên sẽ liên hệ lại hỗ trợ bạn trong vòng 10 phút.",
          hotline: v1.hotline,
          submitText: "Gửi Yêu Cầu Tư Vấn",
          privacyNotice: "Thông tin của bạn được bảo mật và chỉ dùng để tư vấn.",
          bulletPoints: [
            { text: "Tư vấn 1:1 miễn phí theo đúng nhu cầu thực tế" },
            { text: "Báo giá minh bạch, không phát sinh phụ phí" },
            { text: "Ưu đãi giữ chỗ ngay khi đăng ký hôm nay" },
          ],
        },
      },
      {
        id: "blk_footer",
        type: "footer",
        variant: "clean-business",
        visible: true,
        props: {
          brandName: v1.brandName,
          hotline: v1.hotline,
          address: "Hệ thống phục vụ khách hàng toàn quốc",
          email: "hotro@thuonghieu.vn",
          businessInfo: `${v1.brandName} — ${v1.tagline}`,
          copyright: `© ${new Date().getFullYear()} ${v1.brandName}. Bảo lưu mọi quyền.`,
        },
      },
    ],
  };
}

export function extractV1FromV2(doc: BlockDocumentV2, fallback: TemplateBlockConfig): TemplateBlockConfig {
  const byType = (t: BlockType) => doc.blocks.find((b) => b.type === t);
  const nav = byType("navbar");
  const hero = byType("hero");
  const feat = byType("features");
  const price = byType("pricing");
  const testi = byType("testimonials");
  const foot = byType("footer");

  return {
    brandName: safeStr(nav?.props?.brandName ?? doc.theme.brandName, fallback.brandName, 60),
    tagline: safeStr(nav?.props?.tagline, fallback.tagline, 100),
    headline: safeStr(hero?.props?.headline, fallback.headline, 160),
    subheadline: safeStr(hero?.props?.subheadline, fallback.subheadline, 320),
    discountText: safeStr(nav?.props?.discountText, fallback.discountText, 160),
    primaryColorHex: safeHex(doc.theme.primaryColorHex, fallback.primaryColorHex),
    accentColorHex: safeHex(doc.theme.accentColorHex, fallback.accentColorHex),
    heroImage: safeStr(hero?.props?.heroImage, fallback.heroImage, 500),
    hotline: safeStr(nav?.props?.hotline ?? foot?.props?.hotline, fallback.hotline, 24),
    features: Array.isArray(feat?.props?.items) && feat.props.items.length > 0
      ? feat.props.items.slice(0, 6).map((x: any, i: number) => ({
          title: safeStr(x?.title, fallback.features[i % fallback.features.length].title, 80),
          desc: safeStr(x?.desc, fallback.features[i % fallback.features.length].desc, 220),
          icon: safeStr(x?.icon, fallback.features[i % fallback.features.length].icon, 8),
        }))
      : fallback.features,
    pricing: Array.isArray(price?.props?.items) && price.props.items.length > 0
      ? price.props.items.slice(0, 6).map((x: any, i: number) => ({
          name: safeStr(x?.name, fallback.pricing[i % fallback.pricing.length].name, 70),
          price: safeStr(x?.price, fallback.pricing[i % fallback.pricing.length].price, 30),
          originalPrice: safeStr(x?.originalPrice, fallback.pricing[i % fallback.pricing.length].originalPrice, 30),
          desc: safeStr(x?.desc, fallback.pricing[i % fallback.pricing.length].desc, 220),
          badge: typeof x?.badge === "string" && x.badge.trim() ? x.badge.trim().slice(0, 30) : undefined,
        }))
      : fallback.pricing,
    testimonials: Array.isArray(testi?.props?.items) && testi.props.items.length > 0
      ? testi.props.items.slice(0, 6).map((x: any, i: number) => ({
          name: safeStr(x?.name, fallback.testimonials[i % fallback.testimonials.length].name, 70),
          role: safeStr(x?.role, fallback.testimonials[i % fallback.testimonials.length].role, 70),
          comment: safeStr(x?.comment, fallback.testimonials[i % fallback.testimonials.length].comment, 300),
          rating: Math.min(5, Math.max(1, Math.round(Number(x?.rating) || 5))),
        }))
      : fallback.testimonials,
  };
}

export function normalizeBlockDocument(
  raw: unknown,
  fallbackV1: TemplateBlockConfig,
  industry: IndustryType = "general"
): BlockDocumentV2 {
  const baseDoc = migrateConfigV1ToV2(fallbackV1, industry);
  if (!isBlockDocumentV2(raw)) {
    return baseDoc;
  }

  const theme = {
    brandName: safeStr(raw.theme?.brandName, baseDoc.theme.brandName, 80),
    primaryColorHex: safeHex(raw.theme?.primaryColorHex, baseDoc.theme.primaryColorHex),
    accentColorHex: safeHex(raw.theme?.accentColorHex, baseDoc.theme.accentColorHex),
    fontFamily: resolveFontOption(raw.theme?.fontFamily).id,
    hidePlatformBadge: Boolean(raw.theme?.hidePlatformBadge),
  };

  const baseByType = new Map<BlockType, BlockItem>(baseDoc.blocks.map((b) => [b.type, b]));
  const seenTypes = new Set<BlockType>();
  const normalizedBlocks: BlockItem[] = [];

  for (const item of raw.blocks) {
    if (!item || typeof item !== "object") continue;
    const type = item.type as BlockType;
    const catalog = BLOCK_CATALOG[type];
    const baseBlock = baseByType.get(type);
    if (!catalog || !baseBlock || seenTypes.has(type)) continue;
    seenTypes.add(type);

    const validVariant = catalog.variants.some((v) => v.id === item.variant)
      ? item.variant
      : baseBlock.variant;

    const mergedProps: Record<string, any> = { ...baseBlock.props };
    if (item.props && typeof item.props === "object") {
      for (const [k, val] of Object.entries(item.props)) {
        if (val === undefined || val === null) continue;
        if (Array.isArray(val) && Array.isArray(baseBlock.props[k])) {
          if (val.length > 0) mergedProps[k] = val.slice(0, 6);
        } else if (typeof val === "boolean" || typeof val === "string" || typeof val === "number") {
          mergedProps[k] = typeof val === "string" ? val.slice(0, 500) : val;
        }
      }
    }

    normalizedBlocks.push({
      id: typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 40) : baseBlock.id,
      type,
      variant: validVariant,
      visible: typeof item.visible === "boolean" ? item.visible : true,
      props: mergedProps,
    });
  }

  for (const fb of baseDoc.blocks) {
    if (!seenTypes.has(fb.type)) {
      normalizedBlocks.push(fb);
    }
  }

  const marketing = normalizeMarketingConfig((raw as any).marketing);

  return {
    schemaVersion: 2,
    theme,
    blocks: normalizedBlocks,
    ...(marketing ? { marketing } : {}),
  };
}
