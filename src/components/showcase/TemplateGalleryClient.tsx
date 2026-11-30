"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, Loader2, Monitor, Smartphone, Sparkles, X } from "lucide-react";

export interface ShowcaseTemplateCard {
  slug: string;
  title: string;
  category: string;
  tagline: string;
  badge: string;
  highlightMetrics: string;
  primaryColor: string;
  accentColor: string;
  heroImage: string;
  previewHtml: string;
}

interface Props {
  templates: ShowcaseTemplateCard[];
}

export function TemplateGalleryClient({ templates }: Props) {
  const router = useRouter();
  const [category, setCategory] = useState<string>("Tất cả");
  const [previewItem, setPreviewItem] = useState<ShowcaseTemplateCard | null>(null);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [cloningSlug, setCloningSlug] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const categories = useMemo(
    () => ["Tất cả", ...Array.from(new Set(templates.map((t) => t.category)))],
    [templates]
  );

  const filtered = useMemo(
    () => (category === "Tất cả" ? templates : templates.filter((t) => t.category === category)),
    [templates, category]
  );

  const handleUseTemplate = async (slug: string) => {
    setErrorMsg(null);
    setCloningSlug(slug);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateSlug: slug }),
      });
      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/showcase?use=${slug}`)}`);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Không thể tạo dự án từ mẫu này.");
        return;
      }
      if (data.project?.id) {
        router.push(`/?project=${encodeURIComponent(data.project.id)}`);
      }
    } catch {
      setErrorMsg("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setCloningSlug(null);
    }
  };

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const useSlug = sp.get("use");
    if (useSlug && templates.some((t) => t.slug === useSlug)) {
      void handleUseTemplate(useSlug);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!previewItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewItem(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewItem]);

  return (
    <section id="templates" className="py-16 sm:py-20 bg-white border-y border-slate-200/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Kho mẫu 1 chạm theo ngành Việt Nam</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-950 tracking-tight">
            Chọn mẫu sẵn — sửa chữ &amp; xuất bản trong 30 giây
          </h2>
          <p className="text-sm sm:text-base text-slate-600">
            {templates.length} bộ bố cục đã tối ưu sẵn kịch bản chốt đơn AIDA, bảng giá, đánh giá và form thu lead cho từng lĩnh vực.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                category === cat
                  ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="max-w-xl mx-auto rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 text-center">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((t) => (
            <div
              key={t.slug}
              className="group rounded-2xl bg-white border border-slate-200/90 shadow-soft hover:shadow-xl hover:border-blue-300 transition overflow-hidden flex flex-col"
            >
              <div className="relative h-44 bg-slate-100 overflow-hidden">
                <img
                  src={t.heroImage}
                  alt={t.title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="px-2.5 py-1 rounded-full bg-white/95 text-slate-800 text-[10px] font-extrabold shadow-sm">
                    {t.category}
                  </span>
                  <span
                    className="px-2.5 py-1 rounded-full text-white text-[10px] font-bold shadow-sm"
                    style={{ backgroundColor: t.primaryColor }}
                  >
                    {t.badge}
                  </span>
                </div>
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <p className="text-[11px] font-semibold text-emerald-300">{t.highlightMetrics}</p>
                  <h3 className="font-extrabold text-sm leading-snug line-clamp-1">{t.title}</h3>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <p className="text-xs text-slate-600 leading-relaxed">{t.tagline}</p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewDevice("desktop");
                      setPreviewItem(t);
                    }}
                    className="btn-ghost flex-1 min-h-[40px] px-3 py-2 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Xem trước
                  </button>
                  <button
                    type="button"
                    disabled={cloningSlug !== null}
                    onClick={() => void handleUseTemplate(t.slug)}
                    className="btn-primary flex-1 min-h-[40px] px-3 py-2 text-xs font-extrabold disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    {cloningSlug === t.slug ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <span>Dùng mẫu này</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Xem trước mẫu ${previewItem.title}`}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="w-full max-w-5xl h-[88vh] bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-2 sm:gap-3 bg-slate-50 flex-shrink-0">
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">{previewItem.title}</p>
                <p className="hidden sm:block text-[11px] text-slate-500 truncate">{previewItem.tagline}</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <div
                  className="hidden sm:inline-flex items-center bg-white p-0.5 rounded-xl border border-slate-200"
                  role="group"
                  aria-label="Kích thước xem trước mẫu"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewDevice("desktop")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      previewDevice === "desktop" ? "bg-blue-600 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Máy tính</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice("mobile")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      previewDevice === "mobile" ? "bg-blue-600 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Điện thoại</span>
                  </button>
                </div>
                <button
                  type="button"
                  disabled={cloningSlug !== null}
                  onClick={() => void handleUseTemplate(previewItem.slug)}
                  className="btn-primary min-h-[38px] px-3.5 sm:px-4 py-1.5 text-xs font-extrabold whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  {cloningSlug === previewItem.slug ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <>
                      <span>Dùng mẫu này</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Đóng xem trước"
                  className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className={`flex-1 min-h-0 flex justify-center ${previewDevice === "mobile" ? "bg-slate-100 canvas-dots p-3 sm:p-5 overflow-hidden" : "bg-white"}`}>
              {previewItem.previewHtml ? (
                <iframe
                  title={previewItem.title}
                  srcDoc={previewItem.previewHtml}
                  sandbox="allow-scripts allow-forms"
                  className={`h-full bg-white border-0 transition-all duration-300 ${
                    previewDevice === "mobile"
                      ? "w-full max-w-[390px] rounded-2xl shadow-xl ring-1 ring-slate-300/80"
                      : "w-full"
                  }`}
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3 bg-slate-50">
                  <p className="text-sm font-bold text-slate-800">Không tải được bản xem trước trực tiếp lúc này.</p>
                  <p className="text-xs text-slate-500 max-w-md">
                    Bạn có thể bấm “Dùng mẫu này” để tạo dự án và xem đầy đủ giao diện trực tiếp bên trong Web Studio.
                  </p>
                  <button
                    type="button"
                    disabled={cloningSlug !== null}
                    onClick={() => void handleUseTemplate(previewItem.slug)}
                    className="btn-primary px-4 py-2 text-xs font-extrabold"
                  >
                    Dùng mẫu này ngay
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
