"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, Check, Coffee, Flower2, GraduationCap, ImagePlus, LayoutTemplate, Loader2, Shirt, Sparkles, Square, Wand2, X } from "lucide-react";
import { PromptToSiteLogo } from "@/components/Logo";
import { OnboardingWizard } from "./OnboardingWizard";

export interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  time: string;
}

export const GENERATION_STEPS = [
  "Định vị thương hiệu & dựng Hero",
  "Thiết kế khối Giá trị & Dịch vụ",
  "Hoàn thiện Bảng giá, Đánh giá & CTA",
];

const SUGGESTIONS = [
  {
    title: "Thẩm mỹ & Spa",
    hint: "Giảm 40%, có form đặt hẹn",
    prompt: "Tạo Landing Page cho Viện Thẩm Mỹ Ban Mai, giảm 40%, có form đặt hẹn",
    icon: Flower2,
    tone: "bg-teal-50 text-teal-600",
  },
  {
    title: "Cà phê rang mộc",
    hint: "Mua 1 tặng 1 tuần ra mắt",
    prompt: "Tạo trang bán cà phê The Mộc rang xay nguyên bản, mua 1 tặng 1",
    icon: Coffee,
    tone: "bg-amber-50 text-amber-700",
  },
  {
    title: "Khóa học AI",
    hint: "Học bổng 50%, kèm 1:1",
    prompt: "Tạo landing page khóa học AI Marketing NextGen, học bổng 50%",
    icon: GraduationCap,
    tone: "bg-indigo-50 text-indigo-600",
  },
  {
    title: "Thời trang nữ",
    hint: "Lụa cao cấp, đổi size 7 ngày",
    prompt: "Tạo trang bộ sưu tập thời trang nữ L'AURA Boutique, giảm 30%",
    icon: Shirt,
    tone: "bg-rose-50 text-rose-600",
  },
];

export interface ChatImageAttachment {
  mimeType: string;
  base64: string;
  previewUrl: string;
  name: string;
}

interface Props {
  messages: ChatMessage[];
  generating: boolean;
  step: number;
  onSend: (prompt: string, imageData?: { mimeType: string; base64: string }) => void;
  onStop?: () => void;
  onOpenTemplates?: () => void;
}

