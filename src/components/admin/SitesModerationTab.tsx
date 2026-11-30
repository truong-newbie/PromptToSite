"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, Globe, Loader2, Search, ShieldAlert, Trash2 } from "lucide-react";
import type { AdminFlagRow, AdminSiteRow } from "@/lib/store/admin";
import { formatDateTimeVi } from "./admin-utils";

interface Props {
  onNotify: (msg: string, isError?: boolean) => void;
  onConfirmAction: (opts: {
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  }) => void;
  onDataMutated: () => void;
}

export function SitesModerationTab({ onNotify, onConfirmAction, onDataMutated }: Props) {
  const [sites, setSites] = useState<AdminSiteRow[]>([]);
  const [flags, setFlags] = useState<AdminFlagRow[]>([]);
  const [totalSites, setTotalSites] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const pageSize = 15;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ q, page: String(page), pageSize: String(pageSize) });
      const res = await fetch(`/api/admin/sites?${qs.toString()}`);
      const d = await res.json();
      if (res.ok && d.success) {
        setSites(d.items || []);
        setTotalSites(Number(d.total || 0));
        setFlags(d.flags || []);
      } else {
        onNotify(d.error || "Không tải được danh sách trang xuất bản.", true);
      }
    } catch {
      onNotify("Lỗi kết nối khi tải danh sách trang & kiểm duyệt.", true);
    } finally {
      setLoading(false);
    }
  }, [q, page, onNotify]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 180);
    return () => clearTimeout(t);
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(totalSites / pageSize));

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4 shadow-soft">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-600" />
              Trang đã xuất bản &amp; Tên miền riêng ({totalSites})
            </h2>
            <p className="text-[11px] text-slate-500">Gỡ xuất bản sẽ hạ trang `/s/[slug]` về 404 ngay mà không xóa dự án gốc của user</p>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm slug, thương hiệu, domain..."
              className="field pl-9 py-2 text-xs"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" /> Đang tải trang xuất bản...
          </div>
        ) : sites.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">Chưa có trang nào đang xuất bản.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[740px]">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="py-2 pr-3">Thương hiệu &amp; Slug</th>
                  <th className="py-2 px-3">Chủ sở hữu</th>
                  <th className="py-2 px-3">Tên miền riêng</th>
                  <th className="py-2 px-3">Cập nhật</th>
                  <th className="py-2 pl-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sites.map((s) => (
                  <tr key={s.slug}>
                    <td className="py-2.5 pr-3">
                      <p className="font-bold text-slate-900">{s.brandName}</p>
                      <a
                        href={`/s/${s.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-blue-600 hover:underline"
                      >
                        /s/{s.slug} <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-slate-800">{s.ownerName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{s.ownerEmail}</p>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">
                      {s.customDomain ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                          {s.customDomain} ({s.domainStatus || "pending"})
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-500 font-mono">{formatDateTimeVi(s.updatedAt)}</td>
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onConfirmAction({
                            title: `Gỡ trang "/s/${s.slug}"?`,
                            message: `Trang của "${s.brandName}" (${s.ownerEmail}) sẽ lập tức trả về 404. Dự án trong Studio vẫn được giữ nguyên.`,
                            confirmLabel: "Gỡ xuất bản",
                            onConfirm: async () => {
                              const res = await fetch(`/api/admin/sites/${encodeURIComponent(s.slug)}`, { method: "DELETE" });
                              const d = await res.json();
                              if (res.ok && d.success) {
                                onNotify(`Đã gỡ trang /s/${s.slug}.`);
                                await load();
                                onDataMutated();
                              } else {
                                onNotify(d.error || "Không gỡ được trang.", true);
                              }
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-[11px] font-bold transition"
                      >
                        <Trash2 className="w-3 h-3" /> Gỡ trang
                      </button>
                    </td>
                  </tr>
                ))}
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

      <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-3 shadow-soft">
        <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-600" />
          Hàng đợi cờ kiểm duyệt ({flags.length})
        </h2>
        {flags.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">Không có cờ kiểm duyệt nào đang chờ xử lý.</p>
        ) : (
          <div className="space-y-2">
            {flags.map((f) => (
              <div
                key={f.id}
                className="rounded-xl bg-rose-50/60 border border-rose-200 p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-rose-900">{f.reason}</p>
                  {f.matched && <p className="text-[11px] text-rose-700 font-mono">Từ khóa: {f.matched}</p>}
                  <p className="text-[11px] text-slate-500 font-mono">
                    {formatDateTimeVi(f.createdAt)} {f.projectId ? `• Project: ${f.projectId}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onConfirmAction({
                      title: "Đánh dấu đã xử lý cờ kiểm duyệt?",
                      message: `Cờ "${f.reason}" sẽ được xóa khỏi hàng đợi kiểm duyệt.`,
                      confirmLabel: "Đã xử lý",
                      onConfirm: async () => {
                        const res = await fetch(`/api/admin/flags/${encodeURIComponent(f.id)}`, { method: "DELETE" });
                        const d = await res.json();
                        if (res.ok && d.success) {
                          onNotify("Đã đánh dấu xử lý cờ kiểm duyệt.");
                          await load();
                          onDataMutated();
                        } else {
                          onNotify(d.error || "Không xóa được cờ.", true);
                        }
                      },
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold transition flex-shrink-0 min-h-[40px]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Đánh dấu đã xử lý
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
