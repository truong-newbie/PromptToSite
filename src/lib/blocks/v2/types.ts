import type { MarketingConfig } from "../../marketing";

export type BlockType =
  | "navbar"
  | "hero"
  | "socialProof"
  | "features"
  | "pricing"
  | "testimonials"
  | "faq"
  | "cta"
  | "footer";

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
    ],
  },
  pricing: {
    label: "Bảng giá dịch vụ",
    description: "Các gói sản phẩm/dịch vụ kèm giá ưu đãi",
    variants: [
      { id: "three-tier-cards", label: "3 cột gói nổi bật" },
      { id: "comparison-highlight", label: "Hàng ngang so sánh" },
    ],
  },
  testimonials: {
    label: "Đánh giá khách hàng",
    description: "Phản hồi thực tế và xếp hạng sao từ khách đã dùng",
    variants: [
      { id: "two-col-quotes", label: "2 cột trích dẫn" },
      { id: "compact-stars-grid", label: "Thẻ xác thực gọn" },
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
  "pricing",
  "testimonials",
  "faq",
  "cta",
  "footer",
];
