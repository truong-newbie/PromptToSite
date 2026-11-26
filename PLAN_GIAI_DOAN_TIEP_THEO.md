# KẾ HOẠCH GIAI ĐOẠN TIẾP THEO – PROMPTTOSITE MVP

> Tài liệu này viết để giao cho một AI coding agent (Claude Code, Cursor...) thực hiện **từng task một**.
> Mỗi task có: mục tiêu, file liên quan, các bước, tiêu chí hoàn thành (DoD) và cách kiểm tra.
> Cách giao việc: dán phần **"Quy tắc chung"** + **một task** vào prompt, ví dụ: *"Đọc PLAN_GIAI_DOAN_TIEP_THEO.md, làm task A2."*

---

## 0. Bối cảnh hiện tại (đọc trước khi làm bất kỳ task nào)

- Thư mục code: `mvp/` – Next.js 14 App Router, TypeScript, Tailwind. Repo: `github.com/truong-newbie/PromptToSite`, nhánh `master`.
- Đặc tả đầy đủ: `../tai_lieu_dac_ta.md` (kiến trúc, schema PostgreSQL, giá, lộ trình).
- Thành phần chính:
  | File | Vai trò |
  |---|---|
  | `src/lib/blocks/template-engine.ts` | Preset 5 ngành, `generateLandingPageHtml`, `normalizeConfig`, `applyFieldEdit`, `escapeHtml` |
  | `src/lib/industry.ts` | Nhận diện ngành + trích xuất offline |
  | `src/lib/store.ts` | Lưu leads / trang đang soạn / trang đã xuất bản bằng **file JSON trong `data/`** |
  | `src/lib/telegram.ts` | Gửi thông báo lead |
  | `src/app/api/{generate,leads,site,publish,mcp,telegram-test}` | API |
  | `src/app/s/[slug]`, `src/app/preview` | Phục vụ trang đã xuất bản / trang đang soạn |
  | `src/app/page.tsx` + `src/components/studio/*` | Web Studio |
  | `src/app/showcase/page.tsx` | Trang giới thiệu cho Ban giám khảo |
- **Giới hạn đang có** (chính là việc cần làm):
  1. Không có tài khoản: mọi người dùng chung 1 "trang đang soạn", 1 danh sách lead; `/api/leads` (GET), `/api/mcp` mở công khai.
  2. Lưu bằng file JSON → không chạy được trên Vercel/serverless (đĩa chỉ đọc), mất dữ liệu khi redeploy.
  3. Chưa triển khai lên Internet → QR chỉ là `localhost`.
  4. Chưa có: lịch sử phiên bản (undo), đổi ảnh khi sửa nhanh, tên miền riêng, kiểm duyệt nội dung, thanh toán, analytics.

## 1. Quy tắc chung cho AI thực hiện

1. Làm **đúng một task** được giao; không tự mở rộng phạm vi. Nếu phát hiện việc khác cần làm, ghi vào cuối báo cáo.
2. Giữ phong cách code hiện có: comment tiếng Việt ngắn gọn, Tailwind, component trong `src/components/studio/`, API trả `{ success, ... }` hoặc `{ error }` kèm HTTP status đúng.
3. **Không phá hợp đồng hiện có**: tên message `postMessage` (`PROMPTTOSITE_*`), tên tool MCP, các `data-key` trong template, định dạng CSV.
4. Mọi nội dung người dùng/AI đưa vào HTML phải qua `escapeHtml`; mọi JSON từ LLM phải qua `normalizeConfig`.
5. Bí mật (API key, token Telegram, DATABASE_URL...) chỉ để trong biến môi trường hoặc DB đã mã hóa, **không commit**, không log ra console. Cập nhật `.env.example` khi thêm biến.
6. Trước khi báo xong phải chạy được: `npx tsc --noEmit` và `npx next build` không lỗi; tự kiểm tra thủ công theo mục "Kiểm tra" của task.
7. Commit nhỏ, tách theo ý nghĩa, message dạng `feat(scope): mô tả tiếng Việt`; chỉ push khi người dùng yêu cầu.
8. Báo cáo cuối task: đã làm gì, file nào đổi, đã kiểm tra gì, cái gì **chưa** kiểm tra được.

---

## 2. Thứ tự ưu tiên

