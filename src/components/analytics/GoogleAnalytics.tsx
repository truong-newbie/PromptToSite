import Script from "next/script";
import { GA4_ID_RE } from "@/lib/marketing";

interface GoogleAnalyticsProps {
  gaId?: string;
}

const PLACEHOLDER_GA_ID = "G-XXXXXXXXXX";

/**
 * Injects Google Analytics 4 (gtag.js) scripts when a valid Measurement ID is provided.
 */
export function GoogleAnalytics({ gaId }: GoogleAnalyticsProps) {
  const normalized = gaId?.trim();
  if (!normalized || normalized === PLACEHOLDER_GA_ID || !GA4_ID_RE.test(normalized)) {
    return null;
  }

  const encodedId = encodeURIComponent(normalized);
  const serializedId = JSON.stringify(normalized);

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${encodedId}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', ${serializedId});`}
      </Script>
    </>
  );
}
