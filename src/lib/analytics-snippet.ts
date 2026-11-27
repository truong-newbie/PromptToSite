export const SLUG_RE = /^[a-f0-9]{8}$/;

export const PUBLISHED_CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https://images.unsplash.com https:",
  "connect-src 'self'",
].join("; ");

export function injectAnalyticsSnippet(html: string, slug: string): string {
  if (!SLUG_RE.test(slug)) return html;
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
  send('pageview', document.title);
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
