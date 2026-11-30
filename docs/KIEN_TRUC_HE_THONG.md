# Giải mã Kiến trúc & Kỹ thuật bên trong PromptToSite

Tài liệu này giải thích sâu cách **PromptToSite** được thiết kế và vận hành ở tầng kỹ thuật — giúp kỹ sư, cộng tác viên hoặc ban giám khảo hiểu rõ lý do đằng sau từng quyết định kiến trúc, mô hình bảo mật và luồng dữ liệu trong mã nguồn.

---

## Mục lục

1. [Triết lý tách lớp: Next.js Thin Client ↔ Private Go Harness](#1-triết-lý-tách-lớp-nextjs-thin-client--private-go-harness)
2. [Hệ thống BlockDocumentV2, AI Generation & CRO Engine](#2-hệ-thống-blockdocumentv2-ai-generation--cro-engine)
3. [Kiến trúc Bảo mật Đa lớp](#3-kiến-trúc-bảo-mật-đa-lớp)
4. [Định tuyến Multi-Tenant cho Tên miền riêng (Custom Domain)](#4-định-tuyến-multi-tenant-cho-tên-miền-riêng-custom-domain)
5. [Luồng Thanh toán PayOS VietQR & Quản lý Hạn mức](#5-luồng-thanh-toán-payos-vietqr--quản-lý-hạn-mức)
6. [Chuỗi Thu Lead, Chống Spam & Phân phối Đa kênh](#6-chuỗi-thu-lead-chống-spam--phân-phối-đa-kênh)
7. [MCP Server & Bề mặt Thân thiện AI (AX/GEO)](#7-mcp-server--bề-mặt-thân-thiện-ai-axgeo)

---

## 1. Triết lý tách lớp: Next.js Thin Client ↔ Private Go Harness

Thay vì nhồi toàn bộ prompt AI, bộ dựng HTML template và logic làm sạch bảo mật vào repo Next.js công khai trên frontend, hệ thống tách làm **2 thành phần độc lập**:

1. **Public Web App & SaaS Control Plane (Repo này — Next.js 14 App Router):**
   - Đảm nhiệm giao diện Web Studio, xác thực người dùng, quản lý gói cước & hạn mức (`Quota`), thanh toán PayOS, CRM thu Lead, phân giải Custom Domain và cổng API/MCP.
2. **Private Go Harness Core Engine (`HARNESS_URL`):**
   - Dịch vụ backend riêng bằng Go thực hiện các tác vụ lõi: gọi LLM (AI hệ thống hoặc BYOK), dựng cấu trúc 11 khối (`BlockDocumentV2`), render HTML/CSS độc lập và sanitize XSS.

### Cơ chế xác thực liên dịch vụ HMAC-SHA256
Mọi giao tiếp giữa Next.js ([`src/lib/harness-client.ts`](../src/lib/harness-client.ts)) và Go Harness được ký bằng khóa chia sẻ `HARNESS_HMAC_SECRET` (tối thiểu 32 ký tự):

```text
Chuỗi ký = "{timestamp}\n{HTTP_METHOD}\n{pathname}\n{userId}\n{rawBody}"
Chữ ký   = HMAC-SHA256(HARNESS_HMAC_SECRET, Chuỗi ký) -> hex
```

Request gửi đi mang 3 header:
- `X-P2S-Timestamp`: Unix timestamp (giây) — chiều ngược lại kiểm tra chênh lệch **±60 giây** (`verifyInboundHarnessRequest`) để chống tấn công phát lại (replay attack).
- `X-P2S-User-Id`: Định danh người dùng thực hiện yêu cầu.
- `X-P2S-Service-Signature`: Chữ ký hex, so sánh bằng `crypto.timingSafeEqual` để chống timing attack.

**Các endpoint giao tiếp chính & Timeout:**
- `POST /internal/generate` (45s): Tạo trang hoàn chỉnh, tạo A/B variant hoặc Marketing Kit.
- `POST /internal/generate-stage` (45s): Tạo từng chặng (`blueprint` → `body` → `conversion`).
- `POST /internal/patch-block` (45s): Chỉnh sửa riêng 1 khối bằng AI hoặc quick action.
- `POST /internal/render` (10s): Render `BlockDocumentV2` thành HTML (`editMode`, `readOnly`, `hidePlatformBadge`, `disablePixels`...).
- `PUT /internal/workspaces/{userId}/{projectId}` & `POST .../build` (10s): Đồng bộ workspace và build bản xuất bản.

---

## 2. Hệ thống BlockDocumentV2, AI Generation & CRO Engine

### Cấu trúc dữ liệu `BlockDocumentV2`
Toàn bộ Landing Page được mô tả bằng một cây JSON có lược đồ chặt chẽ (`schemaVersion: 2`) định nghĩa tại [`src/lib/blocks/v2/types.ts`](../src/lib/blocks/v2/types.ts):
- **`theme`:** `brandName`, `primaryColorHex`, `accentColorHex`, `fontFamily` (`plus-jakarta`, `be-vietnam`, `inter`, `playfair`), `hidePlatformBadge`.
- **`blocks`:** Danh sách theo thứ tự gồm tối đa **11 loại khối** (`navbar`, `hero`, `socialProof`, `features`, `gallery`, `video`, `pricing`, `testimonials`, `faq`, `cta`, `footer`), mỗi khối giữ `id`, `type`, `variant`, `visible` và `props`.
- **`marketing`:** Cấu hình Pixel (Meta, TikTok, GA4), Meta CAPI, nút nổi Zalo/Messenger, thanh đếm ngược, Popup ưu đãi, Social Proof Toast, A/B Test bản B, thẻ OpenGraph và `customSlug`.

### Luồng gọi AI & Bảo vệ Credit ([`src/app/api/generate/route.ts`](../src/app/api/generate/route.ts))
```mermaid
flowchart TD
    Req["POST /api/generate"] --> Auth["Kiểm tra Session + Rate Limit (10 req/60s)"]
    Auth --> ImgCheck{"Có đính kèm ảnh?"}
    ImgCheck -->|"JPG/PNG/WebP ≤ 3MB"| ModeCheck
    ImgCheck -->|Sai định dạng / quá 3MB| Err400["Trả 400"]
    ModeCheck{"BYOK hay AI Hệ thống?"}
    ModeCheck -->|"BYOK (Gemini / OpenAI + key)"| Harness["Gọi Go Harness (không trừ lượt gói)"]
    ModeCheck -->|"AI Hệ thống"| Reserve["reserveAiUsage(userId)"]
    Reserve -->|"Còn credit"| Harness
    Reserve -->|"Hết credit"| MockFallback["Tự chuyển sang Smart Engine ('mock') miễn phí"]
    Harness -->|"Thành công"| OK["Trả blockDoc + HTML mới"]
    Harness -->|"Lỗi upstream"| Refund["refundAiUsage(userId) hoàn lại lượt"]
```

- Khi hết lượt AI tháng của gói hiện tại, hệ thống **không chặn cứng trải nghiệm** mà thông báo rõ lý do (`quotaFallbackReason`), bật cờ `upgradeRequired` và chuyển sang Smart Template Engine (`mock`) để người dùng vẫn dựng được trang.
- Nếu AI gặp lỗi sau khi đã tạm trừ lượt (`reserveAiUsage`), khối `catch` gọi `refundAiUsage` để hoàn lại credit chính xác.

### Chấm điểm chuyển đổi `CRO Audit` ([`src/lib/cro-audit.ts`](../src/lib/cro-audit.ts))
Hàm `runCroAudit(doc, publishedSlug)` chấm **thang 100 điểm** qua 8 tiêu chí định lượng:
1. Tiêu đề Hero dài `15–110` ký tự (`15đ`)
2. Có ảnh Hero hoặc bật khối Gallery (`15đ`)
3. Có thông điệp ưu đãi trên Navbar hoặc thanh Đếm ngược (`10đ`)
4. Hiển thị đồng thời khối Bảng giá và Đánh giá khách hàng (`15đ`)
5. Có cả Hotline lẫn Zalo hoặc link Messenger (`15đ`)
6. Đặt `customSlug` dễ nhớ thay vì mã hex ngẫu nhiên (`10đ`)
7. Có tiêu đề hoặc mô tả OpenGraph (`10đ`)
8. Đã gắn ít nhất 1 mã đo lường Meta / TikTok / GA4 (`10đ`)

---

## 3. Kiến trúc Bảo mật Đa lớp

| Lớp bảo vệ | File triển khai | Cơ chế kỹ thuật |
| :--- | :--- | :--- |
| **Session Cookie ở Edge** | [`src/middleware.ts`](../src/middleware.ts) | Cookie `p2s_session` gồm payload base64url + chữ ký **HMAC-SHA256** bằng `AUTH_SECRET`, xác thực qua `crypto.subtle.verify` trên Edge Runtime (không cần truy vấn DB mỗi lần tải trang) và kiểm tra thời hạn `exp`. Production bắt buộc `AUTH_SECRET` ≥ 32 ký tự. |
| **Mã hóa bí mật lưu DB** | [`src/lib/crypto.ts`](../src/lib/crypto.ts) | `encryptSecret` / `decryptSecret` dùng **AES-256-GCM** với IV ngẫu nhiên 12 byte và AuthTag 16 byte từ `ENCRYPTION_KEY` (32 byte base64) để bảo vệ Telegram Bot Token, Webhook Secret, Meta CAPI Token lưu trong bảng `Integration`. API trả UI chỉ hiển thị chuỗi che (`maskSecret`). |
| **BYOK Stateless** | [`src/components/studio/SettingsPanel.tsx`](../src/components/studio/SettingsPanel.tsx) | API key Gemini / OpenAI do người dùng nhập chỉ giữ trong trạng thái phiên làm việc hiện tại để chuyển tiếp khi gọi tạo trang, không lưu vĩnh viễn vào DB. |
| **Rate Limiting** | [`src/lib/ratelimit.ts`](../src/lib/ratelimit.ts) | Cửa sổ trượt cố định theo bucket thời gian: ưu tiên **Upstash Redis REST** (`/pipeline` với `INCR` + `EXPIRE`), tự fallback sang bộ nhớ RAM nếu chưa cấu hình Upstash hoặc timeout `2.5s`. Lấy IP tin cậy theo thứ tự `x-vercel-forwarded-for` → `cf-connecting-ip` → `x-real-ip` → hop cuối `x-forwarded-for`. |
| **Kiểm duyệt nội dung** | [`src/lib/moderation.ts`](../src/lib/moderation.ts) | `moderateLandingPage` quét toàn bộ văn bản trong cấu hình trước khi xuất bản (cả qua Studio lẫn MCP) để chặn từ khóa phishing (mật khẩu ngân hàng, mã OTP, CVV/CCCD 2 mặt, cờ bạc, tín dụng đen) và hành vi mạo danh thương hiệu ngân hàng/ví điện tử đi kèm từ khóa xác thực tài khoản; ghi vết vào `ModerationFlag` cho `/admin` xử lý. |

---

## 4. Định tuyến Multi-Tenant cho Tên miền riêng (Custom Domain)

Luồng phục vụ tên miền riêng của khách hàng chạy hoàn toàn không cần sửa file cấu hình máy chủ thủ công nhờ kết hợp [`src/middleware.ts`](../src/middleware.ts) và [`src/lib/vercel-domains.ts`](../src/lib/vercel-domains.ts):

1. **Gắn tên miền:**
   - `assertCanAttachDomain` kiểm tra gói cước (`free`: 0, `starter`: 1, `pro`/`agency`: không giới hạn thực tế).
   - `isReservedPlatformDomain` chặn việc gắn trùng `localhost`, `*.vercel.app` hoặc chính `APP_DOMAIN` của nền tảng.
   - `analyzeDomainDnsInstruction` tự phân biệt tên miền gốc (apex, có hỗ trợ các TLD 2 cấp như `.com.vn`, `.net.vn`, `.edu.vn`...) để hướng dẫn trỏ `A -> 76.76.21.21`, còn subdomain thì trỏ `CNAME -> cname.vercel-dns.com`.
   - Khi có `VERCEL_API_TOKEN` & `VERCEL_PROJECT_ID`, hệ thống tự đăng ký domain và kiểm tra trạng thái xác thực + chứng chỉ HTTPS trên Vercel.
2. **Phục vụ truy cập trực tiếp (Host Rewrite):**
   - Trong `middleware.ts`, mọi request có header `x-vercel-forwarded-host` / `x-forwarded-host` / `host` không thuộc nền tảng (`!isPlatformHost(...)`) và không phải `/api/*`, `/_next*`, `/s/*`, `/pay/*` sẽ được **internal rewrite** sang `/api/domains/serve?domain=<host>` (và thêm `page=privacy` nếu path là `/chinh-sach`).
   - Người dùng cuối chỉ nhìn thấy tên miền thương hiệu của chủ trang (`https://khuyenmai.shop.vn`), không thấy `/s/[slug]`.

---

## 5. Luồng Thanh toán PayOS VietQR & Quản lý Hạn mức

### PayOS VietQR & Webhook ([`src/lib/payos.ts`](../src/lib/payos.ts))
- `sortObjToQueryString` chuẩn hóa dữ liệu theo thứ tự khóa tăng dần, ký bằng `HMAC-SHA256` với `PAYOS_CHECKSUM_KEY`.
- Khi chưa cấu hình `PAYOS_*` ở môi trường phát triển, hệ thống tự trả `sandboxMode: true` để kiểm thử luồng nâng cấp cục bộ.
- `verifyPayosWebhookSignature` kiểm tra định dạng hex 64 ký tự và so sánh chữ ký bằng `crypto.timingSafeEqual` trước khi cập nhật trạng thái `BillingOrder` và kích hoạt `Subscription`.

### Quản lý Hạn mức theo múi giờ Việt Nam ([`src/lib/store/shared.ts`](../src/lib/store/shared.ts) & [`src/lib/quota.ts`](../src/lib/quota.ts))
- Chu kỳ tháng tính theo **UTC+7** (`getVietnamMonthKey`, `getVietnamMonthStartUtc`).
- `resolveEffectivePlanTier` tự động hạ quyền hiệu lực về `free` nếu `status !== "active"` hoặc `currentPeriodEnd` đã quá hạn.
- Với Lead vượt hạn mức gói miễn phí/Starter, hệ thống áp dụng **soft-cap** (`applyLeadSoftCap`): dữ liệu vẫn được ghi nhận để không mất khách hàng, các bản ghi vượt giới hạn (`monthlySeq > limit`) được đánh dấu khóa hiển thị cho tới khi người dùng nâng cấp gói.

---

## 6. Chuỗi Thu Lead, Chống Spam & Phân phối Đa kênh

Tại [`src/app/api/leads/route.ts`](../src/app/api/leads/route.ts) và [`src/lib/notifications.ts`](../src/lib/notifications.ts):

1. **Chống spam & xác thực dữ liệu:**
   - Honeypot (`body.website` / `body.honeypot`): âm thầm trả `200` để đánh lừa bot mà không lưu DB.
   - Rate limit 2 tầng: `10 req/60s` theo IP (`leads:${ip}`) và `30 req/60s` theo từng trang (`leads:site:${slug}:${ip}`).
   - Chuẩn hóa SĐT Việt Nam bằng regex `^(\+84|0)\d{9,10}$`, lọc các trường UTM attribution (`utmSource`, `utmMedium`, ...).
2. **Phân phối bất đồng bộ sau khi lưu DB:**
   - **Telegram Bot:** Giải mã token đã lưu bằng `decryptSecret` và gửi thông báo tới `chatId`.
   - **Email chủ trang & Auto-Reply cho khách:** Gửi qua Resend API (HTML được escape an toàn bằng `escapeHtml`; ở dev nếu thiếu `RESEND_API_KEY` sẽ ghi log mô phỏng).
   - **Webhook ngoài (Google Sheets / n8n / Zapier):** Bảo vệ chống SSRF bằng danh sách chặn host/IP nội bộ (`PRIVATE_HOST_RE`, `PRIVATE_IPV4_RE` trong `notifications.ts`).
   - **Meta Conversions API (CAPI):** Gửi sự kiện chuyển đổi kèm `eventId` trùng khớp với Pixel trình duyệt để Meta deduplicate chính xác.

---

## 7. MCP Server & Bề mặt Thân thiện AI (AX/GEO)

### Tích hợp Model Context Protocol (`POST /api/mcp`)
Endpoint [`src/app/api/mcp/route.ts`](../src/app/api/mcp/route.ts) triển khai chuẩn **Anthropic MCP JSON-RPC 2.0** (`PROTOCOL_VERSION: "2024-11-05"`, server `PromptToSite MCP Server v1.2.0`), xác thực bằng **API Token** (tạo trong Studio Cài đặt, lưu dưới dạng `tokenHash`) và cung cấp **9 MCP Tools**:

| Tool MCP | Chức năng |
| :--- | :--- |
| `generate_landing_page` | Tạo Landing Page mới từ prompt + đặt làm trang đang soạn (nhận diện 10 ngành) |
| `update_landing_page_block` | Cập nhật nhanh các trường `brandName`, `tagline`, `headline`, `subheadline`, `discountText`, `hotline`, `primaryColorHex`, `accentColorHex` |
| `list_blocks` | Liệt kê danh sách khối hiện có (`id`, `type`, `variant`, `visible`) |
| `read_block` | Đọc chi tiết `props` và `variant` của 1 khối theo `blockId` |
| `patch_block` | Sửa `props`, `variant` hoặc bật/tắt `visible` của 1 khối |
| `reorder_blocks` | Sắp xếp lại thứ tự khối theo `orderedIds` |
| `publish_landing_page` | Kiểm duyệt và xuất bản trang lấy URL công khai |
| `deploy_site` | Build trang tĩnh từ `BlockDocumentV2` và xuất bản lên R2 / Studio |
| `get_crm_leads` | Truy vấn danh sách khách hàng tiềm năng đã thu về CRM |

### Bề mặt AX / GEO cho LLM & Công cụ tìm kiếm
- Các trang công khai (`/`, `/showcase`, `/pricing`) đều được kiểm soát thống nhất trong `PUBLIC_PATHS` của [`src/middleware.ts`](../src/middleware.ts).
- Khi client gửi header `Accept: text/markdown`, middleware tự rewrite sang bản `.md` tối giản (`/index.md`, `/showcase.md`, `/pricing.md`) kèm header `Vary: Accept`.
- Cung cấp đồng bộ `/llms.txt`, `/llms-full.txt`, `/sitemap.xml`, `/robots.txt` và `/opengraph-image` để cả người dùng lẫn AI Agent đọc hiểu chính xác sản phẩm.
