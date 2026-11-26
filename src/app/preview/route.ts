import { INDUSTRY_PRESETS, generateLandingPageHtml } from "@/lib/blocks/template-engine";
import { getSite } from "@/lib/store";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Xem trang mới nhất (do Studio hoặc AI Agent qua MCP tạo ra) trong một tab riêng.
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Vui lòng đăng nhập.", { status: 401 });
  }
  const projectId = new URL(req.url).searchParams.get("projectId") || undefined;
  const site = await getSite(projectId, user.id);
  const html = generateLandingPageHtml(site?.blockDoc ?? site?.config ?? INDUSTRY_PRESETS.spa);
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
