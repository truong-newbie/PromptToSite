import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE = "p2s_session";
const PUBLIC_PATHS = [
  "/showcase",
  "/login",
  "/pricing",
  "/pay",
  "/robots.txt",
  "/sitemap.xml",
  "/llms.txt",
  "/llms-full.txt",
  "/opengraph-image",
  "/index.md",
  "/index.html.md",
  "/showcase.md",
  "/pricing.md",
  "/api/auth",
  "/api/mcp",
  "/api/events",
  "/api/domains/validate-ssl",
  "/api/domains/serve",
  "/api/billing/webhook",
];

function isPlatformHost(hostHeader: string): boolean {
  const host = hostHeader.split(":")[0].trim().toLowerCase();
  if (!host || host === "localhost" || host === "127.0.0.1") return true;
  if (host.endsWith(".vercel.app")) return true;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (appUrl) {
    try {
      if (new URL(appUrl).hostname.toLowerCase() === host) return true;
    } catch {}
  }
  const appDomain = process.env.APP_DOMAIN?.trim().toLowerCase();
  if (appDomain && appDomain === host) return true;
  return false;
}

function getSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (process.env.NODE_ENV === "production" && process.env.DEMO_MODE !== "true") {
    if (!secret || secret.length < 32 || secret.includes("prompttosite-dev")) {
      throw new Error("AUTH_SECRET production không hợp lệ.");
    }
  }
  return secret || "prompttosite-dev-auth-secret-key-2026";
}

function base64UrlToUint8Array(b64url: string): Uint8Array {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - (b64url.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hasValidSessionCookie(token?: string): Promise<boolean> {
  if (!token || !token.includes(".")) return false;
  const [body, sig] = token.split(".");
  if (!body || !sig) return false;
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(getSecret()),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigBytes = base64UrlToUint8Array(sig);
    const ok = await crypto.subtle.verify("HMAC", key, sigBytes.buffer as ArrayBuffer, enc.encode(body));
    if (!ok) return false;
    const payloadJson = new TextDecoder().decode(base64UrlToUint8Array(body));
    const parsed = JSON.parse(payloadJson) as { exp?: number };
    return Boolean(parsed.exp && parsed.exp >= Math.floor(Date.now() / 1000));
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 0. Phục vụ trang tĩnh nếu request đến từ Custom Domain đã trỏ về Vercel/Caddy
  const incomingHost = (req.headers.get("x-vercel-forwarded-host") || req.headers.get("x-forwarded-host") || req.headers.get("host") || "").trim();
  if (incomingHost && !isPlatformHost(incomingHost) && !pathname.startsWith("/api/") && !pathname.startsWith("/_next") && !pathname.startsWith("/s/") && !pathname.startsWith("/pay/")) {
    const serveUrl = req.nextUrl.clone();
    serveUrl.pathname = "/api/domains/serve";
    serveUrl.searchParams.set("domain", incomingHost);
    if (pathname === "/chinh-sach") {
      serveUrl.searchParams.set("page", "privacy");
    }
    return NextResponse.rewrite(serveUrl);
  }

  // 0.5 Hỗ trợ Accept: text/markdown cho AI/Agent đọc các trang công khai
  const wantsMarkdown = req.headers.get("accept")?.toLowerCase().includes("text/markdown");
  if (wantsMarkdown && (pathname === "/" || pathname === "/showcase" || pathname === "/pricing")) {
    const mdUrl = req.nextUrl.clone();
    mdUrl.pathname = pathname === "/" ? "/index.md" : `${pathname}.md`;
    return NextResponse.rewrite(mdUrl);
  }

  // 1. Cho phép các đường dẫn tĩnh & công khai
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/uploads/") ||
    pathname.startsWith("/s/") ||
    PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  ) {
    const res = NextResponse.next();
    if (pathname === "/showcase" || pathname === "/pricing") {
      res.headers.set("Vary", "Accept");
    }
    return res;
  }

  // 2. POST /api/leads luôn mở công khai để khách điền form từ trang xuất bản
  if (pathname === "/api/leads" && req.method === "POST") {
    return NextResponse.next();
  }

  // 3. Yêu cầu cookie phiên hợp lệ cho khu vực Studio & API riêng tư
  const rawToken = req.cookies.get(SESSION_COOKIE)?.value;
  const authed = await hasValidSessionCookie(rawToken);
  if (authed) {
    if (pathname === "/studio") {
      const studioUrl = req.nextUrl.clone();
      studioUrl.pathname = "/";
      return NextResponse.rewrite(studioUrl);
    }
    return NextResponse.next();
  }

  // Khách chưa đăng nhập vào trang chủ "/" sẽ thấy trang giới thiệu sản phẩm SaaS công khai (HTTP 200)
  if (pathname === "/") {
    const showcaseUrl = req.nextUrl.clone();
    showcaseUrl.pathname = "/showcase";
    const res = NextResponse.rewrite(showcaseUrl);
    res.headers.set("Vary", "Accept");
    return res;
  }

  // 4. Chặn truy cập chưa đăng nhập
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Vui lòng đăng nhập để sử dụng tính năng này." }, { status: 401 });
  }

  const loginUrl = req.nextUrl.clone();
  loginUrl.pathname = "/login";
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
