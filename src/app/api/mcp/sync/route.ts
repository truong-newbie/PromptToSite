import { NextRequest, NextResponse } from "next/server";
import { INDUSTRY_PRESETS, extractV1FromV2, isBlockDocumentV2, normalizeBlockDocument } from "@/lib/blocks/template-engine";
import { verifyInboundHarnessRequest } from "@/lib/harness-client";
import { getProjectById, savePublished, setSite } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  if (!verifyInboundHarnessRequest(req.headers, req.method, req.nextUrl.pathname, rawBody)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: Record<string, any> = {};
  try {
    body = JSON.parse(rawBody || "{}");
  } catch {
    body = {};
  }
  const userId = String(body.userId || "").trim();
  const projectId = String(body.projectId || "").trim();
  if (!userId || !projectId) {
    return NextResponse.json({ error: "Missing userId or projectId" }, { status: 400 });
  }

  const proj = await getProjectById(projectId, userId);
  const industry = proj?.industry || "spa";
  const base = INDUSTRY_PRESETS[industry] || INDUSTRY_PRESETS.spa;

  if (isBlockDocumentV2(body.blockDoc)) {
    const doc = normalizeBlockDocument(body.blockDoc, base, industry);
    const v1 = extractV1FromV2(doc, base);
    await setSite(v1, industry, "mcp", {
      projectId,
      userId,
      blockDoc: doc,
      promptHistory: "Go Harness MCP cập nhật",
    });
  }

  if (typeof body.slug === "string" && typeof body.html === "string") {
    await savePublished({
      slug: body.slug,
      projectId,
      userId,
      html: body.html,
      brandName: proj?.name || base.brandName,
      createdAt: new Date().toISOString(),
    });
  }

  return NextResponse.json({ success: true });
}
