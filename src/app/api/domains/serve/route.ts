import { NextRequest } from "next/server";
import { getPublishedByCustomDomain } from "@/lib/store";

export const dynamic = "force-dynamic";

const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https://images.unsplash.com https:",
  "connect-src 'self'",
].join("; ");

export async function GET(req: NextRequest) {
  const hostParam = new URL(req.url).searchParams.get("host") || req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const domain = hostParam.trim().toLowerCase().replace(/:\d+$/, "");
  if (!domain) {
    return new Response("Không xác định được tên miền.", { status: 404 });
  }

  const site = await getPublishedByCustomDomain(domain);
  if (!site) {
    return new Response("Tên miền này chưa xuất bản trang hoặc chưa được xác minh.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return new Response(site.html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": CSP_HEADER,
      "Cache-Control": "no-store",
    },
  });
}
