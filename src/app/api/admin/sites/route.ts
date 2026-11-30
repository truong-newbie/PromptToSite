import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { listAdminFlags, listAdminSites } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const sp = req.nextUrl.searchParams;
  const [sitesRes, flags] = await Promise.all([
    listAdminSites({
      q: sp.get("q") || "",
      page: Number(sp.get("page") || 1),
      pageSize: Number(sp.get("pageSize") || 20),
    }),
    listAdminFlags(50),
  ]);

  return NextResponse.json({ success: true, ...sitesRes, flags });
}