| Giai đoạn | Mục tiêu | Thời điểm | Task |
|---|---|---|---|
| **A – Nền tảng thật** | Có tài khoản, CSDL, chạy trên Internet, QR quét được | Trước Bán kết (cuối 11/2026) | A1 → A5 |
| **B – Trải nghiệm chỉnh sửa** | Undo/lịch sử, đổi ảnh, nhiều trang/dự án | Trước Chung kết | B1 → B3 |
| **C – Tăng trưởng & an toàn** | Kiểm duyệt, analytics, email/webhook | Trước Beta 50 người dùng | C1 → C4 |
| **D – Thương mại hóa** | Tên miền riêng, gói cước, thanh toán | Sau cuộc thi | D1 → D3 |
| **E – Tầm nhìn (không làm trong MVP)** | Docker sandbox, Go harness, A/B test tự động | Chỉ trình bày trong slide | – |

Phụ thuộc: A1 → A2 → (A3, A4) → A5. B, C cần A xong. D1 cần A5 (có server thật).

---

## GIAI ĐOẠN A – NỀN TẢNG THẬT

### A1. Chuyển lưu trữ sang PostgreSQL (Neon hoặc Supabase) bằng Prisma
**Mục tiêu:** bỏ file JSON, dữ liệu bền vững và chạy được trên Vercel.

**Bước làm**
1. Cài `prisma` + `@prisma/client`. Tạo `prisma/schema.prisma` dựa trên mục 4 của `tai_lieu_dac_ta.md`, tối thiểu các bảng:
   - `User` (id, email unique, name, createdAt)
   - `Project` (id, userId, name, industry, config Json, version Int, updatedAt, createdAt)
   - `ProjectVersion` (id, projectId, version, config Json, source `studio|mcp|ai`, createdAt)
   - `PublishedSite` (id, projectId, slug unique, html Text, createdAt, isActive)
   - `Lead` (id, projectId, siteId nullable, fullName, phone, note, ip, userAgent, status `new|contacted|closed`, createdAt)
   - `Integration` (id, projectId, type `telegram|email|webhook`, config Json — token phải mã hóa, xem A4)
2. Viết lại `src/lib/store.ts` thành lớp truy cập DB với **cùng chữ ký hàm** hiện có (`getLeads`, `addLead`, `getSite`, `setSite`, `savePublished`, `getPublished`), tạm thời dùng một "user mặc định" để API cũ không vỡ. Thêm tham số `projectId`/`userId` ở A2.
3. Prisma client dùng singleton trong `src/lib/db.ts` (tránh tạo nhiều kết nối khi dev hot-reload).
4. Thêm script `scripts/import-json.ts`: đọc `data/leads.json`, `data/site.json`, `data/sites/*.json` (nếu có) và nhập vào DB.
5. Cập nhật `.env.example` (`DATABASE_URL`), README mục chạy (`npx prisma migrate dev`).

**DoD:** toàn bộ luồng cũ (tạo trang, sửa nhanh, gửi form, CSV, xuất bản `/s/{slug}`, 4 tool MCP) chạy y như trước nhưng dữ liệu nằm trong Postgres; xóa thư mục `data/` không làm mất gì.
**Kiểm tra:** chạy dev, gửi 2 lead, restart server, lead vẫn còn; `curl /api/leads?export=csv` đúng định dạng cũ.

---

### A2. Đăng nhập & tách dữ liệu theo người dùng
**Mục tiêu:** mỗi người chỉ thấy trang và khách của mình.

**Bước làm**
1. Dùng **Auth.js (NextAuth v5)** với: đăng nhập Google + magic link email (Resend). Adapter Prisma.
2. Tạo trang `/login` (giao diện cùng phong cách Studio: nền `#f4f6fb`, `btn-primary`, logo `PromptToSiteLogo`).
3. `middleware.ts`: bảo vệ `/` (Studio), `/api/site`, `/api/publish`, `GET /api/leads`, `/api/telegram-test`. **Không** bảo vệ: `/showcase`, `/s/[slug]`, `POST /api/leads` (khách vãng lai gửi form), `/login`.
4. Khi user đăng nhập lần đầu: tự tạo 1 `Project` mặc định (preset spa).
5. Mọi API lấy `userId` từ session, truy vấn theo `projectId` thuộc user đó; trả 404 nếu không thuộc.
6. `POST /api/leads?site={slug}`: tìm `PublishedSite` → gán lead vào đúng project. Lead gửi từ preview trong Studio gắn theo project đang mở.
7. Header Studio: thêm avatar + menu (Đăng xuất).
8. Chế độ **Demo cho Ban giám khảo**: biến môi trường `DEMO_MODE=true` cho phép nút "Dùng thử không cần đăng nhập" tạo user tạm (cookie), dữ liệu tự xóa sau 24h. Giữ để buổi thuyết trình không phụ thuộc mạng/OAuth.

