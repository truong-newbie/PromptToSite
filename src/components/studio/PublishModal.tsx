"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy, Download, ExternalLink, Loader2, Megaphone, QrCode, Sparkles, TriangleAlert, X } from "lucide-react";

export type PublishState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; url: string; fallbackUrl?: string; customDomain?: string; updatedExisting?: boolean };

interface MarketingPost {
  channel: string;
  utmUrl: string;
  title: string;
  content: string;
}

interface Props {
  state: PublishState;
  brandName?: string;
  headline?: string;
  discountText?: string;
  onClose: () => void;
  onExportZip: () => void;
  onCreateNewUrl?: () => void;
}

export function PublishModal({ state, brandName, headline, discountText, onClose, onExportZip, onCreateNewUrl }: Props) {
  const [copied, setCopied] = useState(false);
  const [copiedPostIdx, setCopiedPostIdx] = useState<number | null>(null);
  const [qrFailed, setQrFailed] = useState(false);
  const [utmSource, setUtmSource] = useState("");
  const [utmCampaign, setUtmCampaign] = useState("");
  const [activeTab, setActiveTab] = useState<"share" | "ads">("share");
  const [adsLoading, setAdsLoading] = useState(false);
  const [adsPosts, setAdsPosts] = useState<MarketingPost[]>([]);
  const [adsError, setAdsError] = useState<string | null>(null);

  const generateAdsKit = async () => {
    if (state.status !== "done") return;
    setAdsLoading(true);
    setAdsError(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "marketing_kit",
          prompt: brandName || "Landing Page",
          brandName,
          headline,
          discountText,
          siteUrl: state.url,
          provider: "auto",
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.posts)) {
        setAdsPosts(data.posts);
      } else {
        setAdsError(data.error || "Chưa tạo được bộ bài Ads.");
      }
    } catch {
      setAdsError("Lỗi kết nối khi tạo bộ bài Ads.");
    } finally {
      setAdsLoading(false);
    }
  };

  const copyPost = async (idx: number, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedPostIdx(idx);
      setTimeout(() => setCopiedPostIdx(null), 1500);
    } catch {}
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const isLocal = state.status === "done" && /\/\/(localhost|127\.0\.0\.1|\[::1\])/.test(state.url);

  const shareUrl = useMemo(() => {
    if (state.status !== "done") return "";
    if (!utmSource) return state.url;
    try {
      const u = new URL(state.url);
      u.searchParams.set("utm_source", utmSource);
      u.searchParams.set("utm_medium", utmSource === "zalo" ? "social" : "cpc");
      if (utmCampaign.trim()) u.searchParams.set("utm_campaign", utmCampaign.trim().slice(0, 60));
      return u.toString();
    } catch {
      return state.url;
    }
  }, [state, utmSource, utmCampaign]);

  const qrSrc = shareUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=10&data=${encodeURIComponent(shareUrl)}`
    : "";

  const downloadQr = async () => {
    if (!qrSrc) return;
    try {
      const res = await fetch(qrSrc);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = `PromptToSite_QR_${utmSource || "page"}.png`;
      a.click();
      URL.revokeObjectURL(objUrl);
    } catch {
      window.open(qrSrc, "_blank", "noopener,noreferrer");
    }
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard bị chặn */
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Xuất bản trang"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative bg-white rounded-3xl p-6 sm:p-7 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-float ring-1 ring-slate-200 animate-pop"
      >
        <button onClick={onClose} aria-label="Đóng" className="absolute top-4 right-4 w-8 h-8 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 flex items-center justify-center transition">
          <X className="w-4 h-4" />
        </button>

        {state.status === "loading" && (
          <div className="py-12 text-center space-y-3">
            <Loader2 className="w-8 h-8 mx-auto animate-spin text-blue-600" />
            <p className="text-sm font-semibold text-slate-700">Đang đóng gói và xuất bản...</p>
          </div>
        )}

        {state.status === "error" && (
          <div className="py-8 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <TriangleAlert className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">Chưa xuất bản được</h3>
            <p className="text-sm text-slate-500">{state.message}</p>
            <button onClick={onClose} className="btn-ghost px-5 py-2.5 text-sm">Đóng</button>
          </div>
        )}

        {state.status === "done" && (
          <div className="space-y-5 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Check className="w-7 h-7" strokeWidth={3} />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-slate-900">
                {state.updatedExisting ? "Đã cập nhật trang (giữ nguyên link cũ)" : "Đã xuất bản trang"}
              </h3>
              {state.customDomain && (
                <p className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                  Đang dùng tên miền riêng: {state.customDomain}
                </p>
              )}
              <p className="text-sm text-slate-500 mt-1">Khách điền form trên trang này sẽ được lưu vào CRM và báo về Telegram của bạn.</p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveTab("share")}
                className={`py-2 rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                  activeTab === "share" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                Link &amp; Mã QR
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("ads");
                  if (adsPosts.length === 0 && !adsLoading) void generateAdsKit();
                }}
                className={`py-2 rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                  activeTab === "ads" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Megaphone className="w-3.5 h-3.5" />
                AI viết 3 bài Ads
              </button>
            </div>

            {activeTab === "ads" ? (
              <div className="space-y-3 text-left">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-700">Bộ bài chạy Ads đã gắn sẵn link UTM</p>
                  <button
                    type="button"
                    disabled={adsLoading}
                    onClick={() => void generateAdsKit()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-bold transition disabled:opacity-50"
                  >
                    {adsLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                    {adsPosts.length > 0 ? "Viết lại" : "Tạo 3 bài Ads"}
                  </button>
                </div>
                {adsError && <p className="text-xs font-semibold text-rose-600">{adsError}</p>}
                {adsLoading && adsPosts.length === 0 && (
                  <div className="py-8 text-center space-y-2">
                    <Loader2 className="w-6 h-6 mx-auto animate-spin text-blue-600" />
                    <p className="text-xs text-slate-500">AI đang viết bài Facebook, TikTok &amp; Zalo gắn sẵn UTM...</p>
                  </div>
                )}
                {adsPosts.map((p, idx) => (
                  <div key={idx} className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                          {p.channel}
                        </span>
                        <p className="text-xs font-bold text-slate-900 mt-1">{p.title}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyPost(idx, p.content)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-blue-50 hover:text-blue-700 text-[11px] font-bold inline-flex items-center gap-1 flex-shrink-0"
                      >
                        {copiedPostIdx === idx ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedPostIdx === idx ? "Đã chép" : "Copy"}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-[11px] text-slate-700 bg-white rounded-xl p-2.5 border border-slate-200/80 leading-relaxed max-h-40 overflow-y-auto">
                      {p.content}
                    </pre>
                  </div>
                ))}
              </div>
            ) : (
              <>
            <div className="rounded-2xl bg-slate-50 ring-1 ring-slate-200 p-4 space-y-3">
              {!qrFailed && qrSrc && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrSrc}
                  alt="Mã QR của trang"
                  onError={() => setQrFailed(true)}
                  className="w-36 h-36 mx-auto rounded-xl bg-white ring-1 ring-slate-200"
                />
              )}
              <div className="flex gap-2">
                <code className="flex-1 min-w-0 truncate text-left rounded-xl bg-white ring-1 ring-slate-200 px-3 py-2.5 text-xs font-mono text-blue-700">{shareUrl}</code>
                <button onClick={() => copy(shareUrl)} className="btn-ghost px-3" aria-label="Sao chép liên kết">
                  {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
                {!qrFailed && (
                  <button type="button" onClick={downloadQr} className="btn-ghost px-3" title="Tải ảnh QR (.png)" aria-label="Tải mã QR">
                    <QrCode className="w-4 h-4 text-slate-600" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-left pt-1">
                <select
                  value={utmSource}
                  onChange={(e) => setUtmSource(e.target.value)}
                  aria-label="Nguồn chiến dịch UTM"
                  className="field py-1.5 text-[11px] bg-white"
                >
                  <option value="">Link gốc (không UTM)</option>
                  <option value="facebook">Facebook Ads</option>
                  <option value="tiktok">TikTok Ads</option>
                  <option value="zalo">Zalo OA / Chat</option>
                  <option value="google">Google Ads</option>
                </select>
                <input
                  value={utmCampaign}
                  onChange={(e) => setUtmCampaign(e.target.value)}
                  disabled={!utmSource}
                  placeholder="Tên chiến dịch (vd: tet2026)"
                  aria-label="Tên chiến dịch UTM"
                  className="field py-1.5 text-[11px] bg-white disabled:opacity-50"
                />
              </div>
              {state.fallbackUrl && (
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 bg-white rounded-xl px-3 py-2 border border-slate-200/80 text-left">
                  <span className="truncate">
                    Link dự phòng: <span className="font-mono text-slate-700">{state.fallbackUrl}</span>
                  </span>
                  <a
                    href={state.fallbackUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-blue-600 hover:underline flex-shrink-0"
                  >
                    Mở
                  </a>
                </div>
              )}
              {isLocal && (
                <p className="text-[11px] text-amber-700 bg-amber-50 rounded-lg px-3 py-2 text-left leading-relaxed">
                  Địa chỉ localhost chỉ mở được trên máy này. Hãy triển khai Studio lên máy chủ để quét mã QR bằng điện thoại.
                </p>
              )}
            </div>

            <div className="flex gap-3">
              <a href={shareUrl} target="_blank" rel="noreferrer" className="btn-primary flex-1 py-3 text-sm">
                <ExternalLink className="w-4 h-4" />
                Mở trang
              </a>
              <button onClick={onExportZip} className="btn-ghost flex-1 py-3 text-sm">
                <Download className="w-4 h-4" />
                Tải mã nguồn
              </button>
            </div>
            {state.updatedExisting && onCreateNewUrl && (
              <button
                type="button"
                onClick={onCreateNewUrl}
                className="text-xs font-semibold text-slate-500 hover:text-blue-600 underline underline-offset-2 transition"
              >
                Đổi sang liên kết mới (liên kết cũ sẽ ngừng hoạt động)
              </button>
            )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
