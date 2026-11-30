import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getAdminOverview } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;
  const overview = await getAdminOverview();
  return NextResponse.json({ success: true, ...overview });
}
