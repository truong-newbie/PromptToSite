import { NextRequest, NextResponse } from "next/server";
import {
  OAUTH_STATE_COOKIE,
  createSessionForUser,
  isGoogleOAuthConfigured,
  resolveGoogleAuthOrigin,
  sanitizeNextPath,
  setSessionCookie,
} from "@/lib/auth";
import { upsertGoogleUser } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const origin = resolveGoogleAuthOrigin(req);
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(`${origin}/login?error=google_not_configured`);
  }

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError || !code || !state) {
    return NextResponse.redirect(`${origin}/login?error=google_denied`);
  }

  const rawCookie = req.cookies.get(OAUTH_STATE_COOKIE)?.value;
  let saved: { state?: string; codeVerifier?: string; nextPath?: string | null } = {};
  try {
    if (rawCookie) saved = JSON.parse(rawCookie);
  } catch {
    saved = {};
  }

  if (!saved.state || saved.state !== state || !saved.codeVerifier) {
    return NextResponse.redirect(`${origin}/login?error=google_state_invalid`);
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: saved.codeVerifier,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${origin}/login?error=google_token_failed`);
    }
    const tokenData = await tokenRes.json();
    const accessToken = String(tokenData.access_token || "");
    if (!accessToken) {
      return NextResponse.redirect(`${origin}/login?error=google_token_failed`);
    }

    const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!userRes.ok) {
      return NextResponse.redirect(`${origin}/login?error=google_userinfo_failed`);
    }
    const profile = await userRes.json();
    if (!profile.sub || !profile.email || profile.email_verified === false) {
      return NextResponse.redirect(`${origin}/login?error=google_no_email`);
    }

    const user = await upsertGoogleUser({
      googleId: String(profile.sub),
      email: String(profile.email),
      fullName: profile.name ? String(profile.name) : undefined,
      avatarUrl: profile.picture ? String(profile.picture) : undefined,
    });
    const { token, defaultProjectId } = await createSessionForUser(user, false);

    const safeNext = sanitizeNextPath(saved.nextPath);
    const destination = safeNext ? `${origin}${safeNext}` : `${origin}/?project=${encodeURIComponent(defaultProjectId)}`;

    const res = NextResponse.redirect(destination);
    res.cookies.set(OAUTH_STATE_COOKIE, "", { path: "/", maxAge: 0 });
    setSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return NextResponse.redirect(`${origin}/login?error=google_server_error`);
  }
}
