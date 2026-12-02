import { ImageResponse } from "next/og";
import { SITE_ORIGIN } from "@/lib/site-origin";

export const runtime = "edge";
export const alt = "PromptToSite — Tạo Landing Page AI chuẩn chuyển đổi trong 30 giây";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function getSiteHost(): string {
  try {
    return new URL(SITE_ORIGIN).host;
  } catch {
    return "prompttosite.online";
  }
}

export default function OpenGraphImage() {
  const siteHost = getSiteHost();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "linear-gradient(135deg, #f8fafc 0%, #eff6ff 55%, #eef2ff 100%)",
          fontFamily: "sans-serif",
          color: "#0f172a",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: "linear-gradient(135deg, #2563eb 0%, #4f46e5 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
              fontSize: 28,
              fontWeight: 800,
            }}
          >
            P
          </div>
          <div style={{ fontSize: 32, fontWeight: 800, display: "flex" }}>
            <span>Prompt</span>
            <span style={{ color: "#2563eb" }}>ToSite</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 960 }}>
          <div style={{ fontSize: 54, fontWeight: 900, lineHeight: 1.15, color: "#0f172a" }}>
            Tạo Landing Page bán hàng bằng AI trong 30 giây
          </div>
          <div style={{ fontSize: 24, color: "#475569", lineHeight: 1.45 }}>
            Mô-đun CRO linh hoạt • AI viết nội dung bán hàng • CRM &amp; Báo đơn trực tuyến • Tên miền SSL tự động
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #cbd5e1", paddingTop: 24 }}>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#2563eb" }}>
            {siteHost}
          </div>
          <div style={{ display: "flex", gap: 16, fontSize: 18, fontWeight: 700, color: "#334155" }}>
            <span>11 Mô-đun CRO</span>
            <span>•</span>
            <span>MCP JSON-RPC</span>
            <span>•</span>
            <span>Export ZIP Sạch</span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
