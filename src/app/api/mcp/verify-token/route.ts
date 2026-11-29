import { NextRequest, NextResponse } from "next/server";
import { verifyInboundHarnessRequest } from "@/lib/harness-client";
import { listProjects, verifyApiToken } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  if (!verifyInboundHarnessRequest(req.headers, req.method, req.nextUrl.pathname, rawBody)) {
    return NextResponse.json({ valid: false }, { status: 401 });
  }
  let body: Record<string, any> = {};
  try {
    body = JSON.parse(rawBody || "{}");
  } catch {
    body = {};
  }
  const rawToken = String(body.token || "").trim();
  const verified = await verifyApiToken(rawToken);
  if (!verified) {
    return NextResponse.json({ valid: false }, { status: 401 });
  }
  const projects = await listProjects(verified.userId);
  return NextResponse.json({
    valid: true,
    userId: verified.userId,
    projectId: projects[0]?.id || "proj_default",
  });
}
