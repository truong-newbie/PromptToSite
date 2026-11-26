import { NextResponse } from "next/server";
import { listProjects } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Webhook `ask` của Caddy On-Demand TLS (đặc tả mục 3.4):
 * Chỉ trả HTTP 200 nếu tên miền đã đăng ký và đạt trạng thái verified/active.
 * Trả HTTP 403 cho mọi tên miền lạ hoặc đang pending để chống tấn công cạn rate-limit Let's Encrypt.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const domain = (searchParams.get("domain") || "").trim().toLowerCase().replace(/:\d+$/, "");
  if (!domain) {
    return NextResponse.json({ allowed: false, reason: "Missing domain" }, { status: 403 });
  }

  const projects = await listProjects();
  const matched = projects.find(
    (p) =>
      p.customDomain?.toLowerCase() === domain &&
      (p.domainStatus === "verified" || p.domainStatus === "active")
  );

  if (!matched) {
    return NextResponse.json({ allowed: false, domain }, { status: 403 });
  }

  return NextResponse.json({ allowed: true, domain, projectId: matched.id }, { status: 200 });
}
