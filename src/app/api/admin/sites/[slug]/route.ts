import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { isValidPublishSlug } from "@/lib/marketing";
import { deletePublished } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, { params }: { params: { slug: string } }) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  const slug = String(params.slug || "").trim();
  if (!isValidPublishSlug(slug)) {
    return NextResponse.json({ error: "Slug trang xuất bản không hợp lệ." }, { status: 400 });
  }

  const deleted = await deletePublished(slug);
  if (!deleted) {
    return NextResponse.json({ error: "Không tìm thấy trang xuất bản." }, { status: 404 });
  }
  return NextResponse.json({ success: true, slug });
}