**DoD:** 2 tài khoản khác nhau không thấy lead/trang của nhau; truy cập API khi chưa đăng nhập trả 401.
**Kiểm tra:** mở 2 trình duyệt (1 ẩn danh) với 2 tài khoản; thử `curl /api/leads` không cookie → 401.

---

### A3. Bảo vệ MCP bằng token theo người dùng
**Mục tiêu:** MCP chỉ thao tác trên dự án của người sở hữu token (đúng đặc tả mục 3.2).

**Bước làm**
1. Bảng `ApiToken` (id, userId, name, tokenHash, lastUsedAt, createdAt, revokedAt). Chỉ lưu hash SHA-256; token hiện **một lần** khi tạo, dạng `p2s_` + 32 ký tự ngẫu nhiên.
2. Tab Cài đặt → mục "Kết nối MCP": nút "Tạo token", danh sách token, nút thu hồi. Đoạn cấu hình Claude Desktop tự chèn header:
   `"args": ["-y", "mcp-remote", "<origin>/api/mcp", "--header", "Authorization: Bearer <token>"]`.
3. `/api/mcp`: đọc `Authorization: Bearer`, không hợp lệ → JSON-RPC error `-32001 Unauthorized` + HTTP 401. Các tool làm việc trên project đang chọn của user (thêm tham số tùy chọn `projectId`).
4. Giới hạn tần suất: 60 lời gọi/phút/token.

**DoD:** không có token → bị từ chối; token của user A không đọc được lead của user B; thu hồi token có hiệu lực ngay.
**Kiểm tra:** dùng `curl` với 3 trường hợp (không token, token sai, token đúng); cấu hình thật Claude Desktop và gọi `get_crm_leads`.

---

### A4. Lưu cấu hình Telegram phía server, mã hóa bí mật
**Mục tiêu:** token Telegram không đi qua trình duyệt ở mỗi lần có lead và không nằm trong `localStorage`.

**Bước làm**
1. `src/lib/crypto.ts`: mã hóa AES-256-GCM với khóa `ENCRYPTION_KEY` (32 byte, base64) từ env.
2. Lưu Bot Token/Chat ID vào bảng `Integration` theo project (token mã hóa). API `GET/PUT /api/integrations/telegram` — GET chỉ trả `chatId` và token đã che (`7123…xyz`).
3. `SettingsPanel`: bỏ lưu `localStorage`, thay bằng gọi API; nút "Gửi tin thử" dùng cấu hình đã lưu.
4. `POST /api/leads` và `/api/publish`: **không** nhận `botToken/chatId` từ body nữa; tự tra theo project.
5. Bỏ `telegram` khỏi bản ghi `PublishedSite` (đã tra theo project).

**DoD:** tìm `botToken` trong Network tab của trình duyệt khi gửi form → không thấy; DB chỉ chứa token đã mã hóa.

---

### A5. Triển khai lên Internet (Vercel + Neon)
**Mục tiêu:** có URL thật, quét QR bằng điện thoại được.

**Bước làm**
1. Kiểm tra không còn chỗ nào ghi đĩa (`fs`) trong runtime.
2. Tạo `vercel.json` nếu cần; cấu hình biến môi trường trên Vercel: `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GOOGLE_ID/SECRET`, `RESEND_API_KEY`, `ENCRYPTION_KEY`, `NEXT_PUBLIC_APP_URL`, `DEMO_MODE`.
3. Trang `/s/[slug]`: thêm header bảo mật `Content-Security-Policy` cho phép `cdn.tailwindcss.com`, `fonts.googleapis.com`, `fonts.gstatic.com`, `images.unsplash.com`, và `connect-src 'self'`.
4. Giới hạn tần suất (`/api/leads`, `/api/generate`, `/api/mcp`) chuyển sang **Upstash Redis** (`@upstash/ratelimit`) vì bộ nhớ trong không dùng chung giữa các instance serverless.
5. README: thêm mục "Triển khai" từng bước.

