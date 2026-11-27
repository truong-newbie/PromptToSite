"use client";

import React, { useEffect, useState } from "react";
import { Check, LayoutTemplate, Sparkles, X } from "lucide-react";
import {
  SHOWCASE_TEMPLATES,
  TemplateCategory,
  TemplatePresetItem,
} from "@/lib/blocks/template-engine";

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (preset: TemplatePresetItem) => void;
}

const CATEGORIES: { id: "all" | TemplateCategory; label: string }[] = [
  { id: "all", label: "Tất cả (10)" },
  { id: "beauty", label: "Thẩm mỹ & Y tế" },
  { id: "fnb-retail", label: "F&B & Bán lẻ" },
  { id: "education-event", label: "Giáo dục & Sự kiện" },
  { id: "b2b-realestate", label: "BĐS & Doanh nghiệp" },
];

export function TemplateGalleryModal({ open, onClose, onSelect }: Props) {
  const [category, setCategory] = useState<"all" | TemplateCategory>("all");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const items =
    category === "all"
      ? SHOWCASE_TEMPLATES
      : SHOWCASE_TEMPLATES.filter((t) => t.category === category);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Thư viện 10 mẫu Landing Page theo ngành"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-pop flex flex-col max-h-[88vh]"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
              <LayoutTemplate className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-slate-900 truncate">
                Thư viện Mẫu Ngành Chuẩn Chuyển Đổi
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                Chọn 1 mẫu để áp dụng ngay vào dự án (giữ nguyên Pixel &amp; Zalo của bạn)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thư viện mẫu"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-3 border-b border-slate-100 bg-slate-50/70 flex gap-2 overflow-x-auto flex-shrink-0">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                category === c.id
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-white text-slate-600 border border-slate-200 hover:border-slate-300"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((preset) => (
            <div
              key={preset.id}
              className="group rounded-2xl border border-slate-200 hover:border-blue-500 bg-white overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition"
            >
              <div>
                <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                  <img
                    src={preset.config.heroImage}
                    alt={preset.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-slate-900/80 text-white text-[10px] font-bold">
                      {preset.categoryLabel}
                    </span>
                  </div>
                  <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-white/95 text-blue-700 text-[10px] font-extrabold shadow-xs inline-flex items-center gap-1">
                    <Sparkles className="w-2.5 h-2.5" />
                    {preset.badge}
                  </span>
                </div>

                <div className="p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-extrabold text-slate-900 truncate">{preset.name}</h4>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <span
                        className="w-3 h-3 rounded-full ring-1 ring-black/10"
                        style={{ backgroundColor: preset.config.primaryColorHex }}
                      />
                      <span
                        className="w-3 h-3 rounded-full ring-1 ring-black/10"
                        style={{ backgroundColor: preset.config.accentColorHex }}
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2">
                    {preset.description}
                  </p>
                </div>
              </div>

              <div className="px-3.5 pb-3.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelect(preset);
                    onClose();
                  }}
                  className="w-full min-h-[38px] py-2 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <Check className="w-3.5 h-3.5" />
                  Áp dụng mẫu này
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
