<div align="center">

# PromptToSite

**Nền tảng AI tạo Landing Page bán hàng chuẩn chuyển đổi, tích hợp CRM thu Lead, Thanh toán PayOS VietQR và Tên miền riêng trong 30 giây.**

[![Next.js](https://img.shields.io/badge/Next.js-14-000000?style=flat-square&logo=nextdotjs)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Prisma](https://img.shields.io/badge/Prisma-PostgreSQL-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io/)
[![Core Engine](https://img.shields.io/badge/Core_Engine-Private_Go_Harness-00ADD8?style=flat-square&logo=go&logoColor=white)](#kiến-trúc-hệ-thống)

[Giao diện Studio](#giao-diện-hệ-thống) • [Hướng dẫn sử dụng](docs/HUONG_DAN_SU_DUNG.md) • [Giải mã Kiến trúc](docs/KIEN_TRUC_HE_THONG.md) • [Cài đặt cục bộ](#cài-đặt-cục-bộ) • [Cấu trúc mã nguồn](#cấu-trúc-mã-nguồn)

</div>

---

## Tài liệu chuyên sâu

Nếu bạn muốn tìm hiểu chi tiết cách sử dụng sản phẩm hoặc đi sâu vào cách hệ thống được thiết kế bên dưới, hãy đọc 2 tài liệu chuyên biệt sau:

| Tài liệu | Dành cho ai? | Nội dung chính |
| :--- | :--- | :--- |
| **[Hướng dẫn sử dụng từ A–Z](docs/HUONG_DAN_SU_DUNG.md)** | Người dùng cuối, Chủ shop, Marketer, Đội vận hành | Hướng dẫn từng bước từ đăng nhập, `Tạo trang 3 bước`, sửa nhanh trên Studio, gắn Tên miền riêng, kết nối Telegram / Google Sheets / PayOS VietQR đến quản trị `/admin`. |
| **[Giải mã Kiến trúc & Kỹ thuật](docs/KIEN_TRUC_HE_THONG.md)** | Kỹ sư phần mềm, Ban giám khảo, Cộng tác viên | Giải thích sâu mô hình tách lớp `Next.js ↔ Private Go Harness (HMAC-SHA256)`, cấu trúc `BlockDocumentV2`, bảo mật AES-256-GCM / Edge Session, Multi-Tenant Custom Domain, PayOS Webhook, CRO Engine và MCP Server (9 tools). |

---

## Giao diện hệ thống

### 1. Trang Showcase & Thư viện mẫu theo ngành Việt Nam (`/showcase`)

![PromptToSite Showcase](docs/images/showcase.png)

<details open>
<summary><b>Thư viện 6 mẫu ngành chuẩn chuyển đổi (<code>/showcase#templates</code>)</b></summary>
<br />

![Thư viện mẫu Landing Page](docs/images/templates.png)

</details>

### 2. Web AI Studio & Live Preview đa thiết bị (`/`)

Giao diện thiết kế trực quan chia đôi: **Trợ lý AI & Trình hướng dẫn 3 bước** bên trái, kết hợp **Khung xem trước Desktop / Tablet / Mobile** (chuyển đổi giao diện trình duyệt Windows / macOS), bảng màu, font tiếng Việt, điểm **CRO Audit** và **Sửa nhanh** trực tiếp bên phải.

![PromptToSite AI Studio](docs/images/studio.png)

### 3. Bảng giá & Thanh toán PayOS VietQR tự động (`/pricing`)

![Bảng giá dịch vụ PromptToSite](docs/images/pricing.png)

---

## Tính năng nổi bật

- **AI Builder & Trình hướng dẫn 3 bước:** Tạo Landing Page từ mô tả tự nhiên, wizard 3 bước theo ngành mục tiêu, hoặc khởi tạo nhanh từ 6 bộ mẫu ngành (`Spa / Làm đẹp`, `Nha khoa / Y tế`, `Khóa học / EdTech`, `Bất động sản`, `Cà phê / F&B`, `Dịch vụ / B2B`).
- **Sửa nhanh & Tinh chỉnh trực tiếp:** Click chỉnh sửa trực tiếp câu chữ/hình ảnh ngay trên trang, đổi bảng màu, font chữ tiếng Việt, sắp xếp lại bố cục block, chấm điểm **CRO Audit** và khôi phục **Lịch sử phiên bản** (`ProjectVersion`).
- **Thu Lead & Thông báo tức thì:** Form đăng ký trên Landing Page xuất bản (`/s/[slug]`) tự động lưu khách hàng tiềm năng (`Lead`) vào CRM, gửi thông báo về **Telegram Bot** và **Email (Resend)**, kèm thống kê lượt xem/chuyển đổi (`AnalyticsEvent`).
- **Xuất bản đa kênh & Custom Domain:** Xuất bản tức thì qua `/s/[slug]`, tải gói mã nguồn HTML tĩnh `.zip`, hoặc gắn **tên miền riêng (Custom Domain + SSL)** qua **Vercel Domains API**.
- **Thanh toán PayOS VietQR & Admin Console:** 4 gói cước (`Free Trial`, `Starter`, `Pro Marketer`, `Agency / Business`) với thanh toán chuyển khoản quét mã **VietQR qua PayOS**, tự động nâng hạn mức qua Webhook, và bảng điều khiển quản trị `/admin` (Tổng quan, Người dùng & Gói, Đơn hàng PayOS, Trang & Kiểm duyệt).
- **Xác thực & Bảo mật nhiều lớp:** Hỗ trợ **Google OAuth**, **Email/Mật khẩu**, **Magic Link**, và **Chế độ Demo (`DEMO_MODE`)**. Mã hóa khóa API BYOK (Gemini / OpenAI) bằng **AES-256-GCM**, giới hạn tần suất qua **Upstash Redis** (fallback bộ nhớ khi không cấu hình), và giao tiếp Core Engine bằng chữ ký **HMAC-SHA256**.
- **MCP & AI-Ready Surfaces:** Hỗ trợ giao thức **MCP** (`/api/mcp`) cho agent bên ngoài đồng bộ/tạo trang, cùng các endpoint `/llms.txt`, `/llms-full.txt`, `/sitemap.xml`, `/robots.txt` và bản `.md` cho trình đọc AI.

---

## Kiến trúc hệ thống

Repo này là lớp **Web App & SaaS Control Plane** (Next.js 14 App Router), tách biệt hoàn toàn với lõi **Private Go Harness** (chịu trách nhiệm gọi AI LLM, dựng HTML từ template engine, và làm sạch bảo mật). Hai dịch vụ xác thực lẫn nhau qua chữ ký **HMAC-SHA256**.

```mermaid
flowchart LR
    User["Người dùng / Khách truy cập"] --> NextApp["Next.js 14 Web Studio & API<br/>(Auth, CRM, Billing, Domains, MCP)"]
    NextApp -->|"HMAC-SHA256 Signed HTTP"| Harness["Private Go Harness Core<br/>(AI LLM Engine, Block Renderer, Sanitizer)"]
    NextApp --> DB[("PostgreSQL<br/>(Prisma ORM)")]
    NextApp --> PayOS["PayOS VietQR<br/>& Webhook"]
    NextApp --> Notify["Telegram Bot<br/>& Resend Email"]
    NextApp --> Domains["Vercel Domains API<br/>& Cloudflare R2"]
```

---

## Công nghệ sử dụng

| Thành phần | Công nghệ / Thư viện |
| :--- | :--- |
| **Framework & UI** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Lucide Icons |
| **Cơ sở dữ liệu** | PostgreSQL với Prisma ORM (`@prisma/client` v5) |
| **Core Engine** | Private Go Harness qua `HARNESS_URL` + `HARNESS_HMAC_SECRET` |
| **Xác thực** | Google OAuth, Email/Password, Magic Link (Resend), Session ký HMAC (`AUTH_SECRET`) |
| **Thanh toán** | PayOS VietQR (`PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`) |
| **Lưu trữ & Tên miền** | Vercel Domains API (Custom Domain HTTPS), Cloudflare R2 (tùy chọn), `jszip` (xuất `.zip`) |
| **Rate Limit & Bảo mật** | Upstash Redis (tùy chọn), mã hóa BYOK AES-256-GCM (`ENCRYPTION_KEY`) |

---

## Cài đặt cục bộ

### Yêu cầu trước

- **Node.js** `>= 20` và `npm`
- **PostgreSQL** (Neon / Supabase / local PostgreSQL) hoặc bỏ trống `DATABASE_URL` để chạy fallback JSON cục bộ trong `./data/`
- Instance của **Private Go Harness** đang chạy (cung cấp `HARNESS_URL` và `HARNESS_HMAC_SECRET`) cho các tác vụ AI tạo/sửa/render trang

### Các bước khởi chạy

```bash
# 1. Cài đặt dependencies (tự động chạy `prisma generate`)
npm install

# 2. Tạo file cấu hình môi trường từ mẫu
cp .env.example .env.local
```

Mở `.env.local` và điền các biến cần thiết theo nhóm trong [`.env.example`](.env.example):

| Nhóm biến | Biến chính | Ghi chú |
| :--- | :--- | :--- |
| **Database** | `DATABASE_URL` | Chuỗi kết nối PostgreSQL; để trống nếu dùng `./data/*.json` |
| **Auth & Security** | `AUTH_SECRET`, `ENCRYPTION_KEY`, `ADMIN_EMAILS`, `DEMO_MODE` | `ENCRYPTION_KEY` là 32 byte base64 để mã hóa key BYOK |
| **Google OAuth** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Tùy chọn để bật nút đăng nhập Google |
| **Core Harness** | `HARNESS_URL`, `HARNESS_HMAC_SECRET` | Bắt buộc để kết nối Private Go Harness Engine |
| **Thanh toán PayOS** | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | Tùy chọn để bật nâng cấp gói bằng VietQR |
| **Thông báo** | `TELEGRAM_BOT_TOKEN`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Gửi thông báo Lead và Magic Link |
| **Domain & Storage** | `NEXT_PUBLIC_APP_URL`, `APP_DOMAIN`, `VERCEL_API_TOKEN`, `R2_*` | Hỗ trợ Custom Domain HTTPS và lưu asset lên R2 |

Sau khi cấu hình `.env.local`:

```bash
# 3. Đồng bộ schema lên PostgreSQL (nếu dùng DATABASE_URL)
npx prisma db push

# 4. Chạy server phát triển ở http://localhost:3000
npm run dev
```

Hoặc build production (ứng dụng cấu hình `output: "standalone"` trong `next.config.mjs`):

```bash
npm run build
```

---

## Cấu trúc mã nguồn

```text
.
├── docs/
│   ├── HUONG_DAN_SU_DUNG.md  # Cẩm nang sử dụng PromptToSite từ A–Z cho người dùng
│   ├── KIEN_TRUC_HE_THONG.md # Giải mã chi tiết kiến trúc, bảo mật & luồng kỹ thuật
│   └── images/               # Ảnh chụp giao diện phục vụ tài liệu
├── prisma/
│   └── schema.prisma         # Lược đồ PostgreSQL (User, Subscription, Project, Lead, BillingOrder...)
├── public/                   # Tài nguyên tĩnh (favicon.ico, icon.svg)
├── scripts/
│   └── import-json.ts        # Script chuyển dữ liệu JSON cũ lên PostgreSQL
├── src/
│   ├── app/                  # Next.js App Router: /, /showcase, /pricing, /login, /projects, /admin, /pay/[token], /s/[slug] & /api/*
│   ├── components/
│   │   ├── admin/            # Bảng điều khiển Admin 4 tab
│   │   ├── auth/             # Giao diện đăng nhập & OAuth/Magic Link
│   │   ├── pay/              # Trang thanh toán công khai /pay/[token]
│   │   ├── pricing/          # Bảng giá & modal thanh toán PayOS VietQR
│   │   ├── showcase/         # Thư viện mẫu & xem trước có bộ lọc danh mục
│   │   └── studio/           # AI ChatPanel, PreviewStage, BlockOutline, HistoryDrawer, Leads, Settings, Publish
│   ├── lib/
│   │   ├── blocks/           # Engine xử lý cấu hình block, v2 patch/migrate & presets mẫu
│   │   ├── store/            # Lớp truy cập dữ liệu (Prisma & fallback store)
│   │   ├── harness-client.ts # Client giao tiếp Private Go Harness ký HMAC-SHA256
│   │   ├── payos.ts          # Tích hợp tạo link/QR & xác thực webhook PayOS
│   │   ├── vercel-domains.ts # Tích hợp gắn & kiểm tra Custom Domain trên Vercel
│   │   └── ...               # Auth, crypto (AES-256-GCM), CRO audit, quota, ratelimit, Telegram
│   └── middleware.ts         # Bảo vệ route, custom domain rewrite & public path allowlist
├── .env.example              # Mẫu biến môi trường đầy đủ
├── Dockerfile                # Multi-stage Docker build (node:20-alpine standalone)
├── next.config.mjs           # Cấu hình Next.js standalone
└── vercel.json               # Cấu hình deploy trên Vercel
```
