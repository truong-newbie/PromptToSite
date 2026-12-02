import React from "react";
import type { Metadata } from "next";
import { PricingClient } from "@/components/pricing/PricingClient";
import { getCurrentUser } from "@/lib/auth";
import { isPayosConfigured } from "@/lib/payos";
import { SITE_ORIGIN } from "@/lib/site-origin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bảng Giá SaaS (Từ 0đ – 199.000đ/tháng) | PromptToSite",
  description:
    "Thanh toán theo tháng linh hoạt qua PayOS VietQR: Free Trial 0đ, Starter 199k, Pro Marketer 499k, Agency 1.299k kèm Tên miền SSL & CRM.",
  alternates: {
    canonical: "/pricing",
    types: {
      "text/markdown": "/pricing.md",
    },
  },
  openGraph: {
    title: "Bảng Giá Dịch Vụ PromptToSite — Từ 199.000đ/tháng",
    description:
      "Tạo Landing Page AI kèm nội dung bán hàng, tên miền riêng SSL, báo đơn trực tuyến và thanh toán PayOS VietQR tự động.",
    url: `${SITE_ORIGIN}/pricing`,
    type: "website",
    locale: "vi_VN",
    siteName: "PromptToSite",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Bảng giá PromptToSite" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Bảng Giá Dịch Vụ PromptToSite",
    description: "Thanh toán theo tháng linh hoạt từ 199.000đ qua PayOS VietQR.",
    images: ["/opengraph-image"],
  },
};

export default async function PricingPage() {
  const user = await getCurrentUser();
  return (
    <PricingClient
      initialAuthenticated={Boolean(user)}
      initialPayosConfigured={isPayosConfigured()}
      isProduction={process.env.NODE_ENV === "production"}
    />
  );
}
