import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { listProjects, verifyApiToken } from "@/lib/store";

export const dynamic = "force-dynamic";

function isAuthorizedInternal(req: NextRequest): boolean {
  const expected = process.env.HARNESS_HMAC_SECRET?.trim();
  if (!expected) return process.env.NODE_ENV !== "production";
  const got = req.headers.get("x-p2s-internal-key") || "";
  if (got.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedInternal(req)) {
    return NextResponse.json({ valid: false }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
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
