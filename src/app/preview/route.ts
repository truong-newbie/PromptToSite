import { INDUSTRY_PRESETS, migrateConfigV1ToV2 } from "@/lib/blocks/template-engine";
import { isHarnessEnabled, renderHtmlViaHarness } from "@/lib/harness-client";
import { getSite } from "@/lib/store";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Xem trang mới nhất (do Studio hoặc AI Agent qua MCP tạo ra) trong một tab riêng.
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Vui lòng đăng nhập.", { status: 401 });
  }
  if (!isHarnessEnabled()) {
    return new Response("Core Engine (Go Harness) chưa được cấu hình.", { status: 503 });
  }
  const projectId = new URL(req.url).searchParams.get("projectId") || undefined;
  const site = await getSite(projectId, user.id);
  const doc = site?.blockDoc ?? migrateConfigV1ToV2(site?.config ?? INDUSTRY_PRESETS.spa, site?.industry ?? "spa");
  const html = await renderHtmlViaHarness(user.id, doc, { disablePixels: true });
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
