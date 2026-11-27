# Báo Cáo Kiểm Thử Hệ Thống — PromptToSite

- **Ngày kiểm thử:** 2026-11-27
- **Môi trường kiểm thử trực tiếp:** `https://prompt-to-site-ruby.vercel.app/` (Vercel Serverless + Neon PostgreSQL)
- **Phạm vi kiểm tra:** Trang công khai, Discovery AX/SEO, Bảo mật & Phân quyền, Google OAuth, Đăng ký/Đăng nhập, Web Studio, Xuất bản `/s/{slug}`, Thu thập Lead CRM + Luật BVDLCN, Thống kê, Mã hóa tích hợp & MCP Token, Quản lý dự án `/projects`, Bảng giá `/pricing`, Đa màn hình (`1440×900`, `768×1024`, `375×812`).

---

## 1. Các chức năng đã kiểm thử hoàn thiện (PASS)

### 1.1. Hạ tầng Production & Cơ sở dữ liệu
- **Neon PostgreSQL (`DATABASE_URL`):** Đã kết nối thật và đồng bộ đầy đủ schema Prisma; dữ liệu tài khoản, dự án, phiên bản lịch sử, trang xuất bản, tích hợp mã hóa và MCP token tồn tại bền vững sau khi tải lại trang (`F5`).
- **Tắt chế độ Demo (`DEMO_MODE=false`):** `/api/auth` trả về `{"authenticated":false,"demoMode":false,"googleEnabled":true}`. Nút *"Dùng thử không cần tài khoản"* đã ẩn trên `/login`.
- **Bảo mật phiên & Phân quyền API:** Các endpoint riêng tư (`/api/leads` GET, `/api/projects`, `/api/billing/orders`) đều trả về `401 Unauthorized` khi chưa đăng nhập; dữ liệu cô lập theo từng tài khoản.
- **Mã hóa bí mật (`ENCRYPTION_KEY`, AES-256-GCM):** Lưu Telegram Bot Token & Chat ID thành công (`PUT /api/integrations/telegram` → `200`), tải lại trang chỉ hiển thị token đã che (`1234…est`), không phát sinh lỗi server `500`.

### 1.2. Xác thực người dùng (`/login`)
- **Đăng ký tài khoản mới (`POST /api/auth`):** Đăng ký bằng Email & Mật khẩu hoạt động (`200`), tự động khởi tạo dự án mặc định (`UUID`) và chuyển hướng vào Studio (`/?project=...`).
- **Google OAuth (`/api/auth/google`):** Chuyển hướng `307 → 302` tới màn hình đăng nhập Google với `redirect_uri=https://prompt-to-site-ruby.vercel.app/api/auth/google/callback` và PKCE `S256`, không gặp lỗi `redirect_uri_mismatch`.

### 1.3. Trang công khai, SEO & AX
- **Trang công khai (`/showcase`, `/pricing`, `/login`):** Đều trả về HTTP `200 OK`, `0` console error, `0` lỗi mạng `>= 400`.
- **Bề mặt Discovery & AI-Experience (AX):** `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/index.md`, `/pricing.md`, `/opengraph-image` đều phản hồi hợp lệ với canonical domain `https://prompt-to-site-ruby.vercel.app`.

### 1.4. Web Studio, Xuất bản, Analytics & CRM Leads
- **Quản lý đa tab & Điều khiển Studio:** Chuyển đổi mượt giữa 5 tab (*Trợ lý AI*, *Bố cục*, *Khách hàng*, *Thống kê*, *Cài đặt*); lưu/khôi phục trạng thái qua URL (`?project=`, `?tab=`).
- **Ngăn kéo Lịch sử (`HistoryDrawer`):** Hiển thị lịch sử các phiên bản của dự án (`role="dialog"`), đóng bằng phím `Escape`.
- **Xuất bản trang tĩnh (`/s/{slug}`):** Tạo URL công khai `/s/{slug}`, thanh địa chỉ Preview cập nhật đúng sang `prompt-to-site-ruby.vercel.app/s/{slug}`; trang xuất bản tải đủ CSS Tailwind và ảnh hero.
- **Trang Chính sách BVDLCN (`/s/{slug}/chinh-sach`):** Sinh tự động theo tên thương hiệu và tải HTTP `200 OK`.
- **Thu thập Lead & BVDLCN:** Gửi form trên `/s/{slug}` yêu cầu tích đồng ý xử lý dữ liệu cá nhân, lưu về CRM (`Khách hàng`), hỗ trợ **xóa dữ liệu khách inline** (*Xóa dữ liệu → Xác nhận xóa*) không dùng hộp thoại trình duyệt thô.
- **Thống kê (`/api/events` + tab `Thống kê`):** Ghi nhận chính xác lượt xem trang (`pageview`), lượt bấm nút CTA (`cta_click`), số khách hàng (`Lead`) và tính tỷ lệ chuyển đổi.
- **MCP Token (`/api/tokens`):** Tạo token mới (`POST /api/tokens` → `200`) và thu hồi ngay lập tức (`DELETE /api/tokens` → `200`).
- **Quản lý Dự án (`/projects`):** Hiển thị danh sách dự án, hạn mức AI/dự án, đổi tên inline và lưu bền vững vào Neon PostgreSQL sau khi tải lại.

