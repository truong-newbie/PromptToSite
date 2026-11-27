import type { BlockDocumentV2 } from "./blocks/v2/types";

export interface CroCheckItem {
  id: string;
  label: string;
  passed: boolean;
  points: number;
  hint: string;
  actionTab?: "blocks" | "settings";
}

export interface CroAuditResult {
  score: number;
  items: CroCheckItem[];
}

export function runCroAudit(doc: BlockDocumentV2, publishedSlug?: string): CroAuditResult {
  const byType = (t: string) => doc.blocks.find((b) => b.type === t);
  const hero = byType("hero");
  const nav = byType("navbar");
  const pricing = byType("pricing");
  const testi = byType("testimonials");
  const gallery = byType("gallery");

  const headline = String(hero?.props?.headline || "").trim();
  const hasRealImg =
    Boolean(String(hero?.props?.heroImage || "").trim()) ||
    Boolean(gallery?.visible);
  const hasOfferOrCountdown =
    Boolean(doc.marketing?.countdownEnabled) ||
    Boolean(String(nav?.props?.discountText || "").trim());
  const hasPricingAndTrust =
    Boolean(pricing?.visible) && Boolean(testi?.visible);
  const hasInstantChat =
    Boolean(doc.marketing?.zaloUrl || doc.marketing?.messengerUrl) &&
    Boolean(String(nav?.props?.hotline || "").trim());
  const hasCustomSlug = Boolean(
    doc.marketing?.customSlug || (publishedSlug && !/^[a-f0-9]{8}$/.test(publishedSlug))
  );
  const hasOg = Boolean(doc.marketing?.ogTitle || doc.marketing?.ogDescription);
  const hasPixel = Boolean(
    doc.marketing?.metaPixelId || doc.marketing?.tiktokPixelId || doc.marketing?.ga4MeasurementId
  );

  const items: CroCheckItem[] = [
    {
      id: "headline",
      label: "Tiêu đề Hero rõ ràng & đánh trúng nhu cầu (15–110 ký tự)",
      passed: headline.length >= 15 && headline.length <= 110,
      points: 15,
      hint: "Giữ tiêu đề ngắn gọn, nêu rõ lợi ích chính để giữ chân khách trong 3 giây đầu.",
      actionTab: "blocks",
    },
    {
      id: "visuals",
      label: "Có hình ảnh Hero hoặc khối Gallery thực tế",
      passed: hasRealImg,
      points: 15,
      hint: "Bật khối Gallery / Before–After và thay ảnh thật để tăng độ tin cậy.",
      actionTab: "blocks",
    },
    {
      id: "offer",
      label: "Có thông điệp ưu đãi hoặc Đếm ngược tạo tính khẩn cấp",
      passed: hasOfferOrCountdown,
      points: 10,
      hint: "Bật thanh Đếm ngược ưu đãi trong Cài đặt Marketing để thúc đẩy khách để lại SĐT.",
      actionTab: "settings",
    },
    {
      id: "trust",
      label: "Hiển thị cả Bảng giá và Đánh giá khách hàng",
      passed: hasPricingAndTrust,
      points: 15,
      hint: "Mở lại khối Bảng giá và Đánh giá trong tab Bố cục để khách yên tâm trước khi chốt.",
      actionTab: "blocks",
    },
    {
      id: "chat",
      label: "Có nút liên hệ tức thì (Hotline + Zalo hoặc Messenger)",
      passed: hasInstantChat,
      points: 15,
      hint: "Gắn SĐT Zalo hoặc link m.me trong Cài đặt Marketing để khách hỏi nhanh.",
      actionTab: "settings",
    },
    {
      id: "slug",
      label: "Đặt đường dẫn Custom Slug dễ nhớ (/s/ten-thuong-hieu)",
      passed: hasCustomSlug,
      points: 10,
      hint: "Đặt slug theo tên thương hiệu trong Cài đặt Marketing giúp tăng tỷ lệ bấm link.",
      actionTab: "settings",
    },
    {
      id: "og",
      label: "Tối ưu thẻ chia sẻ OpenGraph cho Zalo / Facebook",
      passed: hasOg,
      points: 10,
      hint: "Điền Tiêu đề & Mô tả OpenGraph trong Cài đặt Marketing để link đẹp khi gửi khách.",
      actionTab: "settings",
    },
    {
      id: "pixel",
      label: "Đã gắn ít nhất 1 mã đo lường (Meta / TikTok / GA4 Pixel)",
      passed: hasPixel,
      points: 10,
      hint: "Gắn Pixel trong Cài đặt Marketing để đo chuyển đổi khi chạy quảng cáo.",
      actionTab: "settings",
    },
  ];

  const score = items.reduce((sum, it) => sum + (it.passed ? it.points : 0), 0);
  return { score, items };
}
