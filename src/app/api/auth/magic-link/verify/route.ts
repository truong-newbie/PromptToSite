import { NextRequest, NextResponse } from "next/server";
import { createSessionForUser, setSessionCookie } from "@/lib/auth";
import { consumeMagicLinkToken } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const origin = (process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(req.url).origin).replace(/\/$/, "");
  const token = new URL(req.url).searchParams.get("token") || "";
  const user = await consumeMagicLinkToken(token);
  if (!user) {
    return NextResponse.redirect(`${origin}/login?error=invalid_magic_link`);
  }

  const { token: sessionToken, defaultProjectId } = await createSessionForUser(user, false);
  const res = NextResponse.redirect(`${origin}/?project=${encodeURIComponent(defaultProjectId)}`);
  setSessionCookie(res, sessionToken);
  return res;
}
