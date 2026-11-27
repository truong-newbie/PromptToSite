export interface MarketingConfig {
  customSlug?: string;
  metaPixelId?: string;
  tiktokPixelId?: string;
  ga4MeasurementId?: string;
  zaloUrl?: string;
  messengerUrl?: string;
  countdownEnabled?: boolean;
  countdownLabel?: string;
  countdownEndAt?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  popupEnabled?: boolean;
  popupTitle?: string;
  popupOffer?: string;
  popupDelaySec?: number;
  socialToastEnabled?: boolean;
  abTestEnabled?: boolean;
  abHeadlineB?: string;
  abSubheadlineB?: string;
  abPrimaryCtaB?: string;
}

export function parseSafeVideoEmbedUrl(raw: unknown): string | undefined {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (!s) return undefined;
  const ytMatch = s.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtube-nocookie\.com\/embed\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  if (ytMatch) {
    return `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?rel=0`;
  }
  const vimeoMatch = s.match(/(?:vimeo\.com\/|player\.vimeo\.com\/video\/)(\d{6,12})/i);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }
  return undefined;
}

export const SLUG_HEX_RE = /^[a-f0-9]{8}$/;
export const CUSTOM_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/;
export const META_PIXEL_RE = /^\d{10,20}$/;
export const TIKTOK_PIXEL_RE = /^[A-Z0-9]{10,30}$/;
export const GA4_ID_RE = /^(G|AW)-[A-Z0-9]{6,15}$/;

export const RESERVED_SLUGS = new Set([
  "api",
  "login",
  "pricing",
  "projects",
  "showcase",
  "studio",
  "admin",
  "s",
  "preview",
  "robots.txt",
  "sitemap.xml",
  "llms.txt",
  "llms-full.txt",
  "index.md",
  "pricing.md",
  "showcase.md",
  "opengraph-image",
  "icon.svg",
  "favicon.ico",
]);

export function slugifyCustomSlug(raw: string): string {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
}

export function isValidPublishSlug(slug: string): boolean {
  const s = String(slug || "").trim();
  if (!s || RESERVED_SLUGS.has(s)) return false;
  return SLUG_HEX_RE.test(s) || CUSTOM_SLUG_RE.test(s);
}

export function normalizeZaloUrl(raw: unknown): string | undefined {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (!s) return undefined;
  const digits = s.replace(/[\s.\-+]/g, "");
  if (/^(0|84)\d{8,10}$/.test(digits)) {
    return `https://zalo.me/${digits}`;
  }
  const m = s.match(/^https:\/\/zalo\.me\/([a-zA-Z0-9._-]{3,50})\/?$/i);
  if (m) return `https://zalo.me/${m[1]}`;
  return undefined;
}

export function normalizeMessengerUrl(raw: unknown): string | undefined {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (!s) return undefined;
  const m1 = s.match(/^https:\/\/m\.me\/([a-zA-Z0-9._-]{2,80})\/?$/i);
  if (m1) return `https://m.me/${m1[1]}`;
  const m2 = s.match(/^https:\/\/(?:www\.)?messenger\.com\/t\/([a-zA-Z0-9._-]{2,80})\/?$/i);
  if (m2) return `https://m.me/${m2[1]}`;
  if (/^[a-zA-Z0-9._-]{3,60}$/.test(s)) return `https://m.me/${s}`;
  return undefined;
}

function safeShort(raw: unknown, max: number): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

function normalizeIsoDate(raw: unknown): string | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  const d = new Date(raw.trim());
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString();
}

export function normalizeMarketingConfig(raw: unknown): MarketingConfig | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;

  const rawSlug = typeof obj.customSlug === "string" ? slugifyCustomSlug(obj.customSlug) : "";
  const customSlug = rawSlug && isValidPublishSlug(rawSlug) ? rawSlug : undefined;

  const metaRaw = typeof obj.metaPixelId === "string" ? obj.metaPixelId.trim() : "";
  const metaPixelId = META_PIXEL_RE.test(metaRaw) ? metaRaw : undefined;

  const tiktokRaw = typeof obj.tiktokPixelId === "string" ? obj.tiktokPixelId.trim().toUpperCase() : "";
  const tiktokPixelId = TIKTOK_PIXEL_RE.test(tiktokRaw) ? tiktokRaw : undefined;

  const ga4Raw = typeof obj.ga4MeasurementId === "string" ? obj.ga4MeasurementId.trim().toUpperCase() : "";
  const ga4MeasurementId = GA4_ID_RE.test(ga4Raw) ? ga4Raw : undefined;

  const zaloUrl = normalizeZaloUrl(obj.zaloUrl);
  const messengerUrl = normalizeMessengerUrl(obj.messengerUrl);

  const countdownEndAt = normalizeIsoDate(obj.countdownEndAt);
  const countdownEnabled = Boolean(obj.countdownEnabled && countdownEndAt);
  const countdownLabel = safeShort(obj.countdownLabel, 80);

  const ogTitle = safeShort(obj.ogTitle, 120);
  const ogDescription = safeShort(obj.ogDescription, 220);
  const ogImgRaw = typeof obj.ogImage === "string" ? obj.ogImage.trim() : "";
  const ogImage = /^https:\/\/\S{4,480}$/i.test(ogImgRaw) ? ogImgRaw : undefined;

  const popupEnabled = Boolean(obj.popupEnabled);
  const popupTitle = safeShort(obj.popupTitle, 90);
  const popupOffer = safeShort(obj.popupOffer, 180);
  const rawDelay = Number(obj.popupDelaySec);
  const popupDelaySec = Number.isFinite(rawDelay) ? Math.min(60, Math.max(3, Math.round(rawDelay))) : 12;
  const socialToastEnabled = Boolean(obj.socialToastEnabled);

  const abTestEnabled = Boolean(obj.abTestEnabled);
  const abHeadlineB = safeShort(obj.abHeadlineB, 140);
  const abSubheadlineB = safeShort(obj.abSubheadlineB, 280);
  const abPrimaryCtaB = safeShort(obj.abPrimaryCtaB, 50);

  const out: MarketingConfig = {
    ...(customSlug ? { customSlug } : {}),
    ...(metaPixelId ? { metaPixelId } : {}),
    ...(tiktokPixelId ? { tiktokPixelId } : {}),
    ...(ga4MeasurementId ? { ga4MeasurementId } : {}),
    ...(zaloUrl ? { zaloUrl } : {}),
    ...(messengerUrl ? { messengerUrl } : {}),
    ...(countdownEnabled ? { countdownEnabled: true, countdownEndAt, ...(countdownLabel ? { countdownLabel } : {}) } : {}),
    ...(ogTitle ? { ogTitle } : {}),
    ...(ogDescription ? { ogDescription } : {}),
    ...(ogImage ? { ogImage } : {}),
    ...(popupEnabled ? { popupEnabled: true, popupDelaySec, ...(popupTitle ? { popupTitle } : {}), ...(popupOffer ? { popupOffer } : {}) } : {}),
    ...(socialToastEnabled ? { socialToastEnabled: true } : {}),
    ...(abTestEnabled && abHeadlineB
      ? {
          abTestEnabled: true,
          abHeadlineB,
          ...(abSubheadlineB ? { abSubheadlineB } : {}),
          ...(abPrimaryCtaB ? { abPrimaryCtaB } : {}),
        }
      : {}),
  };

  return Object.keys(out).length > 0 ? out : undefined;
}
