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

---

## 2. Các vấn đề phát hiện trong lần kiểm thử & hướng khắc phục

| Hạng mục | Hiện trạng lúc kiểm thử live | Xử lý trong code / Cấu hình |
|---|---|---|
| **1. AI hệ thống rơi về Smart Engine** | `/api/auth` báo `systemAiEnabled: true` nhưng `POST /api/generate` (`auto`) rơi về `smart-template-engine` kèm thông báo *"AI hệ thống tạm thời không khả dụng"*. Ngoài ra trích xuất tên thương hiệu offline chưa bắt được tên riêng đứng sau cụm mô tả thường (vd: `cho phòng khám nha khoa SmileCare ở Hà Nội`). | Cập nhật `generate/route.ts`: ưu tiên `gemini-2.5-flash` và dự phòng `gemini-2.0-flash` + tự fallback sang `OPENAI_API_KEY` nếu có; cải thiện regex tách tên thương hiệu trong `industry.ts`. *(Cần kiểm tra quota/hiệu lực `GEMINI_API_KEY` trên Vercel).* |
| **2. Lỗi 404 thoáng qua tại `&tab=settings`** | Tải lại trực tiếp `/?tab=settings` làm `SettingsPanel` gọi 3 API với `projectId=proj_default` trước khi UUID dự án tải xong (3 lỗi 404 trong Console). | Chặn các request theo `projectId` trong `SettingsPanel.tsx` cho tới khi `projectId` khác `proj_default`. |
| **3. Thanh toán PayOS chưa gắn key thật** | `/api/billing/orders` trả `payosConfigured: false`; bấm nâng cấp trên `/pricing` mở chế độ Sandbox cục bộ (nhưng webhook production từ chối sandbox với `401`). | Trên môi trường production chưa có `PAYOS_*`, hiển thị thông báo rõ ràng trạng thái *"Thanh toán PayOS sắp mở (Beta)"* thay vì mở nút Sandbox gây lỗi `401`. Khi sẵn sàng thu tiền thật, điền đủ `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`. |
| **4. Khởi tạo `db` lúc import & route `force-dynamic`** | `export const db = getPrisma()` chạy ở mức top-level có thể làm `next build` báo lỗi nếu thiếu `DATABASE_URL` lúc build; 5 API route thiếu `export const dynamic = "force-dynamic"`. | Gỡ dòng `export const db = getPrisma()` không sử dụng trong `db.ts` và bổ sung `force-dynamic` cho 5 API route còn thiếu. |
| **5. Accessibility form `/login`** | DevTools báo 2 cảnh báo thiếu liên kết `label` (`htmlFor`/`id`/`name`) trên các ô nhập đăng nhập/đăng ký. | Bổ sung `htmlFor`, `id`, `name` và `autoComplete` chuẩn cho toàn bộ input trong `LoginClient.tsx`. |

---

## 3. Các hạng mục phụ thuộc hạ tầng ngoài (chưa kích hoạt ở môi trường hiện tại)
- **Cloudflare R2 (`R2_*`):** Nếu chưa gắn biến R2, ảnh tải lên trên Vercel fallback sang Data URL inline; gắn R2 để lưu ảnh/HTML tĩnh tối ưu hơn.
- **Upstash Redis (`UPSTASH_REDIS_REST_*`):** Hiện đang dùng bộ đếm rate-limit fallback theo instance RAM; gắn Upstash Redis để giới hạn tần suất đồng bộ giữa các serverless instance.
- **Resend Email (`RESEND_API_KEY` + domain gửi mail):** Cần verify domain trên Resend để gửi Magic Link và email thông báo Lead tới địa chỉ email bất kỳ.
- **PayOS (`PAYOS_*`) & VPS Caddy (`deploy/docker-compose.yml`):** Cần gắn key PayOS thật để nhận thanh toán VietQR tự động và triển khai VPS chạy Caddy nếu mở tính năng Custom Domain + On-Demand SSL cho khách hàng ngoài.
