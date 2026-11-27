export const SITE_ORIGIN = (
  process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://prompt-to-site-ruby.vercel.app"
).replace(/\/+$/, "");

export function getShowcaseMarkdown(origin = SITE_ORIGIN): string {
  return `# PromptToSite — Tạo và xuất bản Landing Page AI chuẩn chuyển đổi trong 30 giây

Source: ${origin}/
Last-Updated: 2026-11-27

> Nền tảng SaaS giúp chủ shop, SME và Agency tại Việt Nam tạo Landing Page bán hàng 9 khối chuẩn AIDA từ câu lệnh tự nhiên, chỉnh sửa trực quan Click-to-Edit, thu thập Leads CRM tự động và gắn tên miền riêng có SSL.

## Tại sao chọn PromptToSite?

- **Tạo trang nhanh trong 30 giây:** Chuyển mô tả sản phẩm thành bố cục 9 khối chuẩn chuyển đổi với 2–3 biến thể mỗi khối và 5 bộ mẫu ngành (Thẩm mỹ & Spa, Cà phê & F&B, Khóa học & Đào tạo, Thời trang & Mỹ phẩm, Doanh nghiệp & Dịch vụ).
- **Hybrid Editor & AI Patch từng khối:** Bật/tắt, kéo thả sắp xếp 9 khối, bấm sửa trực tiếp từng dòng chữ và hình ảnh, hoặc yêu cầu AI viết lại riêng một khối mà không làm vỡ giao diện mobile.
- **CRM & Thông báo đơn hàng tức thì:** Tự động lưu khách hàng tiềm năng, hỗ trợ xuất Excel CSV chuẩn UTF-8 tiếng Việt, báo tin nhắn qua Telegram Bot, Email Resend và Webhook CRM ký số HMAC.
- **Xuất bản linh hoạt, không khóa nền tảng:** Xuất bản nhanh lên liên kết công khai hoặc Cloudflare R2, gắn tên miền riêng với chứng chỉ SSL tự động qua Caddy, hoặc tải toàn bộ mã nguồn HTML/Tailwind sạch dưới dạng tệp ZIP.
- **Kết nối AI Agent chuẩn MCP:** Hỗ trợ API token \`p2s_...\` và cổng MCP JSON-RPC 2.0 (cùng Go Native Harness đa-tenant) để Claude Desktop, ChatGPT hoặc Cursor chỉnh sửa và xuất bản trang trực tiếp.

## Bảng giá tóm tắt

- **Free Trial (0đ):** 1 Landing Page, 20 lượt AI/tháng (hoặc dùng API key riêng miễn phí), 50 Leads/tháng.
- **Starter (199.000đ/tháng):** 3 Landing Pages, 1 Tên miền riêng + SSL, 100 lượt AI/tháng, 200 Leads/tháng + báo Telegram/Email.
- **Pro Marketer (499.000đ/tháng):** 10 Landing Pages, không giới hạn Tên miền riêng & Leads, 300 lượt AI/tháng, ẩn logo nền tảng.
- **Agency / Business (1.299.000đ/tháng):** Không giới hạn Landing Pages, Domains, lượt AI & Leads, đầy đủ Webhook CRM & MCP Go Harness.

## Liên kết nhanh

- [Bảng giá chi tiết](${origin}/pricing.md)
- [Mở Web Studio](${origin}/studio)
- [Đăng nhập tài khoản](${origin}/login)
`;
}

export function getPricingMarkdown(origin = SITE_ORIGIN): string {
  return `# Bảng giá dịch vụ PromptToSite

Source: ${origin}/pricing
Last-Updated: 2026-11-27

> Thanh toán theo tháng linh hoạt qua PayOS VietQR, tự động nâng cấp gói và kích hoạt tên miền riêng ngay sau khi xác nhận giao dịch.

## Các gói dịch vụ

| Gói | Giá / tháng | Landing Pages | Tên miền riêng + SSL | Lượt AI / tháng | Leads / tháng | Đặc quyền thêm |
|---|---:|---:|---:|---:|---:|---|
| **Free Trial** | 0đ | 1 | 0 | 20 (BYOK không giới hạn) | 50 | Kèm huy hiệu PromptToSite |
| **Starter** | 199.000đ | 3 | 1 | 100 | 200 | Báo Telegram & Email |
| **Pro Marketer** | 499.000đ | 10 | Không giới hạn | 300 | Không giới hạn | Export .zip, Ẩn logo nền tảng |
| **Agency / Business** | 1.299.000đ | Không giới hạn | Không giới hạn | Không giới hạn | Không giới hạn | Webhook CRM HMAC & MCP Go Harness |

## Chính sách hỗ trợ

- Người dùng có thể nhập khóa Gemini hoặc OpenAI riêng (BYOK) trong mục Cài đặt mà không tiêu tốn lượt AI của gói.
- Chuyển gói và gia hạn tự động qua cổng thanh toán PayOS VietQR với xác thực chữ ký HMAC.
`;
}

export function getLlmsTxt(origin = SITE_ORIGIN): string {
  return `# PromptToSite

> Nền tảng AI tạo và xuất bản Landing Page bán hàng 9 khối chuẩn chuyển đổi kèm CRM thu thập khách hàng, Webhook, MCP Server và Custom Domain SSL.

PromptToSite giúp người bán hàng và doanh nghiệp dựng trang bán hàng hoàn chỉnh từ mô tả ngôn ngữ tự nhiên, tùy biến từng khối với Hybrid Editor và theo dõi hiệu quả chuyển đổi theo thời gian thực.

## Tài liệu sản phẩm

- [Giới thiệu sản phẩm PromptToSite](${origin}/index.md): Tổng quan tính năng Block Engine 9 khối, Hybrid Editor, CRM và MCP Server.
- [Bảng giá & Gói dịch vụ](${origin}/pricing.md): So sánh chi tiết 4 gói Free Trial, Starter, Pro Marketer và Agency qua PayOS VietQR.

## Tùy chọn bổ sung

- [Bản đầy đủ nội dung (llms-full.txt)](${origin}/llms-full.txt): Toàn bộ nội dung giới thiệu sản phẩm và bảng giá gộp trong một tệp Markdown.
`;
}

export function getLlmsFullTxt(origin = SITE_ORIGIN): string {
  return `${getShowcaseMarkdown(origin)}\n\n---\n\n${getPricingMarkdown(origin)}`;
}

export function markdownResponse(content: string, contentType = "text/markdown; charset=utf-8"): Response {
  return new Response(content, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "X-Robots-Tag": "noindex",
      "Vary": "Accept",
      "Cache-Control": "public, max-age=300",
    },
  });
}
