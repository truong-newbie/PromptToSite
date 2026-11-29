import dns from "node:dns/promises";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getProjectById, updateProjectCustomDomain } from "@/lib/store";
import {
  analyzeDomainDnsInstruction,
  isVercelDomainsConfigured,
  verifyVercelDomain,
} from "@/lib/vercel-domains";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

    const body = await req.json();
    const projectId = String(body.projectId || "").trim();
    if (!projectId) {
      return NextResponse.json({ error: "Thiếu mã dự án." }, { status: 400 });
    }

    const proj = await getProjectById(projectId, user.id);
    if (!proj || !proj.customDomain) {
      return NextResponse.json({ error: "Dự án chưa gắn tên miền riêng." }, { status: 404 });
    }

    const domain = proj.customDomain.toLowerCase();
    const cnameTarget = process.env.CUSTOM_DOMAIN_CNAME_TARGET?.trim() || "cname.vercel-dns.com";
    const dnsRecord = analyzeDomainDnsInstruction(domain, cnameTarget);

    // 1. Chế độ Vercel Domains API (production / khi đã cấu hình VERCEL_API_TOKEN)
    if (isVercelDomainsConfigured()) {
      const status = await verifyVercelDomain(domain);
      if (!status.ok) {
        return NextResponse.json(
          { success: false, error: status.error || "Không kiểm tra được tên miền trên Vercel." },
          { status: 502 }
        );
      }

      if (status.verified && !status.misconfigured) {
        await updateProjectCustomDomain(proj.id, domain, "active", user.id);
        return NextResponse.json({
          success: true,
          domainStatus: "active",
          dnsRecord,
          message: `Đã kích hoạt tên miền ${domain} với HTTPS tự động trên Vercel!`,
        });
      }

      if (status.verified && status.misconfigured) {
        await updateProjectCustomDomain(proj.id, domain, "verified", user.id);
      }

      const missingMsg = !status.verified && status.verification?.length
        ? `Vercel yêu cầu thêm bản ghi ${status.verification[0].type} tại ${status.verification[0].domain} với giá trị ${status.verification[0].value}.`
        : `DNS chưa trỏ đúng bản ghi ${dnsRecord.recordType} (${dnsRecord.hostLabel} → ${dnsRecord.targetValue}). Nếu vừa cập nhật DNS, hãy đợi 1–5 phút rồi bấm kiểm tra lại.`;

      return NextResponse.json(
        {
          success: false,
          verified: status.verified,
          misconfigured: status.misconfigured,
          verification: status.verification,
          dnsRecord,
          domainStatus: status.verified ? "verified" : "pending",
          error: missingMsg,
        },
        { status: 422 }
      );
    }

    // 2. Fallback kiểm tra DNS trực tiếp ở môi trường local (chưa có VERCEL_API_TOKEN)
    if (process.env.VERCEL === "1") {
      return NextResponse.json(
        {
          success: false,
          dnsRecord,
          error:
            "Hệ thống Production trên Vercel đang thiếu VERCEL_API_TOKEN hoặc VERCEL_PROJECT_ID (hoặc chưa Redeploy), nên không thể đăng ký tên miền lên Vercel.",
        },
        { status: 500 }
      );
    }

    let dnsOk = false;
    if (dnsRecord.isApex) {
      try {
        const ips = await dns.resolve4(domain);
        dnsOk = ips.includes("76.76.21.21");
      } catch {
        dnsOk = false;
      }
    } else {
      try {
        const cnames = await dns.resolveCname(domain);
        const expected = dnsRecord.targetValue.toLowerCase();
        dnsOk = cnames.some((c) => c.toLowerCase().replace(/\.$/, "") === expected);
      } catch {
        dnsOk = false;
      }
    }

    const devBypass = process.env.NODE_ENV !== "production" && process.env.ALLOW_LOCAL_DNS_BYPASS === "true";

    if (!dnsOk && !devBypass) {
      return NextResponse.json(
        {
          success: false,
          dnsRecord,
          error: `Chưa tìm thấy bản ghi ${dnsRecord.recordType} (${dnsRecord.hostLabel} → ${dnsRecord.targetValue}). DNS có thể mất 1–5 phút để cập nhật.`,
        },
        { status: 422 }
      );
    }

    await updateProjectCustomDomain(proj.id, domain, "active", user.id);
    return NextResponse.json({
      success: true,
      domainStatus: "active",
      dnsRecord,
      message: "Đã xác minh DNS thành công! Tên miền đã sẵn sàng phục vụ.",
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Lỗi kiểm tra DNS" }, { status: 500 });
  }
}
