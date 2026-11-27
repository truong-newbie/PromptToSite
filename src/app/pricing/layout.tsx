import type { Metadata } from "next";
import { SITE_ORIGIN } from "@/lib/site-origin";

export const metadata: Metadata = {
  title: "Bảng giá & Gói dịch vụ | PromptToSite",
  description: "Chọn gói Free Trial, Starter, Pro Marketer hoặc Agency tại PromptToSite và thanh toán tự động qua PayOS VietQR.",
  alternates: {
    canonical: "/pricing",
    types: {
      "text/markdown": "/pricing.md",
    },
  },
  openGraph: {
    title: "Bảng giá dịch vụ PromptToSite | Thanh toán PayOS VietQR",
    description: "Bắt đầu miễn phí từ 0đ, nâng cấp linh hoạt theo tháng để mở khóa tên miền riêng SSL, không giới hạn Leads và Go Harness MCP.",
    url: `${SITE_ORIGIN}/pricing`,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Bảng giá PromptToSite" }],
  },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
