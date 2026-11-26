import dns from "node:dns/promises";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getProjectById, updateProjectCustomDomain } from "@/lib/store";

export const dynamic = "force-dynamic";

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
    const expectedTxt = proj.domainVerifyCode || "";
    const expectedCname = (process.env.CUSTOM_DOMAIN_CNAME_TARGET?.trim() || "cname.prompttosite.vn").toLowerCase();

    let txtOk = false;
    let cnameOk = false;

    try {
      const txtRecords = await dns.resolveTxt(`_p2s-verify.${domain}`);
      const flat = txtRecords.flat().map((s) => s.trim());
      txtOk = Boolean(expectedTxt && flat.includes(expectedTxt));
    } catch {
      // Thử đọc TXT trực tiếp ở root domain
      try {
        const rootTxt = await dns.resolveTxt(domain);
        const flat = rootTxt.flat().map((s) => s.trim());
        txtOk = Boolean(expectedTxt && flat.includes(expectedTxt));
      } catch {
        txtOk = false;
      }
    }

    try {
      const cnames = await dns.resolveCname(domain);
      cnameOk = cnames.some((c) => c.toLowerCase().replace(/\.$/, "") === expectedCname);
    } catch {
      cnameOk = false;
    }

    // Cho phép mô phỏng xác minh ở môi trường dev cục bộ khi bật ALLOW_LOCAL_DNS_BYPASS=true
    const devBypass = process.env.NODE_ENV !== "production" && process.env.ALLOW_LOCAL_DNS_BYPASS === "true";

    if (!txtOk && !devBypass) {
      return NextResponse.json(
        {
          success: false,
          txtVerified: false,
          cnameVerified: cnameOk,
          error: `Chưa tìm thấy bản ghi TXT "${expectedTxt}" tại _p2s-verify.${domain} (hoặc ${domain}). DNS có thể mất 1–5 phút để cập nhật.`,
        },
        { status: 422 }
      );
    }

    await updateProjectCustomDomain(proj.id, domain, "verified", user.id);
    return NextResponse.json({
      success: true,
      txtVerified: true,
      cnameVerified: cnameOk,
      domainStatus: "verified",
      message: cnameOk
        ? "Đã xác minh DNS TXT & CNAME thành công! Caddy sẽ tự cấp SSL khi truy cập."
        : "Đã xác minh bản ghi TXT thành công! Hãy đảm bảo CNAME trỏ về máy chủ để nhận HTTPS.",
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Lỗi kiểm tra DNS" }, { status: 500 });
  }
}
