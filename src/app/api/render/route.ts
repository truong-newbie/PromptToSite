import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isBlockDocumentV2 } from "@/lib/blocks/template-engine";
import { HarnessCallError, HarnessUnavailableError, renderHtmlViaHarness } from "@/lib/harness-client";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    if (!isBlockDocumentV2(body?.blockDoc)) {
      return NextResponse.json({ error: "Thiếu blockDoc hợp lệ." }, { status: 400 });
    }
    const html = await renderHtmlViaHarness(user.id, body.blockDoc, body.options || {});
    return NextResponse.json({ success: true, html });
  } catch (err: any) {
    if (err instanceof HarnessUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    if (err instanceof HarnessCallError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: err?.message || "Lỗi render trang." }, { status: 500 });
  }
}
