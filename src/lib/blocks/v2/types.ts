import type { MarketingConfig } from "../../marketing";

export type BlockType =
  | "navbar"
  | "hero"
  | "socialProof"
  | "features"
  | "gallery"
  | "video"
  | "pricing"
  | "testimonials"
  | "faq"
  | "cta"
  | "footer";

export interface FontOption {
  id: "plus-jakarta" | "be-vietnam" | "inter" | "playfair";
  label: string;
  cssFamily: string;
  googleHref: string;
}

export const FONT_CATALOG: FontOption[] = [
  {
    id: "plus-jakarta",
    label: "Plus Jakarta Sans (SaaS hiện đại)",
    cssFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    googleHref: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
  },
  {
    id: "be-vietnam",
    label: "Be Vietnam Pro (Chuẩn tiếng Việt)",
    cssFamily: "'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    googleHref: "https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap",
  },
  {
    id: "inter",
    label: "Inter (Tối giản B2B / Tech)",
    cssFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    googleHref: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap",
  },
  {
    id: "playfair",
    label: "Playfair + Jakarta (Sang trọng / BĐS)",
    cssFamily: "'Playfair Display', Georgia, 'Times New Roman', serif",
    googleHref: "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
  },
];

export function resolveFontOption(fontId?: string): FontOption {
  return FONT_CATALOG.find((f) => f.id === fontId) || FONT_CATALOG[0];
}

export interface BlockItem {
  id: string;
  type: BlockType;
  variant: string;
  visible: boolean;
  props: Record<string, any>;
}

export interface BlockTheme {
  brandName: string;
  primaryColorHex: string;
  accentColorHex: string;
  fontFamily?: string;
  hidePlatformBadge?: boolean;
}

export interface BlockDocumentV2 {
  schemaVersion: 2;
  theme: BlockTheme;
  blocks: BlockItem[];
  marketing?: MarketingConfig;
}

export const BLOCK_CATALOG: Record<
  BlockType,
  {
    label: string;
    description: string;
    variants: { id: string; label: string }[];
  }
> = {
  navbar: {
    label: "Thanh điều hướng",
    description: "Logo thương hiệu, thanh ưu đãi, menu và nút gọi hotline",
    variants: [
      { id: "cta-bar", label: "Kèm thanh ưu đãi" },
      { id: "minimal", label: "Tối giản" },
      { id: "sticky-pill", label: "Nổi bo tròn" },
    ],
  },
  hero: {
    label: "Hero đầu trang",
    description: "Tiêu đề thu hút chú ý, mô tả giá trị, CTA và ảnh đại diện",
    variants: [
      { id: "split-image", label: "Chia 2 cột kèm ảnh" },
      { id: "centered-banner", label: "Căn giữa banner rộng" },
      { id: "dark-spotlight", label: "Nền tối tương phản cao" },
      { id: "editorial-luxury", label: "Tạp chí cao cấp" },
      { id: "video-lead", label: "Hero kèm Form nhanh" },
    ],
  },
  socialProof: {
    label: "Bằng chứng uy tín",
    description: "Số liệu thực tế hoặc dải huy hiệu đối tác",
    variants: [
      { id: "stats-grid", label: "Lưới 4 chỉ số" },
      { id: "logo-strip", label: "Dải huy hiệu ngang" },
    ],
  },
  features: {
    label: "Lợi thế nổi bật",
    description: "Các điểm mạnh, cam kết và giá trị khác biệt",
    variants: [
      { id: "three-col-cards", label: "3 cột thẻ nổi" },
      { id: "alternating-rows", label: "Danh sách hàng dọc" },
      { id: "icon-list", label: "Lưới danh sách gọn" },
      { id: "bento-grid", label: "Lưới Bento hiện đại" },
    ],
  },
  gallery: {
    label: "Thư viện ảnh & Before-After",
    description: "Ảnh thực tế sản phẩm hoặc thanh kéo so sánh Trước – Sau",
    variants: [
      { id: "grid-showcase", label: "Lưới ảnh thực tế" },
      { id: "before-after", label: "Thanh kéo Trước – Sau" },
    ],
  },
  video: {
    label: "Video giới thiệu",
    description: "Nhúng video YouTube hoặc Vimeo giới thiệu sản phẩm",
    variants: [
      { id: "centered-cinema", label: "Khung rộng căn giữa" },
      { id: "split-story", label: "Chia 2 cột kèm mô tả" },
    ],
  },
  pricing: {
    label: "Bảng giá dịch vụ",
    description: "Các gói sản phẩm/dịch vụ kèm giá ưu đãi",
    variants: [
      { id: "three-tier-cards", label: "3 cột gói nổi bật" },
      { id: "comparison-highlight", label: "Hàng ngang so sánh" },
      { id: "featured-ribbon", label: "Bảng giá ruy-băng nổi bật" },
    ],
  },
  testimonials: {
    label: "Đánh giá khách hàng",
    description: "Phản hồi thực tế và xếp hạng sao từ khách đã dùng",
    variants: [
      { id: "two-col-quotes", label: "2 cột trích dẫn" },
      { id: "compact-stars-grid", label: "Thẻ xác thực gọn" },
      { id: "metric-cards", label: "Thẻ chỉ số & đánh giá" },
    ],
  },
  faq: {
    label: "Câu hỏi thường gặp",
    description: "Giải đáp thắc mắc để tăng tỷ lệ chốt đơn",
    variants: [
      { id: "accordion", label: "Đóng mở Accordion" },
      { id: "two-col-qa", label: "2 cột mở sẵn" },
    ],
  },
  cta: {
    label: "Form đăng ký (CTA)",
    description: "Biểu mẫu thu thập thông tin khách hàng chuẩn BVDLCN",
    variants: [
      { id: "lead-form-centered", label: "Form căn giữa" },
      { id: "lead-form-split", label: "2 cột cam kết + Form" },
      { id: "urgency-banner", label: "Banner ưu đãi tương phản" },
    ],
  },
  footer: {
    label: "Chân trang & Pháp lý",
    description: "Thông tin liên hệ, địa chỉ, chính sách TMĐT",
    variants: [
      { id: "clean-business", label: "Gọn một cột" },
      { id: "detailed-legal", label: "3 cột chuẩn TMĐT" },
    ],
  },
};

export const BLOCK_TYPES_ORDER: BlockType[] = [
  "navbar",
  "hero",
  "socialProof",
  "features",
  "gallery",
  "video",
  "pricing",
  "testimonials",
  "faq",
  "cta",
  "footer",
];
