"use client";

import React, { useEffect } from "react";
import { ArrowRight, CheckCircle2, CircleAlert, Gauge, X } from "lucide-react";
import { CroAuditResult } from "@/lib/cro-audit";

interface Props {
  open: boolean;
  result: CroAuditResult;
  onClose: () => void;
  onJumpTab: (tab: "blocks" | "settings") => void;
}

export function CroAuditModal({ open, result, onClose, onJumpTab }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const tone =
    result.score >= 80
      ? { badge: "bg-emerald-50 text-emerald-700 border-emerald-200", bar: "bg-emerald-500", label: "Sẵn sàng chạy Ads" }
      : result.score >= 55
      ? { badge: "bg-amber-50 text-amber-800 border-amber-200", bar: "bg-amber-500", label: "Khá — nên tối ưu thêm" }
      : { badge: "bg-rose-50 text-rose-700 border-rose-200", bar: "bg-rose-500", label: "Cần bổ sung trước khi chạy Ads" };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Kiểm tra điểm chuyển đổi CRO"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-pop flex flex-col max-h-[86vh]"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Gauge className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Chấm điểm Chuyển đổi (CRO Audit)</h3>
              <p className="text-[11px] text-slate-500">8 tiêu chí thực chiến giúp tăng tỷ lệ ra đơn trên Landing Page</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-2xl font-black text-slate-900">
                {result.score}<span className="text-sm font-semibold text-slate-400">/100 điểm</span>
              </span>
              <span className={`px-3 py-1 rounded-full text-xs font-bold border ${tone.badge}`}>
                {tone.label}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
              <div className={`h-full transition-all duration-300 ${tone.bar}`} style={{ width: `${result.score}%` }} />
            </div>
          </div>

          <div className="space-y-2">
            {result.items.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl border p-3.5 flex items-start justify-between gap-3 ${
                  item.passed ? "bg-white border-slate-200/80" : "bg-amber-50/40 border-amber-200"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {item.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                  ) : (
                    <CircleAlert className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">
                      {item.label}{" "}
                      <span className="text-[10px] font-semibold text-slate-400">(+{item.points}đ)</span>
                    </p>
                    {!item.passed && <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">{item.hint}</p>}
                  </div>
                </div>
                {!item.passed && item.actionTab && (
                  <button
                    type="button"
                    onClick={() => {
                      onJumpTab(item.actionTab!);
                      onClose();
                    }}
                    className="flex-shrink-0 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-blue-600 text-white text-[11px] font-bold inline-flex items-center gap-1 transition"
                  >
                    <span>Sửa</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
