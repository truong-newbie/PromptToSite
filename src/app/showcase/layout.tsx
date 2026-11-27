import type { Metadata } from "next";
import { SITE_ORIGIN } from "@/lib/site-origin";

export const metadata: Metadata = {
  title: "PromptToSite | Tạo Landing Page AI & CRM Chốt Đơn Trong 30 Giây",
  description: "Nền tảng SaaS tạo và xuất bản Landing Page bán hàng 9 khối chuẩn chuyển đổi, chỉnh sửa trực quan Click-to-Edit, CRM thu thập Leads và Custom Domain SSL.",
  alternates: {
    canonical: "/",
    types: {
      "text/markdown": "/index.md",
    },
  },
  openGraph: {
    title: "PromptToSite | Tạo Landing Page AI & CRM Trong 30 Giây",
    description: "Kho 9 khối đa biến thể, sửa trực quan Click-to-Edit, báo Lead Telegram/Webhook và kết nối AI qua MCP Server.",
    url: SITE_ORIGIN,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "PromptToSite SaaS Platform" }],
  },
};

export default function ShowcaseLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

