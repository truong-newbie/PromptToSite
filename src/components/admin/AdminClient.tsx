"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, FolderKanban, Globe, Search, ShieldAlert, ShieldCheck, Users } from "lucide-react";
import { PromptToSiteLogo } from "@/components/Logo";
import type { AdminOverviewData } from "@/lib/store/admin";
import { PlanTier } from "@/lib/types";

export function AdminClient({ initialData }: { initialData: AdminOverviewData }) {
  const [data, setData] = useState<AdminOverviewData>(initialData);
  const [query, setQuery] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filteredUsers = data.users.filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return u.email.toLowerCase().includes(q) || u.fullName.toLowerCase().includes(q);
  });

  const handlePlanChange = async (userId: string, planTier: PlanTier) => {
    setUpdatingId(userId);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, planTier, months: 1 }),
      });
      const d = await res.json();
      if (res.ok && d.success) {
        setData((prev) => ({
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? { ...u, planTier } : u)),
        }));
        setNotice(`Đã cập nhật gói ${planTier.toUpperCase()} thành công.`);
      } else {
        setNotice(d.error || "Không cập nhật được gói.");
      }
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 overflow-x-hidden">
      <header className="h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <PromptToSiteLogo className="w-8 h-8" />
          <div>
            <span className="font-extrabold text-slate-900 text-sm">
              PromptToSite <span className="text-blue-600">Admin</span>
            </span>
            <p className="text-[11px] text-slate-500">Quản trị người dùng, gói cước &amp; kiểm duyệt nội dung</p>
          </div>
        </div>
        <Link href="/" className="btn-primary px-4 py-2 text-xs">
          <ArrowLeft className="w-3.5 h-3.5" /> Về Web Studio
        </Link>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {notice && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-800">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
            <p className="text-xs text-slate-500 flex items-center justify-between">
              Người dùng <Users className="w-4 h-4 text-blue-600" />
            </p>
            <p className="text-2xl font-black text-slate-900">{data.stats.totalUsers}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
            <p className="text-xs text-slate-500 flex items-center justify-between">
              Dự án <FolderKanban className="w-4 h-4 text-indigo-600" />
            </p>
            <p className="text-2xl font-black text-slate-900">{data.stats.totalProjects}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
            <p className="text-xs text-slate-500 flex items-center justify-between">
              Trang xuất bản <Globe className="w-4 h-4 text-emerald-600" />
            </p>
            <p className="text-2xl font-black text-slate-900">{data.stats.totalPublished}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
            <p className="text-xs text-slate-500 flex items-center justify-between">
              Tổng Leads / Cờ <ShieldAlert className="w-4 h-4 text-amber-600" />
            </p>
            <p className="text-2xl font-black text-slate-900">
              {data.stats.totalLeads} <span className="text-sm text-rose-600">/ {data.stats.totalFlags}</span>
            </p>
          </div>
        </div>

        <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              Danh sách tài khoản &amp; Nâng gói thủ công ({filteredUsers.length})
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm theo email hoặc tên..."
                className="field pl-9 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="py-2 pr-3">Tài khoản</th>
                  <th className="py-2 px-3">Dự án</th>
                  <th className="py-2 px-3">Leads</th>
                  <th className="py-2 px-3">Gói cước (1 tháng)</th>
                  <th className="py-2 pl-3">Ngày tạo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-bold text-slate-900">{u.fullName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
                    </td>
                    <td className="py-2.5 px-3 font-semibold">{u.projectsCount}</td>
                    <td className="py-2.5 px-3 font-semibold">{u.leadsCount}</td>
                    <td className="py-2.5 px-3">
                      <select
                        value={u.planTier}
                        disabled={updatingId === u.id}
                        onChange={(e) => void handlePlanChange(u.id, e.target.value as PlanTier)}
                        aria-label={`Đổi gói cho ${u.email}`}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="free">Free Trial</option>
                        <option value="starter">Starter (199k)</option>
                        <option value="pro">Pro Marketer (499k)</option>
                        <option value="agency">Agency (1.299k)</option>
                      </select>
                    </td>
                    <td className="py-2.5 pl-3 text-slate-500">
                      {new Date(u.createdAt).toLocaleDateString("vi-VN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {data.flags.length > 0 && (
          <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-3">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              Nhật ký kiểm duyệt nội dung ({data.flags.length})
            </h2>
            <div className="space-y-2">
              {data.flags.map((f) => (
                <div key={f.id} className="rounded-xl bg-rose-50/60 border border-rose-200 p-3 text-xs flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-bold text-rose-900">{f.reason}</p>
                    {f.matched && <p className="text-[11px] text-rose-700 font-mono">Từ khóa: {f.matched}</p>}
                  </div>
                  <span className="text-[11px] text-slate-500">{new Date(f.createdAt).toLocaleString("vi-VN")}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
