import { buildPrivacyPolicyHtml } from "@/lib/privacy-html";
import { getPublished } from "@/lib/store";

/**
 * Trang Chính sách bảo mật dữ liệu cá nhân tự động sinh theo thông tin thương hiệu (Mục C4 - Luật BVDLCN 91/2025).
 */
export async function GET(req: Request, { params }: { params: { slug: string } }) {
  const site = await getPublished(params.slug);
  const host = (req.headers.get("x-vercel-forwarded-host") || req.headers.get("x-forwarded-host") || req.headers.get("host") || "").toLowerCase();
  const isCustomHost = Boolean(site && host && !host.includes("localhost") && !host.includes("127.0.0.1") && !host.endsWith(".vercel.app"));
  const html = buildPrivacyPolicyHtml(site?.brandName || "Đơn vị cung cấp dịch vụ", isCustomHost ? "/" : `/s/${params.slug}`);

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
