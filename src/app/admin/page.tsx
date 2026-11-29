import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { resolveIsAdminUser } from "@/lib/admin-auth";
import { getAdminOverview } from "@/lib/store";
import { AdminClient } from "@/components/admin/AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!(await resolveIsAdminUser(user))) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-7 text-center space-y-3 shadow-soft">
          <h1 className="text-lg font-extrabold text-slate-900">Không có quyền truy cập</h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            Trang quản trị chỉ dành cho tài khoản quản trị viên (cấu hình trong <code className="font-mono">ADMIN_EMAILS</code>).
          </p>
          <Link href="/" className="btn-primary inline-flex px-5 py-2.5 text-xs">
            Quay lại Web Studio
          </Link>
        </div>
      </div>
    );
  }

  const data = await getAdminOverview();
  return <AdminClient initialData={data} />;
}
