"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Check, Clock, Link2, MessageCircle, Share2, Sparkles } from "lucide-react";
import {
  GA4_ID_RE,
  META_PIXEL_RE,
  MarketingConfig,
  TIKTOK_PIXEL_RE,
  isValidPublishSlug,
  normalizeMarketingConfig,
  normalizeMessengerUrl,
  normalizeZaloUrl,
  slugifyCustomSlug,
} from "@/lib/marketing";

interface Props {
  marketing?: MarketingConfig;
  brandName: string;
  publishedSlug?: string;
  group?: "all" | "ads" | "conversion";
  onSaveMarketing: (next: MarketingConfig | undefined) => void;
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function MarketingSettingsSection({ marketing, brandName, publishedSlug, group = "all", onSaveMarketing }: Props) {
  const [customSlug, setCustomSlug] = useState(marketing?.customSlug || "");
  const [metaPixelId, setMetaPixelId] = useState(marketing?.metaPixelId || "");
  const [tiktokPixelId, setTiktokPixelId] = useState(marketing?.tiktokPixelId || "");
  const [ga4MeasurementId, setGa4MeasurementId] = useState(marketing?.ga4MeasurementId || "");
  const [zaloUrl, setZaloUrl] = useState(marketing?.zaloUrl || "");
  const [messengerUrl, setMessengerUrl] = useState(marketing?.messengerUrl || "");
  const [countdownEnabled, setCountdownEnabled] = useState(Boolean(marketing?.countdownEnabled));
  const [countdownLabel, setCountdownLabel] = useState(marketing?.countdownLabel || "Ưu đãi kết thúc sau");
  const [countdownEndAt, setCountdownEndAt] = useState(toDatetimeLocalValue(marketing?.countdownEndAt));
  const [ogTitle, setOgTitle] = useState(marketing?.ogTitle || "");
  const [ogDescription, setOgDescription] = useState(marketing?.ogDescription || "");
  const [ogImage, setOgImage] = useState(marketing?.ogImage || "");
  const [popupEnabled, setPopupEnabled] = useState(Boolean(marketing?.popupEnabled));
  const [popupTitle, setPopupTitle] = useState(marketing?.popupTitle || "");
  const [popupOffer, setPopupOffer] = useState(marketing?.popupOffer || "");
  const [popupDelaySec, setPopupDelaySec] = useState(String(marketing?.popupDelaySec ?? 12));
  const [socialToastEnabled, setSocialToastEnabled] = useState(Boolean(marketing?.socialToastEnabled));
  const [abTestEnabled, setAbTestEnabled] = useState(Boolean(marketing?.abTestEnabled));
  const [abHeadlineB, setAbHeadlineB] = useState(marketing?.abHeadlineB || "");
  const [abSubheadlineB, setAbSubheadlineB] = useState(marketing?.abSubheadlineB || "");
  const [abPrimaryCtaB, setAbPrimaryCtaB] = useState(marketing?.abPrimaryCtaB || "");
  const [generatingAb, setGeneratingAb] = useState(false);
  const [abSuggestions, setAbSuggestions] = useState<
    { angle: string; headline: string; subheadline: string; primaryCta: string }[]
  >([]);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleGenerateAbVariants = async () => {
    setGeneratingAb(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "ab_variant",
          prompt: brandName,
          brandName,
          headline: abHeadlineB || ogTitle || brandName,
          provider: "auto",
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.variants)) {
        setAbSuggestions(data.variants);
      } else {
        setStatusMsg({ ok: false, text: data.error || "Không tạo được gợi ý A/B." });
      }
    } catch {
      setStatusMsg({ ok: false, text: "Lỗi kết nối khi gọi AI gợi ý Bản B." });
    } finally {
      setGeneratingAb(false);
    }
  };

  useEffect(() => {
    setCustomSlug(marketing?.customSlug || "");
    setMetaPixelId(marketing?.metaPixelId || "");
    setTiktokPixelId(marketing?.tiktokPixelId || "");
    setGa4MeasurementId(marketing?.ga4MeasurementId || "");
    setZaloUrl(marketing?.zaloUrl || "");
    setMessengerUrl(marketing?.messengerUrl || "");
    setCountdownEnabled(Boolean(marketing?.countdownEnabled));
    setCountdownLabel(marketing?.countdownLabel || "Ưu đãi kết thúc sau");
    setCountdownEndAt(toDatetimeLocalValue(marketing?.countdownEndAt));
    setOgTitle(marketing?.ogTitle || "");
    setOgDescription(marketing?.ogDescription || "");
    setOgImage(marketing?.ogImage || "");
    setPopupEnabled(Boolean(marketing?.popupEnabled));
    setPopupTitle(marketing?.popupTitle || "");
    setPopupOffer(marketing?.popupOffer || "");
    setPopupDelaySec(String(marketing?.popupDelaySec ?? 12));
    setSocialToastEnabled(Boolean(marketing?.socialToastEnabled));
    setAbTestEnabled(Boolean(marketing?.abTestEnabled));
    setAbHeadlineB(marketing?.abHeadlineB || "");
    setAbSubheadlineB(marketing?.abSubheadlineB || "");
    setAbPrimaryCtaB(marketing?.abPrimaryCtaB || "");
  }, [marketing]);

  const handleSave = () => {
    setStatusMsg(null);

    const cleanedSlug = customSlug.trim() ? slugifyCustomSlug(customSlug) : "";
    if (cleanedSlug && !isValidPublishSlug(cleanedSlug)) {
      setStatusMsg({ ok: false, text: "Slug tùy chỉnh cần 3–48 ký tự chữ thường/số/gạch ngang và không trùng tên hệ thống." });
      return;
    }
    if (metaPixelId.trim() && !META_PIXEL_RE.test(metaPixelId.trim())) {
      setStatusMsg({ ok: false, text: "Meta Pixel ID phải là chuỗi 10–20 chữ số." });
      return;
    }
    if (tiktokPixelId.trim() && !TIKTOK_PIXEL_RE.test(tiktokPixelId.trim().toUpperCase())) {
      setStatusMsg({ ok: false, text: "TikTok Pixel ID phải gồm 10–30 ký tự chữ/số viết hoa." });
      return;
    }
    if (ga4MeasurementId.trim() && !GA4_ID_RE.test(ga4MeasurementId.trim().toUpperCase())) {
      setStatusMsg({ ok: false, text: "Mã GA4 / Google Ads phải có dạng G-XXXXXXXXXX hoặc AW-XXXXXXXXX." });
      return;
    }
    if (zaloUrl.trim() && !normalizeZaloUrl(zaloUrl)) {
      setStatusMsg({ ok: false, text: "Zalo cần nhập SĐT (09...) hoặc liên kết https://zalo.me/..." });
      return;
    }
    if (messengerUrl.trim() && !normalizeMessengerUrl(messengerUrl)) {
      setStatusMsg({ ok: false, text: "Messenger cần nhập username hoặc liên kết https://m.me/..." });
      return;
    }
    if (countdownEnabled && !countdownEndAt) {
      setStatusMsg({ ok: false, text: "Vui lòng chọn thời điểm kết thúc cho đồng hồ đếm ngược." });
      return;
    }
    if (ogImage.trim() && !/^https:\/\/\S{4,480}$/i.test(ogImage.trim())) {
      setStatusMsg({ ok: false, text: "Ảnh OpenGraph phải bắt đầu bằng https://." });
      return;
    }
    if (abTestEnabled && !abHeadlineB.trim()) {
      setStatusMsg({ ok: false, text: "Vui lòng nhập Tiêu đề Bản B khi bật thử nghiệm A/B." });
      return;
    }

    const normalized = normalizeMarketingConfig({
      customSlug: cleanedSlug || undefined,
      metaPixelId: metaPixelId.trim() || undefined,
      tiktokPixelId: tiktokPixelId.trim().toUpperCase() || undefined,
      ga4MeasurementId: ga4MeasurementId.trim().toUpperCase() || undefined,
      zaloUrl: zaloUrl.trim() || undefined,
      messengerUrl: messengerUrl.trim() || undefined,
      countdownEnabled,
      countdownLabel: countdownLabel.trim() || undefined,
      countdownEndAt: countdownEndAt ? new Date(countdownEndAt).toISOString() : undefined,
      ogTitle: ogTitle.trim() || undefined,
      ogDescription: ogDescription.trim() || undefined,
      ogImage: ogImage.trim() || undefined,
      popupEnabled,
      popupTitle: popupTitle.trim() || undefined,
      popupOffer: popupOffer.trim() || undefined,
      popupDelaySec: Number(popupDelaySec) || 12,
      socialToastEnabled,
      abTestEnabled,
      abHeadlineB: abHeadlineB.trim() || undefined,
      abSubheadlineB: abSubheadlineB.trim() || undefined,
      abPrimaryCtaB: abPrimaryCtaB.trim() || undefined,
    });

    onSaveMarketing(normalized);
    setStatusMsg({
      ok: true,
      text: "Đã lưu cấu hình Marketing! Bấm Xuất bản để áp dụng link, Pixel & thẻ chia sẻ lên trang thật.",
    });
  };

  const previewSlug = slugifyCustomSlug(customSlug) || publishedSlug || slugifyCustomSlug(brandName) || "trang-ban-hang";

  return (
    <div className="space-y-4">
      {(group === "all" || group === "ads") && (
        <section className="rounded-2xl bg-white ring-1 ring-slate-200 shadow-soft p-5 space-y-3">
        <div className="flex items-start gap-3">
          <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <BarChart3 className="w-4 h-4" />
          </span>
          <div>
            <h4 className="text-sm font-bold text-slate-900">Quảng cáo & Theo dõi (Ads Pixels)</h4>
            <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
              Tự động gắn mã đo chuyển đổi PageView &amp; Lead khi xuất bản; hỗ trợ bắt UTM từ link quảng cáo.
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <div>
            <label htmlFor="mkt-meta-pixel" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Meta Pixel ID (Facebook Ads)
            </label>
            <input
              id="mkt-meta-pixel"
              value={metaPixelId}
              onChange={(e) => setMetaPixelId(e.target.value)}
              placeholder="VD: 123456789012345"
              className="field text-xs font-mono"
            />
          </div>
          <div>
            <label htmlFor="mkt-tiktok-pixel" className="block text-[11px] font-semibold text-slate-600 mb-1">
              TikTok Pixel ID
            </label>
            <input
              id="mkt-tiktok-pixel"
              value={tiktokPixelId}
              onChange={(e) => setTiktokPixelId(e.target.value)}
              placeholder="VD: CXXXXXXXXXXXXXXX"
              className="field text-xs font-mono"
            />
          </div>
          <div>
            <label htmlFor="mkt-ga4" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Google Analytics 4 / Google Ads ID
            </label>
            <input
              id="mkt-ga4"
              value={ga4MeasurementId}
              onChange={(e) => setGa4MeasurementId(e.target.value)}
              placeholder="VD: G-XXXXXXXXXX"
              className="field text-xs font-mono"
            />
          </div>
        </div>
      </section>
      )}

      {(group === "all" || group === "conversion") && (
      <section className="rounded-2xl bg-white ring-1 ring-slate-200 shadow-soft p-5 space-y-3">
        <div className="flex items-start gap-3">
          <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <MessageCircle className="w-4 h-4" />
          </span>
          <div>
            <h4 className="text-sm font-bold text-slate-900">Chốt đơn, Link đẹp &amp; Chia sẻ MXH</h4>
            <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
              Đặt đường dẫn dễ nhớ, nút chat Zalo/Messenger, đếm ngược ưu đãi và thẻ xem trước khi gửi link qua Facebook/Zalo.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="mkt-custom-slug" className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                <Link2 className="w-3 h-3" /> Đường dẫn tùy chỉnh (/s/...)
              </label>
              <button
                type="button"
                onClick={() => setCustomSlug(slugifyCustomSlug(brandName))}
                className="text-[10px] font-bold text-blue-600 hover:underline inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
              >
                <Sparkles className="w-2.5 h-2.5" /> Gợi ý từ tên
              </button>
            </div>
            <input
              id="mkt-custom-slug"
              value={customSlug}
              onChange={(e) => setCustomSlug(e.target.value)}
              placeholder="nha-khoa-smilecare"
              className="field text-xs font-mono"
            />
            <p className="text-[10px] text-slate-400 mt-1 font-mono truncate">
              Link dự kiến: /s/{previewSlug}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="mkt-zalo" className="block text-[11px] font-semibold text-slate-600 mb-1">
                Zalo (SĐT hoặc zalo.me/...)
              </label>
              <input
                id="mkt-zalo"
                value={zaloUrl}
                onChange={(e) => setZaloUrl(e.target.value)}
                placeholder="0912345678"
                className="field text-xs"
              />
            </div>
            <div>
              <label htmlFor="mkt-messenger" className="block text-[11px] font-semibold text-slate-600 mb-1">
                Messenger (m.me/...)
              </label>
              <input
                id="mkt-messenger"
                value={messengerUrl}
                onChange={(e) => setMessengerUrl(e.target.value)}
                placeholder="https://m.me/tenpage"
                className="field text-xs"
              />
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2">
            <label className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-600" /> Bật thanh Đếm ngược ưu đãi
              </span>
              <input
                type="checkbox"
                checked={countdownEnabled}
                onChange={(e) => setCountdownEnabled(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
            </label>
            {countdownEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <input
                  value={countdownLabel}
                  onChange={(e) => setCountdownLabel(e.target.value)}
                  placeholder="Ưu đãi kết thúc sau"
                  aria-label="Nhãn đếm ngược"
                  className="field text-xs"
                />
                <input
                  type="datetime-local"
                  value={countdownEndAt}
                  onChange={(e) => setCountdownEndAt(e.target.value)}
                  aria-label="Thời gian kết thúc"
                  className="field text-xs"
                />
              </div>
            )}
          </div>

          <div className="space-y-2 pt-1">
            <p className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
              <Share2 className="w-3 h-3" /> Thẻ xem trước khi chia sẻ Zalo / Facebook
            </p>
            <input
              value={ogTitle}
              onChange={(e) => setOgTitle(e.target.value)}
              placeholder={`Tiêu đề chia sẻ (mặc định: ${brandName})`}
              aria-label="Tiêu đề OpenGraph"
              className="field text-xs"
            />
            <textarea
              rows={2}
              value={ogDescription}
              onChange={(e) => setOgDescription(e.target.value)}
              placeholder="Mô tả ngắn thu hút click khi gửi link qua Zalo hoặc chạy Ads..."
              aria-label="Mô tả OpenGraph"
              className="field text-xs resize-none"
            />
            <input
              value={ogImage}
              onChange={(e) => setOgImage(e.target.value)}
              placeholder="URL ảnh bìa OpenGraph (https://... - mặc định lấy ảnh Hero)"
              aria-label="URL ảnh OpenGraph"
              className="field text-xs"
            />
            {(ogTitle || ogDescription) && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] space-y-0.5">
                <p className="text-[10px] font-mono text-slate-400">prompt-to-site-ruby.vercel.app/s/{previewSlug}</p>
                <p className="font-bold text-slate-900 truncate">{ogTitle || brandName}</p>
                <p className="text-slate-600 line-clamp-2">{ogDescription || "Mô tả trang bán hàng..."}</p>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2.5">
            <label className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <span>Bật Popup ưu đãi (sau vài giây / định rời trang)</span>
              <input
                type="checkbox"
                checked={popupEnabled}
                onChange={(e) => setPopupEnabled(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
            </label>
            {popupEnabled && (
              <div className="space-y-2 pt-1">
                <input
                  value={popupTitle}
                  onChange={(e) => setPopupTitle(e.target.value)}
                  placeholder={`Tiêu đề Popup (mặc định: Ưu đãi từ ${brandName})`}
                  className="field text-xs"
                />
                <input
                  value={popupOffer}
                  onChange={(e) => setPopupOffer(e.target.value)}
                  placeholder="Nội dung ưu đãi (VD: Giảm 20% khi đặt hẹn hôm nay)"
                  className="field text-xs"
                />
                <input
                  type="number"
                  min={3}
                  max={60}
                  value={popupDelaySec}
                  onChange={(e) => setPopupDelaySec(e.target.value)}
                  placeholder="Số giây chờ (mặc định 12)"
                  aria-label="Số giây chờ hiện Popup"
                  className="field text-xs"
                />
              </div>
            )}
            <label className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-1 border-t border-slate-200/70">
              <span>Bật Social Proof Toast (khách vừa đăng ký)</span>
              <input
                type="checkbox"
                checked={socialToastEnabled}
                onChange={(e) => setSocialToastEnabled(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
            </label>
          </div>

        </div>
      </section>
      )}

      {(group === "all" || group === "ads") && (
        <section className="rounded-2xl bg-white ring-1 ring-slate-200 shadow-soft p-5 space-y-2.5">
            <label className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <span>Thử nghiệm A/B Hero (50% khách thấy Bản B)</span>
              <input
                type="checkbox"
                checked={abTestEnabled}
                onChange={(e) => setAbTestEnabled(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
            </label>
            {abTestEnabled && (
              <div className="space-y-2 pt-1">
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={generatingAb}
                    onClick={() => void handleGenerateAbVariants()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 text-[11px] font-bold transition disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" />
                    {generatingAb ? "Đang gợi ý..." : "AI tự viết Bản B"}
                  </button>
                </div>
                {abSuggestions.length > 0 && (
                  <div className="space-y-1.5">
                    {abSuggestions.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setAbHeadlineB(s.headline);
                          setAbSubheadlineB(s.subheadline);
                          setAbPrimaryCtaB(s.primaryCta);
                        }}
                        className="w-full text-left p-2 rounded-lg bg-white border border-indigo-200/80 hover:border-indigo-400 hover:bg-indigo-50/40 transition space-y-0.5"
                      >
                        <p className="text-[10px] font-extrabold text-indigo-700">{s.angle}</p>
                        <p className="text-[11px] font-bold text-slate-900 line-clamp-2">{s.headline}</p>
                        <p className="text-[10px] text-slate-500">CTA: {s.primaryCta}</p>
                      </button>
                    ))}
                  </div>
                )}
                <input
                  value={abHeadlineB}
                  onChange={(e) => setAbHeadlineB(e.target.value)}
                  placeholder="Tiêu đề Hero Bản B (bắt buộc)"
                  className="field text-xs"
                />
                <input
                  value={abSubheadlineB}
                  onChange={(e) => setAbSubheadlineB(e.target.value)}
                  placeholder="Mô tả phụ Bản B (tùy chọn)"
                  className="field text-xs"
                />
                <input
                  value={abPrimaryCtaB}
                  onChange={(e) => setAbPrimaryCtaB(e.target.value)}
                  placeholder="Nút CTA Bản B (VD: Nhận Ưu Đãi Ngay)"
                  className="field text-xs"
                />
              </div>
            )}
        </section>
      )}

      <div className="space-y-2">
        <button
          type="button"
          onClick={handleSave}
          className="btn-primary w-full min-h-[42px] py-2.5 text-xs font-bold justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <Check className="w-3.5 h-3.5" />
          Lưu cấu hình Marketing
        </button>

        {statusMsg && (
          <p className={`text-[11px] font-semibold leading-relaxed ${statusMsg.ok ? "text-emerald-600" : "text-rose-600"}`}>
            {statusMsg.text}
          </p>
        )}
      </div>
    </div>
  );
}
