import { BLOCK_TEMPLATES, SHELL_TEMPLATE } from "./template-bundle";
import { BlockDocumentV2, BlockItem, resolveFontOption } from "./types";
import { buildPixelSnippet } from "../../analytics-snippet";
import { normalizeMarketingConfig } from "../../marketing";

export interface RenderV2Options {
  editMode?: boolean;
  leadEndpoint?: string;
  privacyUrl?: string;
  hidePlatformBadge?: boolean;
  canonicalUrl?: string;
  disablePixels?: boolean;
}

export function escapeHtmlV2(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function telHref(v: unknown): string {
  return String(v ?? "").replace(/[^\d+]/g, "");
}

function safeUrl(v: unknown): string {
  const s = String(v ?? "").trim();
  if (
    /^https:\/\//i.test(s) ||
    /^\/uploads\//i.test(s) ||
    /^\/s\//i.test(s) ||
    /^#[a-zA-Z0-9_-]*$/.test(s) ||
    /^data:image\/(jpeg|png|webp);base64,/i.test(s)
  ) {
    return s;
  }
  return "#";
}

function starsStr(rating: unknown): string {
  const n = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
  return "★".repeat(n) + "☆".repeat(5 - n);
}

function initialStr(name: unknown): string {
  const s = String(name ?? "").trim();
  return Array.from(s)[0] || "P";
}

function jsLiteral(v: unknown): string {
  return JSON.stringify(v).replace(/</g, "\\u003c").replace(/|/g, "");
}

function resolvePath(ctx: Record<string, any>, pathStr: string): unknown {
  if (pathStr === "@index") return ctx["@index"];
  const parts = pathStr.split(".");
  let cur: any = ctx;
  for (const p of parts) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = cur[p];
  }
  return cur;
}

function isTruthy(val: unknown): boolean {
  if (Array.isArray(val)) return val.length > 0;
  return Boolean(val);
}

/**
 * Bộ render tối giản dùng chung cú pháp giữa TypeScript và Go:
 * Hỗ trợ {{#each arr}}...{{/each}}, {{#if cond}}...{{else}}...{{/if}},
 * {{{raw}}}, {{tel:...}}, {{url:...}}, {{stars:...}}, {{initial:...}}, và {{var}} (tự động escapeHtml).
 */
