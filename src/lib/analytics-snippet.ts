import {
  GA4_ID_RE,
  META_PIXEL_RE,
  MarketingConfig,
  TIKTOK_PIXEL_RE,
  isValidPublishSlug,
} from "./marketing";

export const PUBLISHED_CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https://images.unsplash.com https:",
  "connect-src 'self'",
].join("; ");

export function buildPublishedCspForHtml(html: string): string {
  const hasMeta = html.includes("https://connect.facebook.net/en_US/fbevents.js");
  const hasTiktok = html.includes("https://analytics.tiktok.com/i18n/pixel/events.js");
  const hasGa4 = html.includes("https://www.googletagmanager.com/gtag/js?id=");
  const hasYoutube = html.includes("https://www.youtube-nocookie.com/embed/");
  const hasVimeo = html.includes("https://player.vimeo.com/video/");

  const scriptExtra: string[] = [];
  const connectExtra: string[] = [];
  const frameExtra: string[] = [];

  if (hasYoutube) frameExtra.push("https://www.youtube-nocookie.com");
  if (hasVimeo) frameExtra.push("https://player.vimeo.com");

  if (hasMeta) {
    scriptExtra.push("https://connect.facebook.net");
    connectExtra.push("https://www.facebook.com", "https://connect.facebook.net");
  }
  if (hasTiktok) {
    scriptExtra.push("https://analytics.tiktok.com");
    connectExtra.push("https://analytics.tiktok.com", "https://analytics-ipv6.tiktokw.us", "https://*.tiktokw.us");
  }
  if (hasGa4) {
    scriptExtra.push("https://www.googletagmanager.com");
    connectExtra.push("https://www.google-analytics.com", "https://region1.google-analytics.com", "https://www.googletagmanager.com");
  }

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com${scriptExtra.length ? " " + scriptExtra.join(" ") : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https://images.unsplash.com https:",
    `connect-src 'self'${connectExtra.length ? " " + connectExtra.join(" ") : ""}`,
    ...(frameExtra.length ? [`frame-src 'self' ${frameExtra.join(" ")}`] : []),
  ].join("; ");
}

export function buildPixelSnippet(marketing?: MarketingConfig): string {
  if (!marketing) return "";
  const parts: string[] = [];
  const trackCalls: string[] = [];

  if (marketing.metaPixelId && META_PIXEL_RE.test(marketing.metaPixelId)) {
    const idJs = JSON.stringify(marketing.metaPixelId);
    parts.push(`<script>
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', ${idJs});
fbq('track', 'PageView');
</script>`);
    trackCalls.push("if(typeof fbq==='function'){var _eid=info&&info.event_id;fbq('track','Lead',info||{},_eid?{eventID:_eid}:undefined);}");
  }

  if (marketing.tiktokPixelId && TIKTOK_PIXEL_RE.test(marketing.tiktokPixelId)) {
    const idJs = JSON.stringify(marketing.tiktokPixelId);
    parts.push(`<script>
!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;ttq._o=ttq._o||{};ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript";o.async=!0;o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load(${idJs});ttq.page();}(window,document,'ttq');
</script>`);
    trackCalls.push("if(window.ttq&&typeof window.ttq.track==='function'){window.ttq.track('SubmitForm',info||{});}");
  }

  if (marketing.ga4MeasurementId && GA4_ID_RE.test(marketing.ga4MeasurementId)) {
    const idRaw = encodeURIComponent(marketing.ga4MeasurementId);
    const idJs = JSON.stringify(marketing.ga4MeasurementId);
    parts.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${idRaw}"></script>
<script>
window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', ${idJs});
</script>`);
    trackCalls.push("if(typeof gtag==='function'){gtag('event','generate_lead',info||{});}");
  }

  if (parts.length === 0) return "";
  parts.push(`<script>
window.__p2sTrackLead = function(info){
  try {
    ${trackCalls.join("\n    ")}
  } catch (e) {}
};
</script>`);
  return parts.join("\n");
}

export function injectAnalyticsSnippet(html: string, slug: string): string {
  if (!isValidPublishSlug(slug)) return html;
  const safeSlug = JSON.stringify(slug).replace(/</g, "\\u003c");
  const snippet = `<script>
(function(){
  var slug = ${safeSlug};
  function send(type, label) {
    try {
      fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteSlug: slug, type: type, label: label || '' }),
        keepalive: true
      }).catch(function(){});
    } catch (e) {}
  }
  send('pageview', window.__p2sAbVariant ? 'ab:' + window.__p2sAbVariant : document.title);
  document.querySelectorAll('a[href="#orderSection"], a[href^="tel:"], button[type="submit"]').forEach(function(el){
    el.addEventListener('click', function(){
      send('cta_click', (el.textContent || '').trim().slice(0, 40));
    });
  });
})();
</script>`;
  const bodyTag = html.toLowerCase().lastIndexOf("</body>");
  if (bodyTag < 0) return `${html}\n${snippet}`;
  return `${html.slice(0, bodyTag)}${snippet}${html.slice(bodyTag)}`;
}
