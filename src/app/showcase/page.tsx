import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PromptToSiteLogo } from "@/components/Logo";
import { PageActionsBar } from "@/components/PageActionsBar";
import { TemplateGalleryClient } from "@/components/showcase/TemplateGalleryClient";
import { INDUSTRY_TEMPLATES, buildTemplatePayload, renderTemplateHtml } from "@/lib/templates/catalog";
import { SITE_ORIGIN, getShowcaseMarkdown } from "@/lib/site-origin";
import {
  ArrowRight,
  Bell,
  Check,
  Code2,
  CreditCard,
  Globe,
  Layers,
  MousePointerClick,
  Server,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from "lucide-react";

const JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "PromptToSite",
    url: SITE_ORIGIN,
    logo: `${SITE_ORIGIN}/icon.svg`,
  },
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "PromptToSite",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: SITE_ORIGIN,
    description:
      "Nền tảng SaaS AI tạo và xuất bản Landing Page bán hàng chuẩn chuyển đổi (giao diện & nội dung) kèm CRM thu thập khách hàng, Webhook, MCP và Custom Domain SSL.",
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "VND",
      lowPrice: "0",
      highPrice: "1299000",
      offerCount: "4",
    },
  },
];

export const metadata: Metadata = {
  title: "Kho 10 Mẫu Ngành & Giới Thiệu Sản Phẩm | PromptToSite",
  description:
    "Khám phá kho 10 mẫu Landing Page chuẩn chuyển đổi Việt Nam do AI dựng sẵn giao diện và nội dung trong 30 giây kèm CRM & PayOS VietQR.",
  alternates: {
    canonical: "/showcase",
    types: {
      "text/markdown": "/showcase.md",
    },
  },
  openGraph: {
    title: "Kho 10 Mẫu Ngành & Giới Thiệu Sản Phẩm | PromptToSite",
    description:
      "Xem trước 10 mẫu Landing Page chuyên ngành (Spa, Nha khoa, Giáo dục, F&B, Bất động sản...) kèm AI tự viết nội dung và báo đơn trực tuyến.",
    url: `${SITE_ORIGIN}/showcase`,
    type: "website",
    locale: "vi_VN",
    siteName: "PromptToSite",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "PromptToSite Showcase" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kho 10 Mẫu Ngành | PromptToSite",
    description: "Xem trước 10 mẫu Landing Page AI chuẩn chuyển đổi Việt Nam.",
    images: ["/opengraph-image"],
  },
};