### 1.5. Tương thích đa thiết bị (Responsive)
- **`/showcase`, `/pricing`, `/login`:** Kiểm tra tại Desktop (`1440×900`), Tablet (`768×1024`) và Mobile (`375×812`) đều đạt `overflowX: false` (không tràn ngang).
- **Studio Mobile (`375×812`):** Thanh 5 tab Studio hỗ trợ cuộn ngang mượt (`overflow-x-auto`), không tràn viewport; Account Popover hiển thị bộ chọn dự án dành riêng cho thiết bị di động.

### 1.6. Nâng cấp Hướng A — Ads, Pixel/UTM, Zalo & Chốt Đơn Thực Chiến (PASS)
- **Cấu hình Marketing trong Studio (`MarketingSettingsSection`):** Lưu ổn định Meta Pixel ID, TikTok Pixel ID, GA4 Measurement ID, Custom Slug, Zalo, Messenger, Đếm ngược ưu đãi (Countdown) và thẻ OpenGraph (Title/Description/Image) vào `BlockDocumentV2.marketing`.
- **Custom Slug & OpenGraph (`/s/qa-smile-7392`):** Xuất bản với slug tiếng Việt không dấu dễ nhớ (`200 OK`), giữ tương thích slug 8-hex cũ; render đầy đủ `<link rel="canonical">`, `og:title`, `og:description`, `og:image`, `og:url`.
- **Nút nổi Zalo/Messenger & Đếm ngược ưu đãi:** Chuẩn hóa SĐT Zalo sang `https://zalo.me/...`, hiển thị nút nổi Zalo & Messenger cùng thanh `#p2sCountdownBar` đếm ngược theo giây mà không tràn ngang trên Desktop (`1440×900`) và Mobile (`375×812`).
- **Chọn gói từ Bảng giá tự điền Form:** Bấm nút chọn gói (`[data-p2s-select-package]`) tự cuộn mượt xuống `#orderSection` và điền sẵn `"Quan tâm gói: ..."` vào ô ghi chú.
- **UTM Attribution, Bộ lọc CRM & Xuất CSV:** Bắt `utm_source`, `utm_medium`, `utm_campaign` từ URL trang xuất bản gửi về CRM; thẻ Lead hiển thị badge `UTM` + `Gói`, lọc được theo `Nguồn UTM`, và file CSV (`?export=csv`) xuất đủ 3 cột mới (`Nguồn (UTM Source)`, `Chiến dịch (UTM Campaign)`, `Gói quan tâm`).
- **Ads Pixel & Dynamic CSP:** Xuất bản trang có Pixel tự động mở rộng `Content-Security-Policy` cho `connect.facebook.net`, `analytics.tiktok.com`, `googletagmanager.com`.
- **Kiểm chứng lại các bản vá trước đó trên bản live:**
  - `/?tab=settings` reload (`F5`) đạt `0` lỗi `404` và `0` console error.
  - `/login` đạt `0` console error với đầy đủ `id` và `label[for]`.
  - `/pricing` hiển thị nút *"Thanh toán sắp mở (Beta)"* và thông báo thân thiện, không còn gọi nhầm webhook sandbox `401`.
  - Smart Engine trích xuất chính xác tên thương hiệu `"SmileCare"` và màu `#1d4ed8` từ prompt *"Tạo landing page cho phòng khám nha khoa SmileCare ở Hà Nội, tông xanh dương"*.