**DoD:** mở Studio trên domain Vercel, xuất bản, quét QR bằng điện thoại, gửi form từ điện thoại → lead hiện trong Studio và Telegram reo.
**Kiểm tra:** làm đúng kịch bản trên với điện thoại thật dùng 4G (không chung Wi-Fi).

---

## GIAI ĐOẠN B – TRẢI NGHIỆM CHỈNH SỬA

### B1. Lịch sử phiên bản & Hoàn tác / Làm lại
1. Mỗi lần `setSite` (tạo bằng AI, sửa nhanh, đổi màu, MCP) ghi một `ProjectVersion`; gộp các sửa nhanh liên tiếp trong 10 giây thành 1 phiên bản.
2. Studio: nút Undo/Redo (phím tắt Ctrl+Z / Ctrl+Shift+Z khi không ở trong ô nhập) + ngăn kéo "Lịch sử" liệt kê phiên bản (thời gian, nguồn: AI/Studio/MCP), bấm để khôi phục.
3. Giữ tối đa 50 phiên bản/project.
**DoD:** sửa tiêu đề 3 lần, Undo 3 lần quay về đúng bản gốc; khôi phục phiên bản cũ thì iframe hiển thị đúng.

### B2. Đổi ảnh Hero khi Sửa nhanh
1. Trong template, ảnh hero có `data-key="heroImage"`; khi bật Sửa nhanh hiển thị nút "Đổi ảnh" nổi trên ảnh, gửi `postMessage` `PROMPTTOSITE_IMAGE_EDIT` lên Studio.
2. Studio mở hộp thoại: (a) tải ảnh lên (≤ 3 MB, jpg/png/webp) → lưu Vercel Blob hoặc Cloudflare R2, trả URL https; (b) chọn từ 6 ảnh gợi ý theo ngành (danh sách URL Unsplash cố định trong preset).
3. Cập nhật `config.heroImage` qua `applyFieldEdit` (thêm case `heroImage`, vẫn kiểm tra URL https).
**DoD:** đổi ảnh xong, tải ZIP và xuất bản đều mang ảnh mới.

### B3. Nhiều dự án (nhiều landing page) cho một tài khoản
1. Trang `/projects`: lưới thẻ dự án (ảnh thu nhỏ = màu chủ đạo + tên + ngành + số lead), nút "Tạo dự án mới", đổi tên, xóa (có xác nhận).
2. Studio đọc `?project=<id>`; header có dropdown chuyển dự án.
3. Tab Khách hàng: lọc theo dự án đang mở, có tùy chọn "Tất cả dự án".
4. Lead có trạng thái `new/contacted/closed` đổi được ngay trên thẻ lead.
**DoD:** tạo 2 dự án, mỗi dự án xuất bản 1 trang, lead đổ đúng dự án.

---

## GIAI ĐOẠN C – TĂNG TRƯỞNG & AN TOÀN

### C1. Kiểm duyệt trước khi xuất bản (chống lừa đảo – đặc tả 3.6)
1. `src/lib/moderation.ts`: danh sách từ khóa nhạy cảm (mật khẩu ngân hàng, mã OTP, số thẻ, CVV, tên ngân hàng/ví lớn...) + chặn form yêu cầu trường ngoài `fullName/phone/note`.
2. Nếu có `OPENAI_API_KEY` ở server: gọi OpenAI Moderation API cho toàn bộ văn bản trang.
3. Vi phạm → `/api/publish` trả 422 kèm lý do; ghi bảng `ModerationFlag` để admin xem.
**DoD:** đổi tiêu đề thành "Nhập mã OTP Vietcombank để nhận quà" → không xuất bản được, Studio hiện lý do rõ ràng.

### C2. Analytics đơn giản cho trang đã xuất bản
1. `/s/[slug]` chèn script nhỏ gửi `pageview` và `cta_click` về `POST /api/events` (không cookie, không lưu IP đầy đủ – băm IP + ngày).
2. Bảng `Event` (siteId, type, createdAt, visitorHash).
3. Tab mới "Thống kê" trong Studio: lượt xem, số lead, tỷ lệ chuyển đổi 7 ngày, biểu đồ cột theo ngày (SVG tự vẽ hoặc `recharts`).
**DoD:** mở trang 5 lần, gửi 1 form → Thống kê hiển thị 5 lượt xem, 1 lead, 20%.

