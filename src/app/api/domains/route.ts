import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { assertCanAttachDomain } from "@/lib/quota";
import { getProjectById, getSite, isCustomDomainTaken, updateProjectCustomDomain } from "@/lib/store";
import {
  addDomainToVercel,
  analyzeDomainDnsInstruction,
  getVercelDomainStatus,
  isReservedPlatformDomain,
  isVercelDomainsConfigured,
  removeDomainFromVercel,
} from "@/lib/vercel-domains";

export const dynamic = "force-dynamic";

const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId") || undefined;
  const site = await getSite(projectId, user.id);
  if (!site) return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });

  const customDomain = site.customDomain || "";
  const cnameTarget = process.env.CUSTOM_DOMAIN_CNAME_TARGET?.trim() || "cname.vercel-dns.com";
  const dnsRecord = customDomain ? analyzeDomainDnsInstruction(customDomain, cnameTarget) : null;
  let verification = undefined;
  if (customDomain && isVercelDomainsConfigured() && site.domainStatus !== "active") {
    const st = await getVercelDomainStatus(customDomain);
    if (st.ok && st.verification?.length) verification = st.verification;
  }

  return NextResponse.json({
    success: true,
    projectId: site.projectId,
    customDomain,
    domainVerifyCode: site.domainVerifyCode || "",
    domainStatus: site.domainStatus || "pending",
    cnameTarget,
    dnsRecord,
    verification,
    vercelManaged: isVercelDomainsConfigured(),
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
    if (!rawDomain || !DOMAIN_RE.test(rawDomain) || isReservedPlatformDomain(rawDomain)) {
      return NextResponse.json({ error: "Tên miền không hợp lệ hoặc thuộc tên miền hệ thống (ví dụ: khuyenmai.cuahang.vn)." }, { status: 400 });
    }
    if (await isCustomDomainTaken(rawDomain, proj.projectId)) {
      return NextResponse.json({ error: "Tên miền này đã được gắn cho một dự án khác." }, { status: 409 });
    }

    const prevDomain = proj.customDomain?.trim().toLowerCase();
    if (prevDomain && prevDomain !== rawDomain) {
      await removeDomainFromVercel(prevDomain);
    }

    const vercelRes = await addDomainToVercel(rawDomain);
    if (!vercelRes.ok) {
      return NextResponse.json(
        { error: vercelRes.error || "Không thể đăng ký tên miền lên Vercel." },
        { status: vercelRes.status && vercelRes.status >= 400 ? vercelRes.status : 502 }
      );
    }

    const updated = await updateProjectCustomDomain(proj.projectId, rawDomain, "pending", user.id);
    if (!updated) {
      return NextResponse.json({ error: "Không lưu được tên miền." }, { status: 500 });
    }

    const cnameTarget = process.env.CUSTOM_DOMAIN_CNAME_TARGET?.trim() || "cname.vercel-dns.com";
    const dnsRecord = analyzeDomainDnsInstruction(rawDomain, cnameTarget);

    return NextResponse.json({
      success: true,
      projectId: updated.id,
      customDomain: updated.customDomain,
      domainVerifyCode: updated.domainVerifyCode,
      domainStatus: updated.domainStatus,
      cnameTarget,
      dnsRecord,
      verification: vercelRes.verification,
      vercelManaged: isVercelDomainsConfigured(),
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

  const existing = await getProjectById(projectId, user.id);
  if (existing?.customDomain) {
    await removeDomainFromVercel(existing.customDomain);
  }

  const updated = await updateProjectCustomDomain(projectId, "", "pending", user.id);
  if (!updated) return NextResponse.json({ error: "Không tìm thấy dự án" }, { status: 404 });
  return NextResponse.json({ success: true });
}