### 1.7. Nâng cấp Hướng B — Thư viện Mẫu 1-Click, Gallery Before–After, Đổi Ảnh Đa Khối & Font Tiếng Việt (PASS)
- **Thư viện 10 Mẫu Ngành (`TemplateGalleryModal`):** Mở mượt từ Studio (`"Mẫu"` / `"Kho 10 mẫu"`), lọc nhóm ngành (*Thẩm mỹ & Y tế*...), áp dụng 1-click mẫu *"Nha khoa Thẩm mỹ"* (`Nha Khoa SmileCare`) cập nhật ngay 10 khối (`10/10 bật`) và giữ nguyên cấu hình `marketing`.
- **Khối `gallery` (2 biến thể `grid-showcase` & `before-after`):** Chuyển đổi qua lại mượt giữa lưới 3 ảnh thực tế và thanh kéo so sánh Trước – Sau; kéo `[data-p2s-ba-slider]` cập nhật `--ba-pos` (`50% → 75%`) trên trang thật `/s/qa-dirb-5921`.
- **Đổi ảnh đa khối (`Sửa nhanh` + `ImageModal`):** Bấm `"Đổi ảnh Trước"` trên khối Before–After mở đúng `ImageModal` (*"Đổi ảnh hiển thị trong khối"*), đổi ảnh tức thì trong iframe không vỡ layout.
- **Bộ chọn Font chữ tiếng Việt:** Chuyển đổi qua lại `Playfair + Jakarta` và `Be Vietnam Pro` cập nhật `--font-body` & `#p2sGoogleFontLink` ngay trong preview và giữ nguyên trên trang xuất bản `/s/qa-dirb-5921`.
- **Xác nhận live bản vá `1010266`:**
  - Tắt *Sửa nhanh* trong Studio preview: `0` request tới `connect.facebook.net`, `analytics.tiktok.com` hoặc `googletagmanager.com`.
  - Trang live `/s/qa-dirb-5921` đạt `0` console error / `0` CSP error (`POST https://analytics-ipv6.tiktokw.us/ipv6/enrich_ipv6` → `200 OK`), tương thích `1440×900` và `375×812` (`overflowX: false`).

---

## 2. Các vấn đề phát hiện trong các đợt kiểm thử & trạng thái xử lý

| Hạng mục | Hiện trạng lúc kiểm thử live | Trạng thái & Xử lý |
|---|---|---|
| **1. AI hệ thống rơi về Smart Engine** | `/api/auth` báo `systemAiEnabled: true` nhưng `POST /api/generate` (`auto`) rơi về `smart-template-engine`. | **Đã nâng cấp code** (`528fa22` ưu tiên `gemini-2.5-flash`, fallback `2.0-flash`/OpenAI, cải thiện tách `"SmileCare"`). *(Vẫn cần kiểm tra quota/hiệu lực `GEMINI_API_KEY` trên Vercel Logs).* |
| **2. Lỗi 404 thoáng qua tại `&tab=settings`** | `SettingsPanel` gọi API với `projectId=proj_default` trước khi UUID tải xong. | **Đã sửa & xác minh PASS** (`7af74c4` → `0` lỗi `404`, `0` console error khi F5). |
| **3. Thanh toán PayOS chưa gắn key thật** | Bấm nâng cấp trên `/pricing` mở Sandbox và bị webhook chặn `401`. | **Đã sửa & xác minh PASS** (`eacb0f4` → hiển thị *"Thanh toán sắp mở (Beta)"* khi thiếu `PAYOS_*`). |
| **4. Accessibility form `/login`** | 2 cảnh báo thiếu `htmlFor`/`id` trên `/login`. | **Đã sửa & xác minh PASS** (`eacb0f4`). |
| **5. Ads Pixel chạy trong Studio Preview & TikTok CSP** | Studio `srcdoc` iframe chạy script Pixel khi tắt *Sửa nhanh*; trang live báo lỗi CSP với `https://analytics-ipv6.tiktokw.us/ipv6/enrich_ipv6`. | **Đã sửa & xác minh PASS** (`1010266` → `0` request Pixel trong Studio preview; `POST .../enrich_ipv6` trả `200`, `0` lỗi CSP trên `/s/qa-dirb-5921`). |

---

## 3. Các hạng mục phụ thuộc hạ tầng ngoài (chưa kích hoạt ở môi trường hiện tại)
- **Cloudflare R2 (`R2_*`):** Nếu chưa gắn biến R2, ảnh tải lên trên Vercel fallback sang Data URL inline; gắn R2 để lưu ảnh/HTML tĩnh tối ưu hơn.
- **Upstash Redis (`UPSTASH_REDIS_REST_*`):** Hiện đang dùng bộ đếm rate-limit fallback theo instance RAM; gắn Upstash Redis để giới hạn tần suất đồng bộ giữa các serverless instance.
- **Resend Email (`RESEND_API_KEY` + domain gửi mail):** Cần verify domain trên Resend để gửi Magic Link và email thông báo Lead tới địa chỉ email bất kỳ.
- **PayOS (`PAYOS_*`) & VPS Caddy (`deploy/docker-compose.yml`):** Cần gắn key PayOS thật để nhận thanh toán VietQR tự động và triển khai VPS chạy Caddy nếu mở tính năng Custom Domain + On-Demand SSL cho khách hàng ngoài.
