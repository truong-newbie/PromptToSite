# Hướng dẫn sử dụng PromptToSite từ A–Z

Tài liệu này giúp bạn nắm trọn toàn bộ luồng sử dụng **PromptToSite**: từ bước đăng nhập, tạo Landing Page bán hàng bằng AI hoặc kho mẫu, chỉnh sửa trực quan, gắn tên miền riêng, thu khách hàng tự động về Telegram/Google Sheets cho tới nâng cấp gói qua PayOS VietQR.

> [!TIP]
> Nếu bạn muốn tìm hiểu sâu về **kiến trúc kỹ thuật, bảo mật HMAC/AES-256-GCM, PayOS Webhook, Custom Domain và MCP Server** bên dưới lớp giao diện, hãy xem thêm [Tài liệu Giải mã Kiến trúc Hệ thống](KIEN_TRUC_HE_THONG.md).

---

## Mục lục

1. [Đăng nhập & Bắt đầu trải nghiệm](#1-đăng-nhập--bắt-đầu-trải-nghiệm)
2. [Tạo Landing Page trong 30 giây (3 cách)](#2-tạo-landing-page-trong-30-giây-3-cách)
3. [Làm chủ không gian Web Studio](#3-làm-chủ-không-gian-web-studio)
4. [Trung tâm Cài đặt 6 nhóm chức năng](#4-trung-tâm-cài-đặt-6-nhóm-chức-năng)
5. [Xuất bản, Thu Lead & Chăm sóc khách hàng](#5-xuất-bản-thu-lead--chăm-sóc-khách-hàng)
6. [Gói dịch vụ, Thanh toán VietQR & Quản trị](#6-gói-dịch-vụ-thanh-toán-vietqr--quản-trị)

---

## 1. Đăng nhập & Bắt đầu trải nghiệm

Truy cập trang chủ `/` (hoặc `/showcase`), bạn có thể chọn một trong các hình thức sau tại `/login`:

- **Đăng nhập bằng Google (OAuth):** Một chạm bằng tài khoản Google, tự động đồng bộ hồ sơ và danh sách dự án cá nhân.
- **Email & Mật khẩu / Magic Link:** Nhập email để đăng nhập bằng mật khẩu hoặc nhận liên kết đăng nhập một chạm gửi thẳng vào hộp thư (qua Resend).
- **Chế độ Dùng thử nhanh (`Vào dùng thử ngay`):** Khi hệ thống bật chế độ dùng thử, bạn có thể vào ngay Web Studio để trải nghiệm tạo trang, chỉnh sửa và xem trước mà chưa cần tạo tài khoản cố định.

Sau khi đăng nhập, bạn có thể quản lý nhiều dự án tại trang `/projects` hoặc làm việc trực tiếp trong Web AI Studio (`/`).

---

## 2. Tạo Landing Page trong 30 giây (3 cách)

Bên trong cột **Trợ lý AI** (`ChatPanel`) của Web Studio, bạn có 3 cách để khởi tạo trang ngay lập tức:

### Cách 1: Trình hướng dẫn `Tạo trang 3 bước` (Không cần biết viết prompt)
1. Bấm nút **Tạo 3 bước** phía trên ô nhập prompt.
2. **Bước 1:** Chọn ngành hàng của bạn (`Spa / Làm đẹp`, `Nha khoa / Y tế`, `Khóa học / EdTech`, `Bất động sản`, `Cà phê / F&B`, `Dịch vụ / B2B`) và mục tiêu chuyển đổi chính (`Thu khách đăng ký tư vấn`, `Đặt lịch hẹn trực tiếp`, `Bán gói combo ưu đãi`).
3. **Bước 2–3:** Điền nhanh tên thương hiệu, ưu đãi nổi bật hoặc hotline — hệ thống tự tổng hợp thành yêu cầu chuẩn AIDA và dựng toàn bộ trang trong vài giây.

### Cách 2: Chat mô tả tự nhiên + Đính kèm ảnh sản phẩm
Gõ mô tả vào ô **Nhập yêu cầu cho AI** (hỗ trợ tối đa 4.000 ký tự). Ví dụ:
> *"Tạo Landing Page cho Nha Khoa Quốc Tế SmileCare tại Hà Nội, ưu đãi niềng răng 35%, có bảng giá 3 gói, đánh giá khách hàng và form đặt lịch."*

- Bạn có thể bấm biểu tượng **đính kèm ảnh** (`JPG`, `PNG`, `WebP` dung lượng tối đa **3MB**) để AI đọc màu sắc/sản phẩm thực tế và đưa gợi ý nội dung sát thương hiệu hơn.

### Cách 3: Chọn sẵn từ **Kho mẫu ngành Việt Nam**
- Bấm nút **Kho 10 mẫu** trong ô chat (hoặc nút **Mẫu** trên thanh công cụ `PreviewStage`, hoặc truy cập `/showcase#templates`).
- Bấm **Xem trước** để kiểm tra toàn màn hình theo giao diện Desktop/Mobile rồi bấm **Dùng mẫu này** để nạp thẳng vào Studio.

---

## 3. Làm chủ không gian Web Studio

Web Studio được chia thành 2 vùng chính: **Bảng điều khiển 5 tab bên trái** và **Khung xem trước trực tiếp (`PreviewStage`) bên phải**.

![Giao diện Web Studio](images/studio.png)

### Thanh công cụ trên vùng xem trước (`PreviewStage`)
- **Thiết bị xem trước:** Chuyển nhanh giữa `Máy tính` (Desktop), `Máy tính bảng` (Tablet) và `Điện thoại` (Mobile).
- **Bảng màu & Font chữ Việt hóa:** Đổi toàn bộ bộ màu thương hiệu bằng 1 chạm hoặc chọn trong 4 bộ font tối ưu tiếng Việt:
  - `Plus Jakarta Sans` (SaaS hiện đại)
  - `Be Vietnam Pro` (Chuẩn tiếng Việt)
  - `Inter` (Tối giản B2B / Tech)
  - `Playfair + Jakarta` (Sang trọng / Bất động sản)
- **Chỉ số CRO (`CRO 0–100`):** Bấm vào huy hiệu CRO để mở bảng chấm điểm tỷ lệ chuyển đổi theo 8 tiêu chí thực chiến (tiêu đề Hero, ảnh thực tế/Gallery, thanh ưu đãi/Countdown, Bảng giá + Đánh giá, Hotline + Zalo/Messenger, Custom Slug, thẻ OpenGraph và Pixel quảng cáo) kèm nút dẫn thẳng tới nơi cần bổ sung.
- **Khung trình duyệt (`Windows` / `macOS`):** Chuyển đổi giao diện thanh cửa sổ xem trước cho đúng thiết bị quen thuộc.
- **Hoàn tác / Làm lại & `Lịch sử`:** Mọi thay đổi đều được lưu thành từng mốc phiên bản (`ProjectVersion`), cho phép xem lại và khôi phục chỉ với 1 lần bấm.
- **Nút `Sửa nhanh`:** Bật chế độ chỉnh sửa trực tiếp ngay trong trang xem trước — click vào bất kỳ dòng chữ hoặc ảnh nào để sửa ngay lập tức mà không làm vỡ bố cục responsive.

### 5 Tab điều khiển bên trái
1. **Trợ lý AI:** Gửi prompt tạo mới hoặc chỉnh sửa trang theo ngữ cảnh.
2. **Bố cục:** Quản lý danh sách **11 loại khối (Block)** chuẩn chuyển đổi:
   - `Thanh điều hướng (navbar)` • `Hero đầu trang (hero)` • `Bằng chứng uy tín (socialProof)` • `Lợi thế nổi bật (features)` • `Thư viện ảnh & Before-After (gallery)` • `Video giới thiệu (video)` • `Bảng giá dịch vụ (pricing)` • `Đánh giá khách hàng (testimonials)` • `Câu hỏi thường gặp (faq)` • `Form đăng ký CTA (cta)` • `Chân trang & Pháp lý (footer)`.
   - Mỗi khối hỗ trợ bật/tắt hiển thị, đổi biến thể bố cục (ví dụ Hero *Chia 2 cột*, *Nền tối tương phản cao*, *Tạp chí cao cấp*, *Hero kèm Form nhanh*), sắp xếp lại thứ tự hoặc nhờ AI viết lại riêng khối đó.
3. **Khách hàng (CRM):** Xem danh sách toàn bộ khách đã điền form, ghi chú nhu cầu, nguồn UTM, trạng thái xử lý và tạo nhanh **link đặt cọc VietQR riêng** cho từng khách hàng.
4. **Thống kê:** Theo dõi lượt xem trang, lượt nhấn nút/đăng ký (`AnalyticsEvent`) theo thời gian thực.
5. **Cài đặt:** Mở **Trung tâm Cài đặt** toàn màn hình với 6 nhóm cấu hình chi tiết.

---

## 4. Trung tâm Cài đặt 6 nhóm chức năng

Trong tab **Cài đặt**, từng mục ở cột bên trái đều có thẻ hướng dẫn riêng:

| Nhóm cài đặt | Chức năng chính |
| :--- | :--- |
| **1. Tên miền riêng** | Gắn tên miền `.vn` / `.com` của riêng bạn (ví dụ `khuyenmai.shop.vn`). Với tên miền gốc (apex), trỏ bản ghi `A` về `76.76.21.21`; với subdomain, trỏ `CNAME` về `cname.vercel-dns.com`. Hệ thống kiểm tra DNS và cấp HTTPS tự động qua Vercel Domains API. |
| **2. Đặt cọc VietQR (CRM)** | Nhập **Ngân hàng, Số tài khoản, Tên chủ tài khoản** và số tiền mặc định 1 lần duy nhất. Khi tư vấn khách ở tab **Khách hàng**, bấm tạo link `/pay/[token]` để khách quét mã QR tự điền sẵn số tiền và nội dung chuyển khoản. |
| **3. Thông báo & Chăm sóc** | Kết nối **Telegram Bot** (nhập Bot Token & Chat ID, token được mã hóa AES-256-GCM trước khi lưu DB), bật **Email báo đơn mới** qua Resend, và soạn **Email tự động trả lời khách** (có thể đính kèm link quà tặng/tài liệu ngay khi khách gửi form). |
| **4. Quảng cáo & A/B Test** | Gắn **Meta Pixel**, **TikTok Pixel**, **GA4 Measurement ID**, bật **Meta Conversions API (CAPI)** gửi sự kiện từ phía máy chủ chống sót đơn khi khách chặn cookie, và bật **A/B Test** với bản tiêu đề B (có thể nhờ AI đề xuất phương án B). |
| **5. Tăng chuyển đổi (Popup & Chat)** | Đặt **Custom Slug** (`/s/ten-thuong-hieu`), gắn nút nổi **Zalo / Messenger**, bật **Thanh đếm ngược ưu đãi**, **Popup giữ chân khách**, **Social Proof Toast**, và tùy chỉnh thẻ **OpenGraph** (ảnh, tiêu đề, mô tả) khi chia sẻ link qua Zalo/Facebook. |
| **6. AI, Webhook & Kết nối** | Chọn mô hình AI (`AI hệ thống mặc định`, `Google Gemini 2.0 Flash BYOK`, `OpenAI GPT-4o mini BYOK`, hoặc `Smart Template Engine miễn phí`); gắn **Webhook** (có sẵn đoạn mã **Google Apps Script** copy 1 chạm để đẩy lead về Google Sheets/n8n/Zapier kèm chữ ký HMAC-SHA256); và tạo **API Token** cho MCP Client (Cursor/Claude). |

> [!IMPORTANT]
> Sau khi chỉnh sửa mục **Quảng cáo & A/B Test** hoặc **Tăng chuyển đổi**, hãy bấm **Lưu cấu hình Marketing** rồi bấm **Xuất bản** lại ở thanh trên cùng để đồng bộ bản mới lên trang công khai.

---

## 5. Xuất bản, Thu Lead & Chăm sóc khách hàng

- **Xuất bản lên Web (`/s/[slug]`):** Bấm nút **Xuất bản** trên thanh tiêu chuẩn của Studio. Hệ thống tự kiểm duyệt nội dung an toàn (chặn lừa đảo OTP/thẻ ngân hàng), sinh trang HTML hoàn chỉnh và tạo luôn trang chính sách bảo mật dữ liệu tại `/s/[slug]/chinh-sach`.
- **Tải mã nguồn tĩnh (`.zip`):** Bấm **Tải ZIP** để tải trọn gói HTML/CSS mang đi host độc lập ở bất kỳ hosting tĩnh nào.
- **Nhận Lead & Chăm sóc:** Khi khách nhập họ tên, SĐT (`0...` hoặc `+84...`), email và ghi chú trên trang đã xuất bản:
  - Dữ liệu được chống spam (Honeypot + Rate limit theo IP) và lưu vào tab **Khách hàng**.
  - Thông báo lập tức được bắn về **Telegram Bot**, **Email chủ trang**, **Webhook** (Google Sheets/n8n) và **Meta CAPI** nếu đã bật.
  - Khách nhận ngay email cảm ơn tự động nếu bạn bật tính năng **Chăm sóc tự động**.

---

## 6. Gói dịch vụ, Thanh toán VietQR & Quản trị

### Bảng gói dịch vụ (`/pricing`)

| Gói | Giá / tháng | Dự án tối đa | Lượt AI / tháng | Lead / tháng | Tên miền riêng | Ẩn huy hiệu nền tảng |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Free Trial** | `0đ` | 1 | 20 (BYOK không giới hạn) | 50 | 0 | Không |
| **Starter** | `199.000đ` | 3 | 100 | 200 | 1 | Không |
| **Pro Marketer** | `499.000đ` | 10 | 300 | Không giới hạn\* | Không giới hạn\* | Có |
| **Agency / Business** | `1.299.000đ` | Không giới hạn\* | Không giới hạn\* | Không giới hạn\* | Không giới hạn\* | Có |

*\*Áp dụng ngưỡng trần kỹ thuật cao (`999–999.999`) trong cấu hình hệ thống để bảo vệ tài nguyên hạ tầng.*

### Thanh toán nâng cấp qua PayOS VietQR
1. Vào `/pricing`, chọn gói muốn nâng cấp và bấm **Nâng cấp qua PayOS**.
2. Hệ thống tạo đơn hàng (`BillingOrder`) và hiển thị mã **VietQR** chuyển khoản.
3. Ngay sau khi chuyển khoản thành công, **PayOS Webhook** xác thực chữ ký HMAC-SHA256 và tự động nâng cấp hạn mức cho tài khoản trong vài giây.

### Bảng điều khiển quản trị (`/admin`)
Dành cho tài khoản có quyền `admin` (hoặc email trong `ADMIN_EMAILS`), gồm 4 tab điều hành:
- **Tổng quan:** Doanh thu PayOS, số người dùng, số trang và cờ kiểm duyệt.
- **Người dùng & Gói:** Tìm kiếm tài khoản và điều chỉnh gói / hạn mức AI khi cần hỗ trợ khách hàng.
- **Đơn hàng PayOS:** Theo dõi lịch sử đơn thanh toán (`pending` / `paid` / `canceled`).
- **Trang & Kiểm duyệt:** Rà soát các trang đã xuất bản và xử lý các cảnh báo từ bộ lọc nội dung (`ModerationFlag`).
