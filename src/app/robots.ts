import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/lib/site-origin";

// Chính sách Phương án A: mở cho cả bot tìm kiếm lẫn bot AI trên trang công khai; chặn khu vực quản trị & API.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/"],
        disallow: ["/api/", "/studio", "/projects", "/admin", "/pay/"],
      },
    ],
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  };
}
