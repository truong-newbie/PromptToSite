import { NextResponse } from "next/server";
import { getSite, setSite } from "@/lib/store";
import {
  INDUSTRY_PRESETS,
  extractV1FromV2,
  isBlockDocumentV2,
  migrateConfigV1ToV2,
  normalizeBlockDocument,
  normalizeConfig,
} from "@/lib/blocks/template-engine";
import { IndustryType } from "@/lib/types";
import { getCurrentUser } from "@/lib/auth";
import { syncWorkspaceToHarness } from "@/lib/harness-client";

export const dynamic = "force-dynamic";

// Trạng thái trang đang soạn. Studio và các AI Agent (qua MCP) cùng đọc/ghi để luôn đồng bộ.
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId") || undefined;
  const site = await getSite(projectId, user.id);
  if (projectId && !site) {
    return NextResponse.json({ error: "Không tìm thấy dự án." }, { status: 404 });
  }
  return NextResponse.json({ success: true, site });
}

export async function PUT(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    const body = await req.json();
    const industry: IndustryType = body.industry in INDUSTRY_PRESETS ? body.industry : "general";
    const base = INDUSTRY_PRESETS[industry];
    const blockDoc = isBlockDocumentV2(body.blockDoc)
      ? normalizeBlockDocument(body.blockDoc, base, industry)
      : migrateConfigV1ToV2(normalizeConfig(body.config, base), industry);
    const config = extractV1FromV2(blockDoc, base);
    const projectId = typeof body.projectId === "string" ? body.projectId : undefined;
    const site = await setSite(config, industry, "studio", {
      projectId,
      userId: user.id,
      blockDoc,
    });
    if (site.projectId) {
      void syncWorkspaceToHarness(user.id, site.projectId, blockDoc);
    }
    return NextResponse.json({ success: true, version: site.version, projectId: site.projectId });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Không lưu được trang" }, { status: 400 });
  }
}
