"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Loader2, Receipt, Search } from "lucide-react";
import type { AdminOrderRow } from "@/lib/store/admin";
import { PLAN_LABELS, exportCsvUtf8, formatDateTimeVi, formatVnd } from "./admin-utils";

interface Props {
  onNotify: (msg: string, isError?: boolean) => void;
}

const STATUS_BADGE: Record<AdminOrderRow["status"], { label: string; cls: string }> = {
  paid: { label: "Đã thanh toán", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  pending: { label: "Đang chờ", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  canceled: { label: "Đã hủy", cls: "bg-slate-100 text-slate-600 border-slate-200" },
};

export function OrdersTab({ onNotify }: Props) {
  const [items, setItems] = useState<AdminOrderRow[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({ totalPaidAmount: 0, paidCount: 0, pendingCount: 0, canceledCount: 0 });
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);

  const pageSize = 15;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ q, status, page: String(page), pageSize: String(pageSize) });
      const res = await fetch(`/api/admin/orders?${qs.toString()}`);
      const d = await res.json();
      if (res.ok && d.success) {
        setItems(d.items || []);
        setTotal(Number(d.total || 0));
        if (d.summary) setSummary(d.summary);
      } else {
        onNotify(d.error || "Không tải được danh sách đơn PayOS.", true);
      }
    } catch {
      onNotify("Lỗi kết nối khi tải đơn PayOS.", true);
    } finally {
      setLoading(false);
    }
  }, [q, status, page, onNotify]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 180);
    return () => clearTimeout(t);
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-soft">
          <p className="text-xs text-slate-500">Tổng đã thu (Paid)</p>
          <p className="text-xl font-black text-emerald-700 mt-0.5">{formatVnd(summary.totalPaidAmount)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-soft">
          <p className="text-xs text-slate-500">Đơn thành công</p>
          <p className="text-xl font-black text-slate-900 mt-0.5">{summary.paidCount} đơn</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-soft">
          <p className="text-xs text-slate-500">Đang chờ / Đã hủy</p>
          <p className="text-xl font-black text-slate-900 mt-0.5">
            {summary.pendingCount} <span className="text-sm font-semibold text-slate-400">/ {summary.canceledCount}</span>
          </p>
        </div>
      </div>

      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4 shadow-soft">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-blue-600" />
              Lịch sử giao dịch PayOS ({total})
            </h2>
            <p className="text-[11px] text-slate-500">Chế độ chỉ đọc (đối soát tự động qua PayOS Webhook &amp; Polling)</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm mã đơn hoặc email..."
                className="field pl-9 py-2 text-xs"
              />
            </div>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Lọc trạng thái đơn"
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 min-h-[40px]"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="paid">Đã thanh toán</option>
              <option value="pending">Đang chờ</option>
              <option value="canceled">Đã hủy</option>
            </select>

            <button
              type="button"
              onClick={() =>
                exportCsvUtf8(
                  "orders-payos.csv",
                  ["Mã đơn", "Email", "Gói", "Số tiền", "Trạng thái", "Tạo lúc", "Thanh toán lúc"],
                  items.map((o) => [
                    o.orderCode,
                    o.userEmail,
                    o.planTier,
                    o.amount,
                    o.status,
                    formatDateTimeVi(o.createdAt),
                    formatDateTimeVi(o.paidAt),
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
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" /> Đang tải giao dịch...
          </div>
        ) : items.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">Chưa có giao dịch PayOS nào khớp bộ lọc.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[700px]">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="py-2 pr-3">Mã đơn</th>
                  <th className="py-2 px-3">Khách hàng</th>
                  <th className="py-2 px-3">Gói</th>
                  <th className="py-2 px-3">Số tiền</th>
                  <th className="py-2 px-3">Trạng thái</th>
                  <th className="py-2 pl-3">Thời gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((o) => {
                  const badge = STATUS_BADGE[o.status] || STATUS_BADGE.pending;
                  return (
                    <tr key={o.id}>
                      <td className="py-2.5 pr-3 font-mono font-bold text-slate-900">#{o.orderCode}</td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-800">{o.userName}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{o.userEmail}</p>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-700">{PLAN_LABELS[o.planTier] || o.planTier}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{formatVnd(o.amount)}</td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-[11px] text-slate-500 font-mono">
                        {formatDateTimeVi(o.paidAt || o.createdAt)}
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
    </div>
  );
}
