"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Loader2, RotateCcw, Search, ShieldCheck } from "lucide-react";
import type { AdminUserRow } from "@/lib/store/admin";
import type { PlanTier } from "@/lib/types";
import { PLAN_LABELS, exportCsvUtf8, formatDateVi } from "./admin-utils";

interface Props {
  onNotify: (msg: string, isError?: boolean) => void;
}

export function UsersTab({ onNotify }: Props) {
  const [items, setItems] = useState<AdminUserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [planFilter, setPlanFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [draftTier, setDraftTier] = useState<Record<string, PlanTier>>({});
  const [draftMonths, setDraftMonths] = useState<Record<string, number>>({});

  const pageSize = 15;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        q,
        planTier: planFilter,
        page: String(page),
        pageSize: String(pageSize),
      });
      const res = await fetch(`/api/admin/users?${qs.toString()}`);
      const d = await res.json();
      if (res.ok && d.success) {
        setItems(d.items || []);
        setTotal(Number(d.total || 0));
      } else {
        onNotify(d.error || "Không tải được danh sách người dùng.", true);
      }
    } catch {
      onNotify("Lỗi kết nối khi tải danh sách người dùng.", true);
    } finally {
      setLoading(false);
    }
  }, [q, planFilter, page, onNotify]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 180);
    return () => clearTimeout(t);
  }, [load]);

  const handleApplyPlan = async (u: AdminUserRow) => {
    const planTier = draftTier[u.id] || u.planTier;
    const months = draftMonths[u.id] || 1;
    setBusyId(u.id);
    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_plan", userId: u.id, planTier, months }),
      });
      const d = await res.json();
      if (res.ok && d.success) {
        onNotify(`Đã cập nhật gói ${PLAN_LABELS[planTier]} (${months} tháng) cho ${u.email}.`);
        await load();
      } else {
        onNotify(d.error || "Không cập nhật được gói.", true);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleResetAi = async (u: AdminUserRow) => {
    setBusyId(u.id);
    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_ai", userId: u.id }),
      });
      const d = await res.json();
      if (res.ok && d.success) {
        onNotify(`Đã reset lượt AI tháng này về 0 cho ${u.email}.`);
        await load();
      } else {
        onNotify(d.error || "Không reset được lượt AI.", true);
      }
    } finally {
      setBusyId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4 shadow-soft">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600" />
          Người dùng &amp; Gói cước ({total})
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm email hoặc tên..."
              className="field pl-9 py-2 text-xs"
            />
          </div>

          <select
            value={planFilter}
            onChange={(e) => {
              setPlanFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Lọc theo gói"
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 min-h-[40px]"
          >
            <option value="all">Tất cả gói</option>
            <option value="free">Free Trial</option>
            <option value="starter">Starter</option>
            <option value="pro">Pro Marketer</option>
            <option value="agency">Agency</option>
          </select>

          <button
            type="button"
            onClick={() =>
              exportCsvUtf8(
                "users-prompttosite.csv",
                ["Email", "Họ tên", "Gói", "AI đã dùng", "AI còn lại", "Dự án", "Leads", "Hết hạn gói", "Ngày tạo"],
                items.map((u) => [
                  u.email,
                  u.fullName,
                  u.planTier,
                  u.aiUsedThisMonth,
                  u.aiCreditsRemaining,
                  u.projectsCount,
                  u.leadsCount,
                  formatDateVi(u.currentPeriodEnd),
                  formatDateVi(u.createdAt),
                ])
              )
            }
            className="btn-ghost px-3 py-2 text-xs min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" /> Xuất CSV
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-blue-600" /> Đang tải dữ liệu...
        </div>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-500">Không tìm thấy người dùng phù hợp.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-100 text-slate-500">
                <th className="py-2 pr-3">Tài khoản</th>
                <th className="py-2 px-3">Dự án / Leads</th>
                <th className="py-2 px-3">AI tháng này</th>
                <th className="py-2 px-3">Hạn gói</th>
                <th className="py-2 pl-3">Cập nhật gói &amp; Hỗ trợ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((u) => {
                const selectedTier = draftTier[u.id] || u.planTier;
                const selectedMonths = draftMonths[u.id] || 1;
                return (
                  <tr key={u.id}>
                    <td className="py-3 pr-3">
                      <p className="font-bold text-slate-900">{u.fullName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-700">
                      {u.projectsCount} dự án • {u.leadsCount} leads
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-mono font-bold text-slate-800">{u.aiUsedThisMonth}</span>
                      <span className="text-slate-400"> / còn {u.aiCreditsRemaining}</span>
                    </td>
                    <td className="py-3 px-3 text-slate-500 font-mono">{formatDateVi(u.currentPeriodEnd)}</td>
                    <td className="py-3 pl-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          value={selectedTier}
                          disabled={busyId === u.id}
                          onChange={(e) => setDraftTier((p) => ({ ...p, [u.id]: e.target.value as PlanTier }))}
                          aria-label={`Chọn gói cho ${u.email}`}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          <option value="free">Free</option>
                          <option value="starter">Starter</option>
                          <option value="pro">Pro</option>
                          <option value="agency">Agency</option>
                        </select>
                        <select
                          value={selectedMonths}
                          disabled={busyId === u.id}
                          onChange={(e) => setDraftMonths((p) => ({ ...p, [u.id]: Number(e.target.value) }))}
                          aria-label={`Số tháng cho ${u.email}`}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          <option value={1}>1 tháng</option>
                          <option value={3}>3 tháng</option>
                          <option value={6}>6 tháng</option>
                          <option value={12}>12 tháng</option>
                        </select>
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => void handleApplyPlan(u)}
                          className="btn-primary px-2.5 py-1.5 text-[11px]"
                        >
                          Áp dụng
                        </button>
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => void handleResetAi(u)}
                          title="Đưa lượt AI tháng về 0"
                          className="btn-ghost px-2.5 py-1.5 text-[11px]"
                        >
                          <RotateCcw className="w-3 h-3" /> Reset AI
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
          <span>
            Trang {page} / {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-ghost px-3 py-1.5 text-xs disabled:opacity-40"
            >
              Trước
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-ghost px-3 py-1.5 text-xs disabled:opacity-40"
            >
              Sau
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
