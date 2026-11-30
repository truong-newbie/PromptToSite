"use client";

import React from "react";
import { Banknote, FolderKanban, Globe, Receipt, ShieldAlert, TrendingUp, Users } from "lucide-react";
import type { AdminOverviewData } from "@/lib/store/admin";
import type { PlanTier } from "@/lib/types";
import { PLAN_LABELS, formatDateTimeVi, formatVnd } from "./admin-utils";

const PLAN_ORDER: PlanTier[] = ["free", "starter", "pro", "agency"];
const PLAN_BAR_COLORS: Record<PlanTier, string> = {
  free: "bg-slate-400",
  starter: "bg-sky-500",
  pro: "bg-blue-600",
  agency: "bg-indigo-600",
};

export function OverviewTab({ data }: { data: AdminOverviewData }) {
  const maxRev = Math.max(1, ...data.dailySeries.map((d) => d.revenue));
  const totalPlanUsers = Math.max(
    1,
    PLAN_ORDER.reduce((sum, tier) => sum + (data.planBreakdown[tier] || 0), 0)
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1 shadow-soft">
          <p className="text-xs text-slate-500 flex items-center justify-between">
            Doanh thu tháng này <TrendingUp className="w-4 h-4 text-emerald-600" />
          </p>
          <p className="text-2xl font-black text-slate-900">{formatVnd(data.stats.revenueThisMonth)}</p>
          <p className="text-[11px] text-slate-500">Tổng đã thu: {formatVnd(data.stats.totalRevenuePaid)}</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1 shadow-soft">
          <p className="text-xs text-slate-500 flex items-center justify-between">
            Đơn PayOS thành công <Banknote className="w-4 h-4 text-blue-600" />
          </p>
          <p className="text-2xl font-black text-slate-900">{data.stats.paidOrdersCount}</p>
          <p className="text-[11px] text-slate-500">Đang chờ xử lý: {data.stats.pendingOrdersCount} đơn</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1 shadow-soft">
          <p className="text-xs text-slate-500 flex items-center justify-between">
            Tổng người dùng <Users className="w-4 h-4 text-indigo-600" />
          </p>
          <p className="text-2xl font-black text-slate-900">{data.stats.totalUsers}</p>
          <p className="text-[11px] text-slate-500">
            {data.stats.totalProjects} dự án • {data.stats.totalLeads} leads
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1 shadow-soft">
          <p className="text-xs text-slate-500 flex items-center justify-between">
            Trang xuất bản / Cờ <Globe className="w-4 h-4 text-amber-600" />
          </p>
          <p className="text-2xl font-black text-slate-900">
            {data.stats.totalPublished}{" "}
            <span className="text-sm font-extrabold text-rose-600">/ {data.stats.totalFlags} cờ</span>
          </p>
          <p className="text-[11px] text-slate-500">Kiểm duyệt &amp; trang đang công khai</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-5 space-y-4 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Doanh thu PayOS 14 ngày gần nhất</h2>
              <p className="text-[11px] text-slate-500">Đơn vị: VNĐ (di chuột vào cột để xem chi tiết ngày)</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
              <FolderKanban className="w-3.5 h-3.5" /> 14 ngày
            </span>
          </div>

          <div className="h-44 flex items-end gap-1.5 pt-4 border-b border-slate-100 pb-2">
            {data.dailySeries.map((pt) => {
              const pct = pt.revenue > 0 ? Math.max(8, Math.round((pt.revenue / maxRev) * 100)) : 4;
              return (
                <div key={pt.date} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                  <div
                    title={`${pt.date}: ${formatVnd(pt.revenue)} • ${pt.newUsers} user mới`}
                    className={`w-full max-w-[28px] rounded-t-lg transition-all ${
                      pt.revenue > 0 ? "bg-blue-600 group-hover:bg-indigo-600" : "bg-slate-200"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                  <span className="text-[9px] text-slate-400 mt-1.5 font-mono hidden sm:block">
                    {pt.date.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 shadow-soft">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Phân bổ gói cước</h2>
            <p className="text-[11px] text-slate-500">Tính theo trạng thái hiệu lực hiện tại</p>
          </div>
          <div className="space-y-3">
            {PLAN_ORDER.map((tier) => {
              const count = data.planBreakdown[tier] || 0;
              const pct = Math.round((count / totalPlanUsers) * 100);
              return (
                <div key={tier} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{PLAN_LABELS[tier]}</span>
                    <span className="font-mono text-slate-500">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full ${PLAN_BAR_COLORS[tier]}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3 shadow-soft">
        <h2 className="text-sm font-extrabold text-slate-900">Hoạt động gần đây</h2>
        {data.recentEvents.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">Chưa có giao dịch hoặc cờ kiểm duyệt nào gần đây.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.recentEvents.map((ev) => (
              <div key={ev.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      ev.kind === "order" ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                    }`}
                  >
                    {ev.kind === "order" ? <Receipt className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{ev.title}</p>
                    <p className="text-[11px] text-slate-500 truncate">{ev.subtitle}</p>
                  </div>
                </div>
                <span className="text-[11px] text-slate-400 font-mono">{formatDateTimeVi(ev.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