export default async function ShowcasePage() {
  const markdownText = getShowcaseMarkdown(SITE_ORIGIN);
  const templateCards = await Promise.all(
    INDUSTRY_TEMPLATES.map(async (t) => {
      const { config } = buildTemplatePayload(t);
      const html = await renderTemplateHtml(t).catch(() => "");
      return {
        slug: t.slug,
        title: t.title,
        category: t.category,
        tagline: t.tagline,
        badge: t.badge,
        highlightMetrics: t.highlightMetrics,
        primaryColor: config.primaryColorHex,
        accentColor: config.accentColorHex,
        heroImage: config.heroImage,
        previewHtml: html,
      };
    })
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans antialiased overflow-x-hidden selection:bg-blue-600 selection:text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />

      {/* ============================ HEADER ============================ */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 min-w-0 min-h-[44px] group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl"
          >
            <PromptToSiteLogo className="w-9 h-9 flex-shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-900 tracking-tight text-base sm:text-lg group-hover:text-blue-600 transition">
                  Prompt<span className="text-blue-600">ToSite</span>
                </span>
                <span className="hidden sm:inline-flex text-[10px] bg-blue-50 text-blue-700 font-bold px-2 py-0.5 rounded-full border border-blue-200">
                  AI Builder &amp; CRM
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden md:block truncate">
                Tạo trang bán hàng từ câu lệnh trong 30 giây
              </p>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold text-slate-600 whitespace-nowrap" aria-label="Điều hướng chính">
            <a href="#templates" className="hover:text-blue-600 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md px-1 py-1">
              Kho mẫu
            </a>
            <a href="#features" className="hover:text-blue-600 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md px-1 py-1">
              Tính năng
            </a>
            <a href="#workflow" className="hover:text-blue-600 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md px-1 py-1">
              Quy trình
            </a>
            <Link href="/pricing" className="hover:text-blue-600 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md px-1 py-1">
              Bảng giá
            </Link>
            <Link href="/login" className="hover:text-blue-600 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md px-1 py-1">
              Đăng nhập
            </Link>
          </nav>

          <div className="flex items-center gap-2 flex-shrink-0">
            <Link
              href="/pricing"
              className="lg:hidden inline-flex items-center justify-center min-h-[40px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition"
            >
              Bảng giá
            </Link>
            <Link
              href="/studio"
              className="btn-primary min-h-[42px] px-3.5 sm:px-4 py-2 text-xs font-extrabold whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              <span className="sm:hidden">Mở Studio</span>
              <span className="hidden sm:inline">Vào Web Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* ============================ HERO SECTION ============================ */}
        <section className="relative overflow-hidden pt-12 pb-16 sm:pt-16 sm:pb-24 bg-gradient-to-b from-white via-blue-50/35 to-slate-50">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-blue-200/90 shadow-sm text-blue-700 text-xs font-bold">
              <Zap className="w-3.5 h-3.5 text-blue-600" />
              <span>Block Engine 9 khối × 2–3 biến thể • Tích hợp CRM &amp; PayOS</span>
            </div>

            <h1 className="text-3xl sm:text-5xl md:text-6xl font-black text-slate-950 tracking-tight leading-[1.14] max-w-4xl mx-auto">
              Biến mô tả thành{" "}
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600">
                Landing Page bán hàng
              </span>{" "}
              trong 30 giây
            </h1>

            <p className="text-sm sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
              Không cần biết lập trình hay thuê ngoài tốn kém. Nhập mô tả sản phẩm để dựng trang chuẩn chuyển đổi, sửa trực tiếp từng dòng chữ và hình ảnh, nhận thông báo đơn qua Telegram và gắn tên miền riêng tự động.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/studio"
                className="btn-primary w-full sm:w-auto min-h-[48px] px-7 py-3.5 text-sm font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Tạo trang miễn phí ngay</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/pricing"
                className="btn-ghost w-full sm:w-auto min-h-[48px] px-7 py-3.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <span>Xem bảng giá (từ 0đ)</span>
              </Link>
            </div>

            <div className="pt-1">
              <PageActionsBar
                mdPath="/index.md"
                canonicalUrl={`${SITE_ORIGIN}/`}
                title="PromptToSite — Tạo Landing Page AI & CRM"
                markdownText={markdownText}
              />
            </div>

            {/* Minh họa trực quan giao diện Web Studio thật */}
            <div className="pt-8 max-w-5xl mx-auto text-left">
              <div className="rounded-3xl bg-white border border-slate-200/90 shadow-xl overflow-hidden">
                <div className="bg-slate-100/90 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  </div>
                  <span className="text-[11px] font-mono text-slate-600 truncate">
                    prompt-to-site-ruby.vercel.app — Studio &amp; Live Preview
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    <Check className="w-3 h-3" /> 9 Khối Sẵn Sàng
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12">
                  {/* Cột trái: Chat AI + 9 khối */}
                  <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-slate-200 p-4 sm:p-5 bg-slate-50/60 space-y-4">
                    <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white p-3.5 text-xs leading-relaxed shadow-sm">
                      “Tạo Landing Page cho Viện Thẩm Mỹ Ban Mai, ưu đãi 40%, có form đặt lịch &amp; bảng giá 3 gói”
                    </div>
                    <div className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-2">
                      <p className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-blue-600" />
                        <span>Cấu trúc 9 khối vừa tạo</span>
                      </p>
                      <div className="grid grid-cols-3 gap-1.5 text-[10px] font-semibold text-slate-600">
                        {["Urgency", "Navbar", "Hero", "Social Proof", "Features", "Pricing", "Reviews", "FAQ", "Order Form"].map((b) => (
                          <div key={b} className="rounded-lg bg-slate-50 border border-slate-200 px-2 py-1 text-center truncate">
                            {b}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center gap-2 text-[11px] text-emerald-800 font-semibold">
                      <Bell className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                      <span>Vừa lưu Lead mới từ trang &amp; báo về Telegram</span>
                    </div>
                  </div>

                  {/* Cột phải: Live Preview */}
                  <div className="md:col-span-7 p-5 sm:p-6 bg-white space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <span className="text-xs font-extrabold text-slate-900">Viện Thẩm Mỹ Ban Mai</span>
                      <span className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
                        Đang bật Sửa nhanh
                      </span>
                    </div>
                    <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-white p-5 space-y-2.5">
                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider bg-blue-500/20 text-blue-200 px-2.5 py-0.5 rounded-full">
                        Giảm 40% tuần khai trương
                      </span>
                      <p className="text-base sm:text-lg font-extrabold leading-snug">
                        Chăm sóc da chuyên sâu chuẩn y khoa — Hiệu quả ngay buổi đầu
                      </p>
                      <p className="text-xs text-slate-300">
                        Click trực tiếp vào bất kỳ chữ hoặc ảnh nào để sửa ngay, không làm vỡ layout trên điện thoại.
                      </p>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 text-center">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <p className="text-xs font-extrabold text-slate-900">5 Ngành mẫu</p>
                        <p className="text-[10px] text-slate-500">Spa, F&amp;B, Khóa học...</p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <p className="text-xs font-extrabold text-slate-900">6 Bảng màu</p>
                        <p className="text-[10px] text-slate-500">Đổi màu toàn trang 1-click</p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <p className="text-xs font-extrabold text-slate-900">ZIP / R2 / SSL</p>
                        <p className="text-[10px] text-slate-500">Xuất bản hoặc tải về</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================ KHO TEMPLATE 6 NGÀNH ============================ */}
        <TemplateGalleryClient templates={templateCards} />

        {/* ============================ FEATURES SECTION ============================ */}
        <section id="features" className="py-16 sm:py-20 bg-white border-y border-slate-200/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <p className="text-xs uppercase tracking-widest font-extrabold text-blue-600">
                Tính năng cốt lõi
              </p>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900">
                Mọi thứ bạn cần để ra mắt trang bán hàng và thu khách
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <article className="p-6 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3 hover:border-blue-300 hover:bg-white transition">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                  <Layers className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Kho 9 khối đa biến thể chuẩn AIDA</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Mỗi khối có 2–3 biến thể bố cục kèm 5 preset ngành (Spa, Cà phê, Khóa học, Thời trang, Doanh nghiệp). Bật/tắt và kéo đổi thứ tự không bao giờ vỡ khung mobile.
                </p>
              </article>

              <article className="p-6 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3 hover:border-blue-300 hover:bg-white transition">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
                  <MousePointerClick className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Hybrid Editor: Sửa tay &amp; AI từng khối</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Click trực tiếp lên tiêu đề, bảng giá hoặc ảnh để chỉnh sửa tại chỗ, hoặc ra lệnh cho AI viết lại riêng một khối. Hỗ trợ Undo/Redo và khôi phục lịch sử phiên bản.
                </p>
              </article>

              <article className="p-6 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3 hover:border-blue-300 hover:bg-white transition">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                  <Bell className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">CRM Leads, Telegram, Email &amp; Webhook</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Quản lý trạng thái tư vấn, xuất file Excel CSV chuẩn UTF-8 tiếng Việt, đồng thời bắn thông báo tức thì qua Telegram, Email Resend hoặc Webhook HMAC về hệ thống riêng.
                </p>
              </article>

              <article className="p-6 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3 hover:border-blue-300 hover:bg-white transition">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
                  <Code2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Cổng MCP JSON-RPC &amp; Go Harness</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Tạo API token riêng (<code className="text-[11px] bg-white px-1.5 py-0.5 rounded border border-slate-200">p2s_...</code>) để Claude Desktop, ChatGPT hoặc Cursor gọi công cụ sửa khối và xuất bản tự động qua Go Native Harness đa-tenant.
                </p>
              </article>

              <article className="p-6 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3 hover:border-blue-300 hover:bg-white transition">
                <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center border border-cyan-100">
                  <Globe className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Cloudflare R2, Custom Domain &amp; Tải ZIP</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Tái xuất bản giữ nguyên đường dẫn cũ (tránh gãy link chạy quảng cáo), gắn tên miền riêng với SSL Caddy tự động hoặc tải trọn bộ mã nguồn HTML sạch dưới dạng .zip.
                </p>
              </article>

              <article className="p-6 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3 hover:border-blue-300 hover:bg-white transition">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">BYOK linh hoạt &amp; Tuân thủ BVDLCN</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Dùng lượt AI hệ thống theo gói hoặc tự gắn khóa Gemini/OpenAI của bạn không giới hạn. Hỗ trợ kiểm duyệt nội dung trước xuất bản, đồng ý thu thập dữ liệu và thanh toán PayOS VietQR.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* ============================ WORKFLOW & COMPARISON ============================ */}
        <section id="workflow" className="py-16 sm:py-20 bg-slate-50">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="text-center space-y-2">
              <p className="text-xs uppercase tracking-widest font-extrabold text-blue-600">
                So sánh nhanh
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Vì sao đội ngũ bán hàng chọn PromptToSite?
              </h2>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-xs sm:text-sm text-left border-collapse">
                <thead className="bg-slate-100/90 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-4">Tiêu chí</th>
                    <th className="p-4 text-slate-700">Thuê ngoài / Agency</th>
                    <th className="p-4 text-slate-700">Kéo thả tự do</th>
                    <th className="p-4 text-blue-700 bg-blue-50/80 border-l border-blue-200">PromptToSite</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600">
                  <tr>
                    <td className="p-4 font-bold text-slate-900">Thời gian có trang đầu tiên</td>
                    <td className="p-4">2 – 4 tuần</td>
                    <td className="p-4">Vài ngày căn chỉnh pixel</td>
                    <td className="p-4 font-bold text-emerald-700 bg-blue-50/40 border-l border-blue-200">
                      ~30 giây từ câu lệnh
                    </td>
                  </tr>
                  <tr>
                    <td className="p-4 font-bold text-slate-900">Chi phí khởi điểm</td>
                    <td className="p-4">5 – 15 triệu / trang</td>
                    <td className="p-4">Gói năm ràng buộc</td>
                    <td className="p-4 font-bold text-emerald-700 bg-blue-50/40 border-l border-blue-200">
                      0đ dùng thử (Gói tháng từ 199k)
                    </td>
                  </tr>
                  <tr>
                    <td className="p-4 font-bold text-slate-900">Cập nhật giá khi chạy Ads</td>
                    <td className="p-4">Chờ kỹ thuật hỗ trợ</td>
                    <td className="p-4">Dễ lệch bố cục mobile</td>
                    <td className="p-4 font-bold text-emerald-700 bg-blue-50/40 border-l border-blue-200">
                      Click-to-Edit &amp; giữ nguyên URL cũ
                    </td>
                  </tr>
                  <tr>
                    <td className="p-4 font-bold text-slate-900">Quyền sở hữu &amp; kết nối AI</td>
                    <td className="p-4">Phụ thuộc nhà cung cấp</td>
                    <td className="p-4">
                      <span className="inline-flex items-center gap-1.5 text-rose-600 font-medium">
                        <X className="w-4 h-4 flex-shrink-0" />
                        <span>Khóa nền tảng</span>
                      </span>
                    </td>
                    <td className="p-4 font-bold text-emerald-700 bg-blue-50/40 border-l border-blue-200">
                      Tải ZIP sạch, BYOK &amp; MCP mở
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ============================ CTA FOOTER BANNER ============================ */}
        <section className="py-16 sm:py-20 bg-white border-t border-slate-200">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto border border-blue-100">
              <Server className="w-6 h-6" />
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-slate-950">
              Sẵn sàng tạo Landing Page đầu tiên của bạn?
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Bắt đầu với gói Free Trial 0đ hoặc nâng cấp bất cứ lúc nào qua PayOS VietQR khi chiến dịch tăng trưởng.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/studio"
                className="btn-primary w-full sm:w-auto min-h-[48px] px-8 py-3.5 text-sm font-extrabold"
              >
                <span>Bắt đầu ngay trong Web Studio</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/pricing"
                className="btn-ghost w-full sm:w-auto min-h-[48px] px-7 py-3.5 text-sm"
              >
                <CreditCard className="w-4 h-4 text-slate-500" />
                <span>So sánh 4 gói dịch vụ</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="py-8 bg-slate-50 border-t border-slate-200 px-4 sm:px-6 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 PromptToSite. Nền tảng tạo Landing Page AI kèm CRM bán hàng.</p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/pricing" className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-2 hover:text-slate-900 transition">Bảng giá</Link>
            <Link href="/login" className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-2 hover:text-slate-900 transition">Đăng nhập</Link>
            <a href="/llms.txt" className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-2 hover:text-slate-900 transition">llms.txt</a>
            <a href="/sitemap.xml" className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-2 hover:text-slate-900 transition">Sitemap</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
