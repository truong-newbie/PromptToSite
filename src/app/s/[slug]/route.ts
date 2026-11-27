import { getPublished } from "@/lib/store";
import { buildPublishedCspForHtml, injectAnalyticsSnippet } from "@/lib/analytics-snippet";

export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const site = await getPublished(params.slug);
  if (!site) {
    return new Response("Không tìm thấy trang này.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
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
