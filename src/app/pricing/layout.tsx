import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bảng giá & Gói dịch vụ | PromptToSite",
  description: "Chọn gói dịch vụ PromptToSite phù hợp và thanh toán tự động qua PayOS VietQR.",
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