export function renderTemplateString(tpl: string, ctx: Record<string, any>): string {
  let out = tpl;

  // 1. {{#each path}}...{{/each}}
  out = out.replace(/\{\{#each\s+([\w.]+)\}\}([\s\S]*?)\{\{\/each\}\}/g, (_m, pathStr, body) => {
    const arr = resolvePath(ctx, pathStr);
    if (!Array.isArray(arr)) return "";
    return arr
      .map((item, idx) =>
        renderTemplateString(body, {
          ...ctx,
          item,
          "@index": idx,
        })
      )
      .join("");
  });

  // 2. {{#if path}}...{{else}}...{{/if}} (vòng lặp để hỗ trợ if lồng nhau từ trong ra ngoài)
  const ifRe = /\{\{#if\s+([\w.]+)\}\}((?:(?!\{\{#if\b)[\s\S])*?)\{\{\/if\}\}/g;
  for (let pass = 0; pass < 5; pass++) {
    const next = out.replace(ifRe, (_m, pathStr, body) => {
      const [thenPart, elsePart = ""] = body.split("{{else}}");
      return isTruthy(resolvePath(ctx, pathStr)) ? thenPart : elsePart;
    });
    if (next === out) break;
    out = next;
  }

  // 3. {{{raw}}}
  out = out.replace(/\{\{\{([\w.]+)\}\}\}/g, (_m, pathStr) => {
    const val = resolvePath(ctx, pathStr);
    return val == null ? "" : String(val);
  });

  // 4. {{helper:path}} & {{path}}
  out = out.replace(/\{\{((?:tel|url|stars|initial):)?([\w.@]+)\}\}/g, (_m, prefix, pathStr) => {
    const val = resolvePath(ctx, pathStr);
    if (prefix === "tel:") return escapeHtmlV2(telHref(val));
    if (prefix === "url:") return escapeHtmlV2(safeUrl(val));
    if (prefix === "stars:") return escapeHtmlV2(starsStr(val));
    if (prefix === "initial:") return escapeHtmlV2(initialStr(val));
    return escapeHtmlV2(val ?? "");
  });

  return out;
}

export function renderSingleBlockHtml(
  block: BlockItem,
  doc: BlockDocumentV2,
  options?: RenderV2Options
): string {
  if (!block.visible) return "";
  const variants = BLOCK_TEMPLATES[block.type];
  if (!variants) return "";
  const tpl = variants[block.variant] || Object.values(variants)[0];
  if (!tpl) return "";

  const isEdit = Boolean(options?.editMode);
  const showPlatformBadge =
    options?.hidePlatformBadge !== undefined
      ? !options.hidePlatformBadge
      : !doc.theme.hidePlatformBadge;

  return renderTemplateString(tpl, {
    block: { id: block.id, type: block.type, variant: block.variant },
    props: block.props || {},
    theme: {
      ...doc.theme,
      brandInitial: initialStr(doc.theme.brandName),
      showPlatformBadge,
    },
    runtime: {
      ce: isEdit ? "true" : "false",
      privacyUrl: options?.privacyUrl || "#orderSection",
    },
  });
}

export function renderBlockDocumentHtml(doc: BlockDocumentV2, options?: RenderV2Options): string {
  const nav = doc.blocks.find((b) => b.type === "navbar");
  const hero = doc.blocks.find((b) => b.type === "hero");
  const footer = doc.blocks.find((b) => b.type === "footer");

  const brandName = String(nav?.props?.brandName || doc.theme.brandName || "PromptToSite");
  const tagline = String(nav?.props?.tagline || "");
  const title = tagline ? `${brandName} - ${tagline}` : brandName;
  const description = String(hero?.props?.subheadline || brandName);
  const hotline = String(nav?.props?.hotline || footer?.props?.hotline || "");

  const blocksHtml = doc.blocks
    .map((b) => renderSingleBlockHtml(b, doc, options))
    .filter(Boolean)
    .join("\n");

  const isEdit = Boolean(options?.editMode);
  const leadEndpoint = options?.leadEndpoint || "/api/leads";
  const marketing = normalizeMarketingConfig(doc.marketing);
  const ogTitle = marketing?.ogTitle || title;
  const ogDescription = marketing?.ogDescription || description;
  const ogImage = marketing?.ogImage || (typeof hero?.props?.heroImage === "string" ? hero.props.heroImage : "");
  const ogUrl = options?.canonicalUrl || "";
  const pixelSnippet = !isEdit && !options?.disablePixels && marketing ? buildPixelSnippet(marketing) : "";
  const fontOpt = resolveFontOption(doc.theme.fontFamily);

  return renderTemplateString(SHELL_TEMPLATE, {
    meta: {
      title,
      description,
      hotline,
      ogTitle,
      ogDescription,
      ogImage,
      ogUrl,
      googleFontHref: fontOpt.googleHref,
      fontCss: fontOpt.cssFamily,
    },
    theme: {
      brandName,
      primaryColorHex: doc.theme.primaryColorHex || "#1d4ed8",
      accentColorHex: doc.theme.accentColorHex || "#0284c7",
    },
    marketing: {
      hasZalo: Boolean(marketing?.zaloUrl),
      zaloUrl: marketing?.zaloUrl || "",
      hasMessenger: Boolean(marketing?.messengerUrl),
      messengerUrl: marketing?.messengerUrl || "",
      hasAnyChat: Boolean(marketing?.zaloUrl || marketing?.messengerUrl),
      countdownEnabled: Boolean(marketing?.countdownEnabled && marketing?.countdownEndAt),
      countdownLabel: marketing?.countdownLabel || "Ưu đãi kết thúc sau",
      countdownEndAt: marketing?.countdownEndAt || "",
      popupEnabled: Boolean(marketing?.popupEnabled),
      popupTitle: marketing?.popupTitle || `Ưu đãi đặc biệt từ ${brandName}`,
      popupOffer: marketing?.popupOffer || "Đăng ký ngay hôm nay để nhận tư vấn 1:1 và giữ suất ưu đãi tốt nhất.",
      popupDelaySec: marketing?.popupDelaySec || 12,
      socialToastEnabled: Boolean(marketing?.socialToastEnabled),
      privacyUrl: options?.privacyUrl || "#orderSection",
    },
    runtime: {
      bodyEditClass: isEdit ? "edit-mode-active" : "",
      leadEndpointJs: jsLiteral(leadEndpoint),
      brandNameJs: jsLiteral(brandName),
      abConfigJs: jsLiteral(
        !isEdit && !options?.disablePixels && marketing?.abTestEnabled && marketing.abHeadlineB
          ? {
              enabled: true,
              headlineB: marketing.abHeadlineB,
              subheadlineB: marketing.abSubheadlineB || "",
              primaryCtaB: marketing.abPrimaryCtaB || "",
            }
          : null
      ),
      pixelSnippet,
    },
    blocksHtml,
  });
}
