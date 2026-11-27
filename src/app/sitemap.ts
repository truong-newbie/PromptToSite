import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/lib/site-origin";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-11-27T00:00:00Z");
  return [
    {
      url: `${SITE_ORIGIN}/`,
      lastModified,
    },
    {
      url: `${SITE_ORIGIN}/pricing`,
      lastModified,
    },
  ];
}
