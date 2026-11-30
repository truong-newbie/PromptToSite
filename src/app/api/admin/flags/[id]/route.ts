import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { deleteAdminFlag } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const id = String(params.id || "").trim();
  if (!id) {
    return NextResponse.json({ error: "Thiếu mã cờ kiểm duyệt." }, { status: 400 });
  }

  const deleted = await deleteAdminFlag(id);
  if (!deleted) {
    return NextResponse.json({ error: "Không tìm thấy cờ kiểm duyệt." }, { status: 404 });
  }
  return NextResponse.json({ success: true, id });
}
