"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  ExternalLink,
  Eye,
  Gauge,
  History,
  LayoutTemplate,
  Lock,
  Minus,
  Monitor,
  Pencil,
  Redo2,
  Sparkles,
  Square,
  Undo2,
  X,
} from "lucide-react";
import {
  BLOCK_CATALOG,
  BlockDocumentV2,
  COLOR_THEMES,
  ColorTheme,
  FONT_CATALOG,
  applyThemeFont,
  resolveFontOption,
} from "@/lib/blocks/template-engine";

export type PreviewDevice = "desktop" | "tablet" | "mobile";
export type BrowserOs = "windows" | "macos";

const DEVICE_WIDTH: Record<PreviewDevice, string> = {
  desktop: "100%",
  tablet: "768px",
  mobile: "390px",
};

interface Props {
  hidden: boolean;
  mobileVisible: boolean;
  device: PreviewDevice;
  previewAddress: string;
  publishedUrl?: string;
  blockDoc: BlockDocumentV2;
  selectedThemeId: string;
  croScore: number;
  undoCount: number;
  redoCount: number;
  isEditMode: boolean;
  generating: boolean;
  step: number;
  previewHtml: string;
  iframeRef: React.RefObject<HTMLIFrameElement>;
  onIframeLoad: () => void;
  aiBarBlockId: string | null;
  patchingBlockId: string | null;
  aiBarPrompt: string;
  setAiBarPrompt: (v: string) => void;
  onCloseAiBar: () => void;
  onAiPatchBlock: (blockId: string, prompt: string, action?: string) => Promise<void>;
  onApplyTheme: (theme: ColorTheme) => void;
  onChangeFont: (nextDoc: BlockDocumentV2, fontOpt: ReturnType<typeof resolveFontOption>) => void;
  onOpenTemplates: () => void;
  onOpenCroAudit: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenHistory: () => void;
  onToggleEditMode: () => void;
  onStopGenerate: () => void;
  children?: React.ReactNode;
}