### C3. Thông báo lead qua Email và Webhook
1. Email qua Resend (mẫu email tiếng Việt, cùng nội dung tin Telegram).
2. Webhook: người dùng nhập URL https; gửi POST JSON `{ event: "lead.created", lead, site }`, có header `X-P2S-Signature` (HMAC-SHA256 với secret riêng), thử lại tối đa 3 lần.
3. Mục Cài đặt có công tắc bật/tắt từng kênh và nút gửi thử.
**DoD:** một lead kích hoạt đủ 3 kênh đang bật; webhook sai URL không làm chậm phản hồi form (gửi bất đồng bộ).

### C4. Đồng ý xử lý dữ liệu cá nhân trên form (Luật BVDLCN)
1. Thêm checkbox bắt buộc "Tôi đồng ý cho [Thương hiệu] liên hệ tư vấn" + liên kết chính sách (trang `/s/[slug]/chinh-sach` sinh tự động).
2. Lưu `consentAt` trong `Lead`.
3. Nút "Xóa dữ liệu khách" trên thẻ lead (xóa thật, có xác nhận).
**DoD:** không tích → không gửi được form; lead lưu thời điểm đồng ý.

---

## GIAI ĐOẠN D – THƯƠNG MẠI HÓA (sau cuộc thi)

### D1. Tên miền riêng + SSL tự động (Caddy On-Demand TLS – đặc tả 3.4)
- Cần một VPS (không làm được trên Vercel). Viết `deploy/Caddyfile`, `deploy/docker-compose.yml`, `Dockerfile` cho Next.js (output `standalone`).
- Endpoint `GET /api/domains/validate-ssl?domain=` trả 200 chỉ khi domain đã đăng ký và xác minh TXT.
- Studio: mục "Tên miền" – nhập domain, hiển thị bản ghi CNAME/TXT cần tạo, nút "Kiểm tra".
- Middleware: theo `Host` header → phục vụ `PublishedSite` tương ứng.

### D2. Gói cước & hạn ngạch
- Bảng `Subscription` theo đặc tả (free/starter/pro/agency), giới hạn: số dự án, số lead/tháng, lượt AI/tháng, ẩn huy hiệu "Tạo bằng PromptToSite".
- Kiểm tra hạn ngạch ở API, hiển thị thanh hạn mức trong Studio.

### D3. Thanh toán PayOS (VNĐ)
- Tạo link thanh toán, webhook xác nhận (kiểm tra chữ ký), gia hạn `currentPeriodEnd`.
- Trang `/pricing` dùng bảng giá trong đặc tả mục 6.

---

## 3. Mẫu prompt để giao việc cho AI

```
Bạn đang làm việc trong repo PromptToSite (thư mục mvp/).
Đọc kỹ mvp/PLAN_GIAI_DOAN_TIEP_THEO.md: mục 0 (bối cảnh), mục 1 (quy tắc chung) và task <MÃ TASK>.
Chỉ thực hiện task <MÃ TASK>. Trước khi sửa code, hãy đọc các file liên quan và nêu ngắn gọn cách làm.
Khi xong: chạy `npx tsc --noEmit` và `npx next build`, tự kiểm tra theo mục "Kiểm tra"/"DoD" của task,
tách commit theo quy tắc, rồi báo cáo: đã làm gì, file nào đổi, đã kiểm tra gì, còn gì chưa kiểm tra.
Không push nếu tôi chưa yêu cầu.
```

## 4. Việc người dùng (con người) phải tự làm

| Việc | Cho task |
|---|---|
| Tạo database Neon/Supabase, lấy `DATABASE_URL` | A1 |
| Tạo OAuth client Google, tài khoản Resend | A2, C3 |
| Tạo tài khoản Vercel, nối repo GitHub | A5 |
| Tạo tài khoản Upstash Redis | A5 |
| Tạo bot Telegram thật để thử | A4, A5 |
| Thuê VPS + tên miền thử | D1 |
| Đăng ký PayOS (cần giấy tờ kinh doanh) | D3 |

AI không được tự tạo tài khoản hay nhập mật khẩu; hãy đưa các giá trị trên vào file `.env.local` trước khi giao task.
