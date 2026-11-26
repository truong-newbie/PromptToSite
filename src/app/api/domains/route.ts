import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { assertCanAttachDomain } from "@/lib/quota";
import { getProjectById, getSite, updateProjectCustomDomain } from "@/lib/store";

export const dynamic = "force-dynamic";

const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId") || undefined;
  const site = await getSite(projectId, user.id);
  if (!site) return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });

  return NextResponse.json({
    success: true,
    projectId: site.projectId,
    customDomain: site.customDomain || "",
    domainVerifyCode: site.domainVerifyCode || "",
    domainStatus: site.domainStatus || "pending",
    cnameTarget: process.env.CUSTOM_DOMAIN_CNAME_TARGET?.trim() || "cname.prompttosite.vn",
  });
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

    const body = await req.json();
    const projectId = String(body.projectId || "").trim();
    const rawDomain = String(body.domain || "")
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");

    const proj = projectId ? await getProjectById(projectId, user.id) : await getSite(undefined, user.id);
    if (!proj || !proj.projectId) {
      return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
    }
    const check = await assertCanAttachDomain(user.id, proj.projectId);
    if (!check.allowed) {
      return NextResponse.json(
        { error: check.error, upgradeRequired: true, limitType: check.limitType },
        { status: check.status }
      );
    }
    if (!rawDomain || !DOMAIN_RE.test(rawDomain)) {
      return NextResponse.json({ error: "Tên miền không hợp lệ (ví dụ: khuyenmai.cuahang.vn)." }, { status: 400 });
    }

    const updated = await updateProjectCustomDomain(proj.projectId, rawDomain, "pending", user.id);
    if (!updated) {
      return NextResponse.json({ error: "Không lưu được tên miền." }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      projectId: updated.id,
      customDomain: updated.customDomain,
      domainVerifyCode: updated.domainVerifyCode,
      domainStatus: updated.domainStatus,
      cnameTarget: process.env.CUSTOM_DOMAIN_CNAME_TARGET?.trim() || "cname.prompttosite.vn",
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Lỗi đăng ký tên miền" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId") || "";
  if (!projectId) return NextResponse.json({ error: "Thiếu projectId" }, { status: 400 });

  const updated = await updateProjectCustomDomain(projectId, "", "pending", user.id);
  if (!updated) return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
  return NextResponse.json({ success: true });
}
