"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, Inbox, Phone, Search, Trash2 } from "lucide-react";
import { LeadStatus, LeadSubmission } from "@/lib/types";

const STATUS_LABELS: Record<LeadStatus, { label: string; badgeClass: string }> = {
  new: { label: "Mới", badgeClass: "bg-blue-50 text-blue-700 border-blue-200" },
  contacted: { label: "Đã gọi", badgeClass: "bg-amber-50 text-amber-700 border-amber-200" },
  closed: { label: "Đã chốt", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

interface Props {
  leads: LeadSubmission[];
  leadQuota?: { used: number; limit: number; lockedCount: number; planName: string };
  currentProjectId?: string;
  projects?: { id: string; name: string }[];
  onLeadsChange?: (next: LeadSubmission[]) => void;
}

export function LeadsPanel({ leads, leadQuota, currentProjectId, projects = [], onLeadsChange }: Props) {
  const [query, setQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>(currentProjectId || "all");
  const [utmFilter, setUtmFilter] = useState<string>("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const utmSources = useMemo(() => {
    const set = new Set<string>();
    for (const l of leads) {
      if (l.attribution?.utmSource) set.add(l.attribution.utmSource);
    }
    return Array.from(set).sort();
  }, [leads]);

  useEffect(() => {
    try {
      const savedQ = sessionStorage.getItem("p2s_crm_query");
      if (savedQ) setQuery(savedQ);
    } catch {}
  }, []);

  const updateQuery = (next: string) => {
    setQuery(next);
    try {
      sessionStorage.setItem("p2s_crm_query", next);
    } catch {}
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((l) => {
      if (projectFilter !== "all" && l.projectId && l.projectId !== projectFilter) return false;
      if (utmFilter === "__direct__" && l.attribution?.utmSource) return false;
      if (utmFilter !== "all" && utmFilter !== "__direct__" && l.attribution?.utmSource !== utmFilter) return false;
      if (!q) return true;
      return (
        l.fullName.toLowerCase().includes(q) ||
        l.phone.includes(q) ||
        (l.note || "").toLowerCase().includes(q) ||
        (l.projectName || "").toLowerCase().includes(q) ||
        (l.attribution?.utmSource || "").toLowerCase().includes(q) ||
        (l.attribution?.utmCampaign || "").toLowerCase().includes(q)
      );
    });
  }, [leads, query, projectFilter, utmFilter]);

  const handleStatusChange = async (leadId: string, status: LeadStatus) => {
    const res = await fetch(`/api/leads/${encodeURIComponent(leadId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (data.success && onLeadsChange) {
      onLeadsChange(leads.map((l) => (l.id === leadId ? { ...l, status } : l)));
    }
  };

  const handleDeleteLead = async (lead: LeadSubmission) => {
    const res = await fetch(`/api/leads/${encodeURIComponent(lead.id)}`, { method: "DELETE" });
    setConfirmDeleteId(null);
    if (res.ok && onLeadsChange) {
      onLeadsChange(leads.filter((l) => l.id !== lead.id));
    }
  };

  const handleDownloadCsv = async () => {
    setExportError(null);
    const qs = projectFilter && projectFilter !== "all"
      ? `&projectId=${encodeURIComponent(projectFilter)}`
      : "";
    const res = await fetch(`/api/leads?export=csv${qs}`);
    if (res.status === 402) {
      const data = await res.json();
      setExportError(data.error || "Vui lòng nâng cấp gói để xuất toàn bộ CRM.");
      return;
    }
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `PromptToSite_Leads_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="p-4 space-y-3 border-b border-slate-100">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Khách hàng tiềm năng</h3>
            <p className="text-[11px] text-slate-400">Quản lý trạng thái tư vấn & bảo vệ dữ liệu cá nhân</p>
          </div>
          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 ring-1 ring-emerald-200 px-2.5 py-1 rounded-full">
            {filtered.length} khách
          </span>
        </div>

        {leadQuota && leadQuota.lockedCount > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 leading-relaxed">
            Đã khóa {leadQuota.lockedCount} lead vượt hạn mức {leadQuota.limit}/tháng gói {leadQuota.planName}.{" "}
            <a className="font-bold underline" href="/pricing">
              Nâng cấp để mở khóa
            </a>
          </div>
        )}

        {exportError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700 flex items-center justify-between gap-2">
            <span>{exportError}</span>
            <Link className="font-bold underline flex-shrink-0" href="/pricing">
              Nâng cấp
            </Link>
          </div>
        )}

        {projects.length > 0 && (
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="field py-1.5 text-xs"
            aria-label="Lọc theo dự án"
          >
            <option value="all">Tất cả dự án ({leads.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                Dự án: {p.name}
              </option>
            ))}
          </select>
        )}

        {utmSources.length > 0 && (
          <select
            value={utmFilter}
            onChange={(e) => setUtmFilter(e.target.value)}
            className="field py-1.5 text-xs"
            aria-label="Lọc theo nguồn UTM"
          >
            <option value="all">Mọi nguồn truy cập</option>
            {utmSources.map((src) => (
              <option key={src} value={src}>
                Nguồn UTM: {src}
              </option>
            ))}
            <option value="__direct__">Truy cập trực tiếp (không có UTM)</option>
          </select>
        )}

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => updateQuery(e.target.value)}
              placeholder="Tìm theo tên, SĐT, nhu cầu"
              className="field pl-9 py-2 text-xs"
            />
          </div>
          <button type="button" onClick={handleDownloadCsv} className="btn-primary px-3 text-xs">
            <Download className="w-3.5 h-3.5" />
            Excel
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {leads.length === 0 ? (
          <div className="text-center py-16 px-6 space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <Inbox className="w-7 h-7" />
            </div>
            <p className="text-sm font-semibold text-slate-700">Chưa có khách nào đăng ký</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Điền thử Họ tên và Số điện thoại vào form ở trang xem trước bên phải, dữ liệu sẽ xuất hiện tại đây.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-10">Không tìm thấy khách phù hợp.</p>
        ) : (
          filtered.map((l) => {
            const st = l.status || "new";
            const stCfg = STATUS_LABELS[st] || STATUS_LABELS.new;
            return (
              <div key={l.id} className="p-3.5 rounded-2xl bg-white ring-1 ring-slate-200 shadow-soft space-y-2.5 animate-fade-up">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white text-sm font-bold flex items-center justify-center flex-shrink-0">
                    {Array.from(l.fullName.trim())[0]?.toUpperCase() || "K"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-slate-900 text-sm truncate">{l.fullName}</p>
                      <span className="text-[10px] text-slate-400 flex-shrink-0">{l.submittedAt}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">{l.projectName}</p>
                  </div>
                </div>

                {l.note && <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2 leading-relaxed">{l.note}</p>}

                {(l.attribution?.utmSource || l.attribution?.utmCampaign || l.attribution?.selectedPackage) && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    {l.attribution.utmSource && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                        UTM: {l.attribution.utmSource}
                        {l.attribution.utmCampaign ? ` · ${l.attribution.utmCampaign}` : ""}
                      </span>
                    )}
                    {l.attribution.selectedPackage && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                        Gói: {l.attribution.selectedPackage}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <select
                    value={st}
                    onChange={(e) => handleStatusChange(l.id, e.target.value as LeadStatus)}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${stCfg.badgeClass} focus:outline-none cursor-pointer`}
                    aria-label="Trạng thái khách hàng"
                  >
                    <option value="new">● Mới tiếp nhận</option>
                    <option value="contacted">● Đã gọi tư vấn</option>
                    <option value="closed">✓ Đã chốt đơn</option>
                  </select>

                  {confirmDeleteId === l.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDeleteLead(l)}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 transition"
                      >
                        Xác nhận xóa
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold hover:bg-slate-200 transition"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(l.id)}
                      className="px-2 py-1 rounded-lg text-[11px] text-slate-500 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      title="Xóa dữ liệu khách hàng (Tuân thủ Luật BVDLCN)"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Xóa dữ liệu</span>
                    </button>
                  )}
                </div>

                {l.locked ? (
                  <a href="/pricing" className="flex items-center justify-between rounded-lg bg-amber-50 text-amber-800 px-3 py-2 text-xs font-bold">
                    <span className="font-mono">{l.phone}</span>
                    <span>Nâng cấp để mở khóa</span>
                  </a>
                ) : (
                  <a
                    href={`tel:${l.phone}`}
                    className="flex items-center justify-between rounded-lg bg-blue-50 text-blue-700 px-3 py-2 text-xs font-bold hover:bg-blue-100 transition"
                  >
                    <span className="font-mono">{l.phone}</span>
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      Gọi ngay
                    </span>
                  </a>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
