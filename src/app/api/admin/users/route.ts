import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { listAdminUsers } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const sp = req.nextUrl.searchParams;
  const res = await listAdminUsers({
    q: sp.get("q") || "",
    planTier: sp.get("planTier") || "all",
    page: Number(sp.get("page") || 1),
    pageSize: Number(sp.get("pageSize") || 20),
  });
  return NextResponse.json({ success: true, ...res });
}
