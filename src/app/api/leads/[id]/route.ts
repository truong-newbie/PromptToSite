import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { deleteLeadById, updateLeadDetails } from "@/lib/store";
import { LeadStatus } from "@/lib/types";
import { applyLeadSoftCap } from "@/lib/quota";

export const dynamic = "force-dynamic";

const ALLOWED_STATUS: LeadStatus[] = ["new", "contacted", "closed"];

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

    const body = await req.json();
    const patch: { status?: LeadStatus; staffNote?: string | null; followUpAt?: string | null } = {};

    if (body.status !== undefined) {
      const status = body.status as LeadStatus;
      if (!ALLOWED_STATUS.includes(status)) {
        return NextResponse.json({ error: "Trạng thái không hợp lệ" }, { status: 400 });
      }
      patch.status = status;
    }
    if (body.staffNote !== undefined) {
      patch.staffNote = body.staffNote === null ? null : String(body.staffNote).trim().slice(0, 500);
    }
    if (body.followUpAt !== undefined) {
      const raw = body.followUpAt === null ? "" : String(body.followUpAt).trim();
      patch.followUpAt = raw ? raw.slice(0, 40) : null;
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "Không có dữ liệu cần cập nhật" }, { status: 400 });
    }

    const updated = await updateLeadDetails(params.id, patch, user.id);
    if (!updated) return NextResponse.json({ error: "Không tìm thấy khách hàng" }, { status: 404 });
    const [visible] = await applyLeadSoftCap(user.id, [updated]);
    return NextResponse.json({ success: true, lead: visible });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Cập nhật thất bại" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

    const ok = await deleteLeadById(params.id, user.id);
    if (!ok) return NextResponse.json({ error: "Không tìm thấy khách hàng" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Xóa thất bại" }, { status: 500 });
  }
}

