import { NextRequest } from "next/server";
import { inspectCustomDomainServe } from "@/lib/store";
import { buildPublishedCspForHtml, injectAnalyticsSnippet } from "@/lib/analytics-snippet";
import { buildPrivacyPolicyHtml } from "@/lib/privacy-html";

export const dynamic = "force-dynamic";

const REASON_MESSAGE: Record<string, string> = {
  no_db_on_prod: "Máy chủ Vercel chưa cấu hình DATABASE_URL nên không dùng chung dữ liệu tên miền giữa các lần xử lý.",
  domain_not_attached: "Tên miền này chưa được gắn (hoặc chưa lưu) vào dự án nào trên máy chủ.",
  domain_not_verified: "Tên miền đã gắn vào dự án nhưng chưa bấm “Kiểm tra & Kích hoạt” xong (trạng thái DNS vẫn đang chờ).",
  not_published: "Tên miền đã kích hoạt HTTPS nhưng dự án này chưa bấm nút “Xuất bản” trang. Hãy vào Studio bấm Xuất bản một lần.",
};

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

  const lookup = await inspectCustomDomainServe(domain);
  if (!lookup.ok) {
    const msg = REASON_MESSAGE[lookup.reason] || "Tên miền này chưa xuất bản trang hoặc chưa được xác minh.";
    return new Response(msg, {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const site = lookup.site;

  if (req.nextUrl.searchParams.get("page") === "privacy") {
    const privacyHtml = buildPrivacyPolicyHtml(site.brandName, "/");
    return new Response(privacyHtml, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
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