export function ChatPanel({ messages, generating, step, onSend, onStop, onOpenTemplates }: Props) {
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<ChatImageAttachment | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [showWizard, setShowWizard] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const skipped = localStorage.getItem("p2s_onboarding_skipped");
      if (!skipped && messages.length <= 1) setShowWizard(true);
    } catch {}
  }, [messages.length]);

  const dismissWizard = () => {
    setShowWizard(false);
    try {
      localStorage.setItem("p2s_onboarding_skipped", "1");
    } catch {}
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, generating, step]);

  const handlePickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAttachError(null);
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setAttachError("Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setAttachError("Ảnh tối đa 3MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
      setAttachment({ mimeType: file.type, base64, previewUrl: dataUrl, name: file.name });
    };
    reader.readAsDataURL(file);
  };

  const submit = (value: string) => {
    const v = value.trim();
    if ((!v && !attachment) || generating) return;
    const finalPrompt = v || `Tạo Landing Page bán hàng từ ảnh sản phẩm (${attachment?.name || "ảnh đính kèm"})`;
    onSend(finalPrompt, attachment ? { mimeType: attachment.mimeType, base64: attachment.base64 } : undefined);
    setInput("");
    setAttachment(null);
    setAttachError(null);
  };

  const showQuickStarters = messages.length <= 1 && !generating && !showWizard;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto bg-slate-50/60 px-4 pt-4 pb-4 space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-2.5 animate-fade-up ${m.role === "user" ? "flex-row-reverse" : ""}`}>
            {m.role === "assistant" && <PromptToSiteLogo className="w-7 h-7 mt-0.5 flex-shrink-0" />}
            <div className={`max-w-[86%] flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
              <div
                className={`px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line ${
                  m.role === "user"
                    ? "rounded-2xl rounded-tr-md bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-glow"
                    : "rounded-2xl rounded-tl-md bg-white text-slate-700 border border-slate-200/80 shadow-sm"
                }`}
              >
                {m.text}
              </div>
              <span className="text-[10px] text-slate-400 mt-1 px-1">{m.time}</span>
            </div>
          </div>
        ))}

        {showQuickStarters && (
          <div className="pl-9 space-y-2.5 animate-fade-up">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Chọn nhanh theo ngành</p>
            <div className="grid grid-cols-2 gap-2">
              {SUGGESTIONS.map(({ title, hint, prompt, icon: Icon, tone }) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => submit(prompt)}
                  disabled={generating}
                  className="group flex items-center gap-2.5 p-2.5 rounded-xl bg-white ring-1 ring-slate-200/90 text-left transition hover:ring-blue-500 hover:shadow-soft disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${tone}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-slate-800 truncate">{title}</span>
                    <span className="block text-[10px] text-slate-400 truncate">{hint}</span>
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowWizard(true)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-50/70 hover:bg-indigo-50 border border-indigo-200/70 text-[11px] font-semibold text-indigo-700 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <span className="inline-flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5" />
                Chưa biết viết mô tả? Mở Trình tạo 3 bước
              </span>
              <span className="text-indigo-500 font-bold">Mở →</span>
            </button>
          </div>
        )}

        {showWizard && !generating && (
          <OnboardingWizard
            disabled={generating}
            onSkip={dismissWizard}
            onComplete={(generatedPrompt) => {
              dismissWizard();
              submit(generatedPrompt);
            }}
          />
        )}

        {generating && (
          <div className="flex gap-2.5 animate-fade-up">
            <PromptToSiteLogo className="w-7 h-7 mt-0.5 flex-shrink-0" />
            <div className="rounded-2xl rounded-tl-md bg-white px-4 py-3 space-y-2.5 min-w-[250px] border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wide">AI đang dựng trực tiếp</span>
                {onStop && (
                  <button
                    type="button"
                    onClick={onStop}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-50 hover:bg-rose-50 text-rose-600 border border-rose-200 text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" />
                    Dừng
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {GENERATION_STEPS.map((label, i) => {
                  const done = i < step;
                  const active = i === step;
                  return (
                    <div key={label} className={`flex items-center gap-2 text-xs transition ${done || active ? "text-slate-800" : "text-slate-400"}`}>
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 ${
                          done ? "bg-emerald-500 text-white" : active ? "bg-blue-100 text-blue-600" : "bg-slate-200"
                        }`}
                      >
                        {done ? <Check className="w-2.5 h-2.5" strokeWidth={3} /> : active ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                      </span>
                      <span className={active ? "font-semibold" : ""}>{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="px-3.5 pb-3.5 pt-2.5 border-t border-slate-200/80 space-y-2.5 bg-white shadow-[0_-6px_20px_-12px_rgba(15,23,42,0.12)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            Nhập yêu cầu cho AI
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowWizard((v) => !v)}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                showWizard
                  ? "bg-indigo-600 text-white"
                  : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
              }`}
            >
              <Wand2 className="w-3 h-3" />
              Tạo 3 bước
            </button>
            {onOpenTemplates && (
              <button
                type="button"
                onClick={onOpenTemplates}
                className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[11px] font-bold text-blue-700 inline-flex items-center gap-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <LayoutTemplate className="w-3 h-3" />
                Kho 10 mẫu
              </button>
            )}
          </div>
        </div>

        {attachment && (
          <div className="flex items-center gap-2 p-2 rounded-xl bg-blue-50/70 border border-blue-200">
            <img src={attachment.previewUrl} alt={attachment.name} className="w-10 h-10 rounded-lg object-cover border border-white shadow-sm" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-slate-800 truncate">{attachment.name}</p>
              <p className="text-[10px] text-blue-700">AI Vision sẽ đọc ảnh để dựng trang</p>
            </div>
            <button
              type="button"
              onClick={() => setAttachment(null)}
              aria-label="Xóa ảnh đính kèm"
              className="p-1 rounded-lg text-slate-500 hover:bg-white hover:text-rose-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {attachError && <p className="text-[11px] font-semibold text-rose-600">{attachError}</p>}

        <div className="rounded-2xl border-2 border-slate-200 focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-500/10 bg-white transition">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handlePickImage}
          />
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit(input);
              }
            }}
            rows={2}
            maxLength={1000}
            placeholder="Gõ mô tả sản phẩm, ưu đãi hoặc yêu cầu chỉnh sửa trang..."
            className="w-full px-3.5 pt-2.5 pb-1 bg-transparent text-[13px] text-slate-800 placeholder:text-slate-400 leading-relaxed resize-none focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2 px-2.5 pb-2 pt-1">
            <span className="text-[10px] text-slate-400">Enter gửi • Shift + Enter xuống dòng</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={generating}
                onClick={() => fileRef.current?.click()}
                title="Đính kèm ảnh sản phẩm / tờ rơi (AI Vision)"
                aria-label="Đính kèm ảnh sản phẩm"
                className="w-8 h-8 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-600 inline-flex items-center justify-center transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <ImagePlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => submit(input)}
                disabled={generating || (!input.trim() && !attachment)}
                aria-label="Tạo trang"
                className="btn-primary px-3 h-8 text-xs"
              >
                {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowUp className="w-3.5 h-3.5" strokeWidth={2.5} />}
                <span>Gửi</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
