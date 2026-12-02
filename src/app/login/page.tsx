import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginClient } from "@/components/auth/LoginClient";
import { getCurrentUser, isDemoModeEnabled, isGoogleOAuthConfigured } from "@/lib/auth";
import { SITE_ORIGIN } from "@/lib/site-origin";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Đăng Nhập Web AI Studio | PromptToSite",
  description: "Đăng nhập PromptToSite bằng Google hoặc email để tạo và xuất bản Landing Page bán hàng trong 30 giây.",
  alternates: { canonical: "/login" },
  openGraph: {
    title: "Đăng Nhập Web AI Studio | PromptToSite",
    description: "Vào Studio tạo Landing Page AI kèm nội dung bán hàng & CRM.",
    url: `${SITE_ORIGIN}/login`,
    type: "website",
    locale: "vi_VN",
    siteName: "PromptToSite",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "PromptToSite Login" }],
  },
};

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }
  return (
    <LoginClient
      initialDemoMode={isDemoModeEnabled()}
      initialGoogleEnabled={isGoogleOAuthConfigured()}
    />
  );
}