export function PreviewStage({
  hidden,
  mobileVisible,
  device,
  previewAddress,
  publishedUrl,
  blockDoc,
  selectedThemeId,
  croScore,
  undoCount,
  redoCount,
  isEditMode,
  generating,
  step,
  previewHtml,
  iframeRef,
  onIframeLoad,
  aiBarBlockId,
  patchingBlockId,
  aiBarPrompt,
  setAiBarPrompt,
  onCloseAiBar,
  onAiPatchBlock,
  onApplyTheme,
  onChangeFont,
  onOpenTemplates,
  onOpenCroAudit,
  onUndo,
  onRedo,
  onOpenHistory,
  onToggleEditMode,
  onStopGenerate,
  children,
}: Props) {
  const [browserOs, setBrowserOs] = useState<BrowserOs>("windows");
  const [browserName, setBrowserName] = useState("Chrome");

  useEffect(() => {
    try {
      const ua = navigator.userAgent.toLowerCase();
      const navAny = navigator as Navigator & { userAgentData?: { platform?: string } };
      const platform = (navAny.userAgentData?.platform || navigator.platform || ua).toLowerCase();

      if (ua.includes("edg/")) setBrowserName("Edge");
      else if (ua.includes("firefox")) setBrowserName("Firefox");
      else if (ua.includes("safari") && !ua.includes("chrome") && !ua.includes("crios")) setBrowserName("Safari");
      else setBrowserName("Chrome");

      const saved = localStorage.getItem("p2s_preview_os");
      if (saved === "windows" || saved === "macos") {
        setBrowserOs(saved);
        return;
      }
      const isMac = /(macintosh|mac os x|darwin|^mac)/.test(platform) && !platform.includes("win");
      setBrowserOs(isMac ? "macos" : "windows");
    } catch {}
  }, []);

  const switchBrowserOs = (next: BrowserOs) => {
    setBrowserOs(next);
    try {
      localStorage.setItem("p2s_preview_os", next);
    } catch {}
  };

  return (
    <main
      className={`${
        hidden ? "hidden" : `${mobileVisible ? "flex" : "hidden"} lg:flex`
      } flex-1 flex-col min-w-0 relative bg-slate-100/70`}
    >
      {/* Thanh công cụ Studio đặt NGOÀI khung mô phỏng trình duyệt */}
      <div className="bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 flex-shrink-0 z-20">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <span className="hidden sm:block text-[11px] font-semibold text-slate-400">Màu</span>
          <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Màu thương hiệu">
            {COLOR_THEMES.map((theme) => {
              const active = selectedThemeId === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={theme.name}
                  title={theme.name}
                  onClick={() => onApplyTheme(theme)}
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    theme.previewBg
                  } ${active ? "ring-2 ring-offset-2 ring-blue-500" : "ring-1 ring-black/5"}`}
                >
                  {active && <Check className="w-3 h-3 text-white" strokeWidth={3.5} />}
                </button>
              );
            })}
          </div>

          <select
            value={resolveFontOption(blockDoc.theme.fontFamily).id}
            onChange={(e) => {
              const opt = resolveFontOption(e.target.value);
              onChangeFont(applyThemeFont(blockDoc, opt.id), opt);
            }}
            aria-label="Font chữ tiếng Việt"
            title="Font chữ trang"
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-[11px] font-semibold text-slate-700 border border-slate-200/80 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer max-w-[140px] truncate"
          >
            {FONT_CATALOG.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label.split(" (")[0]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenTemplates}
            className="btn-ghost px-2.5 py-1.5 text-xs text-blue-700 bg-blue-50/70 hover:bg-blue-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            title="Chọn từ thư viện 10 mẫu ngành"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Mẫu</span>
          </button>

          <button
            type="button"
            onClick={onOpenCroAudit}
            className={`btn-ghost px-2.5 py-1.5 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              croScore >= 80
                ? "text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                : "text-amber-700 bg-amber-50 hover:bg-amber-100"
            }`}
            title="Chấm điểm chuyển đổi CRO (0–100)"
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>CRO {croScore}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {device === "desktop" && (
            <div
              className="hidden lg:inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/80 mr-1"
              role="group"
              aria-label="Hệ điều hành khung trình duyệt"
            >
              {(
                [
                  { id: "windows", label: "Windows" },
                  { id: "macos", label: "macOS" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchBrowserOs(item.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    browserOs === item.id
                      ? "bg-white text-blue-600 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onUndo}
            disabled={undoCount === 0}
            className="btn-ghost px-2.5 py-1.5 text-xs disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            title="Hoàn tác (Ctrl+Z)"
            aria-label="Hoàn tác"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={redoCount === 0}
            className="btn-ghost px-2.5 py-1.5 text-xs disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            title="Làm lại (Ctrl+Shift+Z)"
            aria-label="Làm lại"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenHistory}
            className="btn-ghost px-2.5 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            title="Xem lịch sử phiên bản"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Lịch sử</span>
          </button>
          <button
            type="button"
            onClick={onToggleEditMode}
            aria-pressed={isEditMode}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              isEditMode
                ? "bg-amber-500 text-white shadow-md ring-4 ring-amber-200/70"
                : "btn-ghost !rounded-xl"
            }`}
            title="Bật để gõ sửa chữ trực tiếp trên trang"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{isEditMode ? "Đang sửa trực tiếp" : "Sửa nhanh"}</span>
          </button>
        </div>
      </div>

      {/* Vùng nền chấm bi chứa khung mô phỏng trình duyệt */}
      <div className="flex-1 min-h-0 flex canvas-dots p-3 md:p-6 relative">
        <div
          className="mx-auto w-full h-full flex flex-col rounded-2xl bg-white shadow-float ring-1 ring-slate-300/60 overflow-hidden transition-[max-width] duration-300 ease-out"
          style={{ maxWidth: DEVICE_WIDTH[device] }}
        >
          {/* Thanh mô phỏng trình duyệt theo HĐH & Thiết bị (Desktop Chrome chỉ hiện trên màn hình lg+ khi device === desktop) */}
          {device === "desktop" ? (
            browserOs === "windows" ? (
              <div className="flex items-center justify-between gap-3 px-3 lg:pl-3 lg:pr-1.5 py-2 lg:py-1.5 bg-slate-50 lg:bg-slate-100 border-b border-slate-200/90 flex-shrink-0 select-none">
                <div className="hidden lg:flex items-center gap-1.5 px-2 py-1 rounded-md bg-white border border-slate-200/70 text-[10px] font-bold text-slate-600 flex-shrink-0">
                  <Monitor className="w-3 h-3 text-blue-600" />
                  <span>{browserName} • Windows</span>
                </div>
                <div className="flex-1 min-w-0 lg:max-w-2xl flex items-center gap-1.5 bg-white ring-1 ring-slate-200 rounded-full px-3 py-1 text-[11px] text-slate-600 font-mono">
                  <Lock className="w-3 h-3 text-emerald-600 flex-shrink-0" />
                  <span className="truncate">{previewAddress}</span>
                  {publishedUrl && (
                    <a
                      href={publishedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Mở trang đã xuất bản trong tab mới"
                      className="ml-auto text-slate-400 hover:text-blue-600 flex-shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <div className="hidden lg:flex items-center flex-shrink-0 text-slate-500" aria-hidden="true">
                  <span className="w-8 h-7 rounded-md hover:bg-slate-200/80 inline-flex items-center justify-center transition">
                    <Minus className="w-3.5 h-3.5" />
                  </span>
                  <span className="w-8 h-7 rounded-md hover:bg-slate-200/80 inline-flex items-center justify-center transition">
                    <Square className="w-3 h-3" />
                  </span>
                  <span className="w-8 h-7 rounded-md hover:bg-rose-500 hover:text-white inline-flex items-center justify-center transition">
                    <X className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 px-3 lg:px-4 py-2 bg-slate-50 border-b border-slate-200/80 flex-shrink-0 select-none">
                <div className="hidden lg:flex items-center gap-1.5 flex-shrink-0" aria-hidden="true">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                </div>
                <div className="flex-1 min-w-0 flex items-center lg:justify-center gap-1.5 bg-white ring-1 ring-slate-200 rounded-full lg:rounded-lg px-3 py-1 text-[11px] text-slate-600 font-mono">
                  <Lock className="w-3 h-3 text-emerald-600 flex-shrink-0" />
                  <span className="truncate">{previewAddress}</span>
                  {publishedUrl && (
                    <a
                      href={publishedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Mở trang đã xuất bản trong tab mới"
                      className="ml-auto lg:ml-0 text-slate-400 hover:text-blue-600 flex-shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <span className="hidden lg:flex items-center gap-1 text-[10px] font-bold text-slate-500 uppercase tracking-wide flex-shrink-0">
                  <Eye className="w-3 h-3" />
                  macOS
                </span>
              </div>
            )
          ) : (
            <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border-b border-slate-200/80 flex-shrink-0 select-none">
              <div className="flex-1 min-w-0 flex items-center gap-1.5 bg-white ring-1 ring-slate-200 rounded-full px-3 py-1 text-[11px] text-slate-600 font-mono">
                <Lock className="w-3 h-3 text-emerald-600 flex-shrink-0" />
                <span className="truncate">{previewAddress}</span>
              </div>
              {publishedUrl && (
                <a
                  href={publishedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Mở trang đã xuất bản trong tab mới"
                  className="p-1 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white flex-shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          {/* Khung nội dung Landing Page */}
          <div className="flex-1 relative min-h-0 bg-white">
            {aiBarBlockId &&
              (() => {
                const activeBlk = blockDoc.blocks.find((b) => b.id === aiBarBlockId);
                const blkLabel = activeBlk ? BLOCK_CATALOG[activeBlk.type]?.label || activeBlk.type : aiBarBlockId;
                const isBusy = patchingBlockId === aiBarBlockId;
                return (
                  <div className="absolute top-3 inset-x-3 mx-auto z-30 max-w-xl bg-white/95 backdrop-blur-md border border-blue-200 rounded-2xl shadow-xl p-3 space-y-2 animate-pop">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                        Sửa khối “{blkLabel}” bằng AI
                        {isBusy && (
                          <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                            Đang cập nhật trực tiếp...
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={onCloseAiBar}
                        aria-label="Đóng thanh sửa AI"
                        className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: "Rút gọn", action: "shorter", prompt: "Rút gọn khối này ngắn hơn 30%" },
                        { label: "Mạnh mẽ hơn", action: "persuasive", prompt: "Viết thuyết phục CRO mạnh mẽ hơn" },
                        { label: "Thêm số liệu", action: "metrics", prompt: "Thêm số liệu định lượng tăng uy tín" },
                        { label: "Tăng khan hiếm", action: "urgent", prompt: "Nhấn mạnh ưu đãi giới hạn hôm nay" },
                      ].map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          disabled={isBusy || generating}
                          onClick={async () => {
                            await onAiPatchBlock(aiBarBlockId, chip.prompt, chip.action);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                    <form
                      className="flex gap-1.5"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const trimmed = aiBarPrompt.trim();
                        if (!trimmed || isBusy || generating) return;
                        await onAiPatchBlock(aiBarBlockId, trimmed);
                        setAiBarPrompt("");
                      }}
                    >
                      <input
                        autoFocus
                        value={aiBarPrompt}
                        onChange={(e) => setAiBarPrompt(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") onCloseAiBar();
                        }}
                        placeholder={`Nhập yêu cầu sửa khối ${blkLabel.toLowerCase()}...`}
                        className="field py-1.5 text-xs flex-1 bg-white"
                      />
                      <button
                        type="submit"
                        disabled={isBusy || generating || !aiBarPrompt.trim()}
                        className="btn-primary px-3 py-1.5 text-xs font-bold disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        {isBusy ? "Đang sửa..." : "Áp dụng"}
                      </button>
                    </form>
                  </div>
                );
              })()}

            <iframe
              ref={iframeRef}
              srcDoc={previewHtml}
              onLoad={onIframeLoad}
              title="Xem trước landing page"
              className="w-full h-full border-0"
              sandbox="allow-scripts allow-forms allow-same-origin"
            />

            {generating && step > 0 && (
              <div className="lg:hidden absolute bottom-4 right-4 z-30 flex items-center gap-2 bg-slate-900/95 text-white px-3 py-2 rounded-full shadow-xl border border-white/15 animate-pop">
                <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                <span className="text-[11px] font-semibold">Đang dựng bước {Math.min(step + 1, 3)}/3</span>
                <button
                  type="button"
                  onClick={onStopGenerate}
                  className="px-2 py-0.5 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  Dừng
                </button>
              </div>
            )}

            {generating && step === 0 && (
              <div className="absolute inset-0 bg-white/85 backdrop-blur-sm p-4 sm:p-8 space-y-6 animate-pop">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 text-white text-xs font-bold shadow-md">
                    <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                    AI đang khởi tạo khung thương hiệu &amp; Hero...
                  </div>
                  <button
                    type="button"
                    onClick={onStopGenerate}
                    className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    Dừng tạo
                  </button>
                </div>
                <div className="space-y-3 pt-4">
                  <div className="h-10 w-3/4 rounded-lg skeleton animate-shimmer" />
                  <div className="h-10 w-1/2 rounded-lg skeleton animate-shimmer" />
                  <div className="h-4 w-2/3 rounded skeleton animate-shimmer mt-4" />
                  <div className="h-4 w-1/2 rounded skeleton animate-shimmer" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-28 rounded-2xl skeleton animate-shimmer" />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {children}
      </div>
    </main>
  );
}
