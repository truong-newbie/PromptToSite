import { NextRequest } from "next/server";
import { getPublishedByCustomDomain } from "@/lib/store";
import { buildPublishedCspForHtml, injectAnalyticsSnippet } from "@/lib/analytics-snippet";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const hostParam =
    req.nextUrl.searchParams.get("domain") ||
    req.headers.get("x-vercel-forwarded-host") ||
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    "";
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

  const htmlWithAnalytics = injectAnalyticsSnippet(site.html, site.slug);
  return new Response(htmlWithAnalytics, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": buildPublishedCspForHtml(htmlWithAnalytics),
      "Cache-Control": "no-store",
    },
  });
}
