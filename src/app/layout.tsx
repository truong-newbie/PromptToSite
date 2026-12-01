import type { Metadata, Viewport } from "next";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { SITE_ORIGIN } from "@/lib/site-origin";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: "PromptToSite | Tạo Landing Page AI & CRM Chốt Đơn Trong 30 Giây",
  description: "Nền tảng SaaS giúp tạo Landing Page bán hàng 9 khối chuẩn chuyển đổi từ câu lệnh, chỉnh sửa trực quan Click-to-Edit, thu thập Leads CRM và gắn tên miền SSL tự động.",
  alternates: {
    canonical: "/",
    types: {
      "text/markdown": "/index.md",
    },
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "32x32" },
    ],
    shortcut: "/icon.svg",
    apple: "/icon.svg",
  },
  openGraph: {
    title: "PromptToSite | Tạo Landing Page AI & CRM Chốt Đơn Trong 30 Giây",
    description: "Biến mô tả tự nhiên thành Website bán hàng 9 khối chuẩn chuyển đổi, tích hợp CRM Leads, Telegram/Webhook và Custom Domain SSL.",
    url: SITE_ORIGIN,
    type: "website",
    locale: "vi_VN",
    siteName: "PromptToSite",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "PromptToSite — Nền tảng tạo Landing Page AI kèm CRM",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PromptToSite | Tạo Landing Page AI & CRM Trong 30 Giây",
    description: "Kho 9 khối đa biến thể, sửa trực quan Click-to-Edit, thu thập Leads CRM và xuất mã nguồn ZIP sạch.",
    images: ["/opengraph-image"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2563eb",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="alternate icon" href="/favicon.ico" />
      </head>
      <body className="font-sans antialiased min-h-screen bg-slate-50 text-slate-800">
        {children}
        <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />
      </body>
    </html>
  );
}
