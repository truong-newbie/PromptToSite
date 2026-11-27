"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, Check, Copy, Download, ExternalLink, Inbox, MessageCircle, Phone, QrCode, Search, Sparkles, StickyNote, Trash2 } from "lucide-react";
import { LeadStatus, LeadSubmission } from "@/lib/types";
import { formatVnd } from "@/lib/vietqr";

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

function toZaloPhoneUrl(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.startsWith("84") && digits.length >= 10) {
    return `https://zalo.me/0${digits.slice(2)}`;
  }
  return `https://zalo.me/${digits}`;
}

function buildSalesScripts(l: LeadSubmission): { title: string; text: string }[] {
  const pkg = l.attribution?.selectedPackage ? ` về ${l.attribution.selectedPackage}` : "";
  const brand = l.projectName || "bên mình";
  return [
    {
      title: "1. Chào hỏi nhanh",
      text: `Chào anh/chị ${l.fullName}, em nhắn từ ${brand}. Em vừa nhận được đăng ký tư vấn${pkg} của mình. Anh/chị tiện nghe máy hoặc trao đổi qua Zalo lúc này không ạ?`,
    },
    {
      title: "2. Gửi báo giá & giữ ưu đãi",
      text: `Dạ chào ${l.fullName}, gửi anh/chị thông tin chi tiết${pkg} tại ${brand}. Đăng ký trong hôm nay đang có ưu đãi giữ suất — mình cần em hỗ trợ chọn gói phù hợp nhất không ạ?`,
    },
    {
      title: "3. Nhắc hẹn sau 24h",
      text: `Chào anh/chị ${l.fullName}, em từ ${brand} nhắn lại nhẹ để xem mình còn quan tâm${pkg} không ạ. Nếu cần thêm hình ảnh thực tế hoặc bảng giá chi tiết, em gửi ngay cho mình tham khảo nhé!`,
    },
  ];
}

function getFollowUpState(followUpAt?: string, status?: LeadStatus): "overdue" | "today" | "upcoming" | null {
  if (!followUpAt || status === "closed") return null;
  const target = new Date(followUpAt);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const endToday = startToday + 24 * 3600 * 1000 - 1;
  const t = target.getTime();
  if (t < startToday) return "overdue";
  if (t <= endToday) return "today";
  return "upcoming";
}

export function LeadsPanel({ leads, leadQuota, currentProjectId, projects = [], onLeadsChange }: Props) {
  const [query, setQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>(currentProjectId || "all");
  const [utmFilter, setUtmFilter] = useState<string>("all");
  const [onlyDueFollowUp, setOnlyDueFollowUp] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [scriptLeadId, setScriptLeadId] = useState<string | null>(null);
  const [noteLeadId, setNoteLeadId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [followUpDraft, setFollowUpDraft] = useState("");
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const [payLeadId, setPayLeadId] = useState<string | null>(null);
  const [payAmountDraft, setPayAmountDraft] = useState("500000");
  const [payMemoDraft, setPayMemoDraft] = useState("");
  const [savingPayId, setSavingPayId] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const copyScript = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {}
  };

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

  const dueFollowUpCount = useMemo(
    () =>
      leads.filter((l) => {
        const s = getFollowUpState(l.followUpAt, l.status);
        return s === "overdue" || s === "today";
      }).length,
    [leads]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((l) => {
      if (projectFilter !== "all" && l.projectId && l.projectId !== projectFilter) return false;
      if (utmFilter === "__direct__" && l.attribution?.utmSource) return false;
      if (utmFilter !== "all" && utmFilter !== "__direct__" && l.attribution?.utmSource !== utmFilter) return false;
      if (onlyDueFollowUp) {
        const s = getFollowUpState(l.followUpAt, l.status);
        if (s !== "overdue" && s !== "today") return false;
      }
      if (!q) return true;
      return (
        l.fullName.toLowerCase().includes(q) ||
        l.phone.includes(q) ||
        (l.email || "").toLowerCase().includes(q) ||
        (l.note || "").toLowerCase().includes(q) ||
        (l.staffNote || "").toLowerCase().includes(q) ||
        (l.projectName || "").toLowerCase().includes(q) ||
        (l.attribution?.utmSource || "").toLowerCase().includes(q) ||
        (l.attribution?.utmCampaign || "").toLowerCase().includes(q)
      );
    });
  }, [leads, query, projectFilter, utmFilter, onlyDueFollowUp]);

  const openNoteEditor = (l: LeadSubmission) => {
    if (noteLeadId === l.id) {
      setNoteLeadId(null);
      return;
    }
    setNoteLeadId(l.id);
    setNoteDraft(l.staffNote || "");
    setFollowUpDraft(l.followUpAt ? l.followUpAt.slice(0, 10) : "");
  };

  const openPayEditor = (l: LeadSubmission) => {
    setPayError(null);
    if (payLeadId === l.id) {
      setPayLeadId(null);
      return;
    }
    setPayLeadId(l.id);
    setPayAmountDraft(String(l.payment?.amount || 500000));
    setPayMemoDraft(l.payment?.memo || `COC ${l.fullName}`);
  };

  const handleCreatePayment = async (l: LeadSubmission) => {
    setPayError(null);
    setSavingPayId(l.id);
    try {
      const res = await fetch(`/api/leads/${encodeURIComponent(l.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentAction: "create",
          amount: Number(payAmountDraft) || 0,
          memo: payMemoDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPayError(data.error || "Không tạo được link VietQR.");
        return;
      }
      if (data.success && data.lead && onLeadsChange) {
        onLeadsChange(leads.map((item) => (item.id === l.id ? { ...item, payment: data.lead.payment } : item)));
        setPayLeadId(null);
      }
    } finally {
      setSavingPayId(null);
    }
  };

  const handleTogglePaymentStatus = async (l: LeadSubmission) => {
    if (!l.payment) return;
    setSavingPayId(l.id);
    try {
      const action = l.payment.status === "paid" ? "mark_pending" : "mark_paid";
      const res = await fetch(`/api/leads/${encodeURIComponent(l.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentAction: action }),
      });
      const data = await res.json();
      if (data.success && data.lead && onLeadsChange) {
        onLeadsChange(leads.map((item) => (item.id === l.id ? { ...item, payment: data.lead.payment } : item)));
      }
    } finally {
      setSavingPayId(null);
    }
  };

  const handleSaveNotes = async (leadId: string) => {
    setSavingNoteId(leadId);
    try {
      const res = await fetch(`/api/leads/${encodeURIComponent(leadId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffNote: noteDraft.trim() || null,
          followUpAt: followUpDraft.trim() || null,
        }),
      });
      const data = await res.json();
      if (data.success && onLeadsChange) {
        onLeadsChange(
          leads.map((l) =>
            l.id === leadId
              ? {
                  ...l,
                  staffNote: noteDraft.trim() || undefined,
                  followUpAt: followUpDraft.trim() || undefined,
                }
              : l
          )
        );
        setNoteLeadId(null);
      }
    } finally {
      setSavingNoteId(null);
    }
  };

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

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setOnlyDueFollowUp((v) => !v)}
            className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border inline-flex items-center gap-1.5 transition ${
              onlyDueFollowUp
                ? "bg-amber-600 text-white border-amber-600"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            Cần gọi hôm nay / quá hạn ({dueFollowUpCount})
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

                {l.email && (
                  <p className="text-[11px] text-slate-500">
                    Email: <span className="font-mono text-slate-700">{l.email}</span>
                  </p>
                )}

                {(l.staffNote || l.followUpAt) && (
                  <div className="rounded-lg bg-amber-50/70 border border-amber-200/80 px-2.5 py-1.5 space-y-1 text-[11px]">
                    {l.followUpAt && (() => {
                      const fState = getFollowUpState(l.followUpAt, l.status);
                      return (
                        <div className="flex items-center gap-1.5 font-semibold">
                          <CalendarClock className="w-3 h-3 text-amber-700" />
                          <span className="text-slate-700">Hẹn gọi: {l.followUpAt.slice(0, 10)}</span>
                          {fState === "overdue" && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px]">Quá hạn</span>
                          )}
                          {fState === "today" && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white text-[10px]">Hôm nay</span>
                          )}
                        </div>
                      );
                    })()}
                    {l.staffNote && <p className="text-slate-700 leading-relaxed">Ghi chú sale: {l.staffNote}</p>}
                  </div>
                )}

                {(l.attribution?.utmSource || l.attribution?.utmCampaign || l.attribution?.selectedPackage || l.attribution?.abVariant) && (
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
                    {l.attribution.abVariant && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                        A/B: Bản {l.attribution.abVariant}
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
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`tel:${l.phone}`}
                        className="flex-1 flex items-center justify-between rounded-lg bg-blue-50 text-blue-700 px-3 py-2 text-xs font-bold hover:bg-blue-100 transition"
                      >
                        <span className="font-mono">{l.phone}</span>
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          Gọi
                        </span>
                      </a>
                      <a
                        href={toZaloPhoneUrl(l.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-2 rounded-lg bg-[#0068FF]/10 text-[#0068FF] hover:bg-[#0068FF]/20 text-xs font-bold inline-flex items-center gap-1 transition"
                        title="Nhắn Zalo khách hàng"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Zalo
                      </a>
                      <button
                        type="button"
                        onClick={() => openPayEditor(l)}
                        className={`px-2 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition ${
                          payLeadId === l.id
                            ? "bg-emerald-600 text-white"
                            : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                        title="Tạo link đặt cọc VietQR cho khách"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openNoteEditor(l)}
                        className={`px-2 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition ${
                          noteLeadId === l.id
                            ? "bg-amber-600 text-white"
                            : "bg-amber-50 text-amber-800 hover:bg-amber-100"
                        }`}
                        title="Ghi chú sale & hẹn gọi lại"
                      >
                        <StickyNote className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setScriptLeadId((cur) => (cur === l.id ? null : l.id))}
                        className={`px-2.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition ${
                          scriptLeadId === l.id
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                        title="Mẫu tin nhắn chốt đơn nhanh"
                      >
                        <Sparkles className="w-3 h-3" />
                        Kịch bản
                      </button>
                    </div>

                    {l.payment && (() => {
                      const payUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/pay/${l.payment.token}`;
                      const zaloMsg = `Dạ chào anh/chị ${l.fullName}, em gửi link mã QR đặt cọc ${formatVnd(l.payment.amount)} (${l.payment.memo}): ${payUrl} — anh/chị mở link quét bằng app ngân hàng là tự điền sẵn số tiền và nội dung ạ!`;
                      return (
                        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-2.5 space-y-2 text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-emerald-900">
                              VietQR: {formatVnd(l.payment.amount)}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                l.payment.status === "paid"
                                  ? "bg-emerald-600 text-white"
                                  : "bg-amber-100 text-amber-800 border border-amber-300"
                              }`}
                            >
                              {l.payment.status === "paid" ? "Đã thu cọc ✓" : "Chờ chuyển khoản"}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void copyScript(`pay_zalo_${l.id}`, zaloMsg)}
                              className="px-2 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 font-bold text-[10px] hover:bg-emerald-100 inline-flex items-center gap-1"
                            >
                              {copiedKey === `pay_zalo_${l.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              {copiedKey === `pay_zalo_${l.id}` ? "Đã chép tin" : "Copy tin Zalo"}
                            </button>
                            <a
                              href={`/pay/${l.payment.token}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-[10px] hover:bg-slate-50 inline-flex items-center gap-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              Mở trang QR
                            </a>
                            <button
                              type="button"
                              disabled={savingPayId === l.id}
                              onClick={() => void handleTogglePaymentStatus(l)}
                              className="ml-auto px-2 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px] hover:bg-emerald-700 disabled:opacity-50"
                            >
                              {l.payment.status === "paid" ? "Hoàn lại chờ CK" : "Xác nhận đã thu"}
                            </button>
                          </div>
                        </div>
                      );
                    })()}

                    {payLeadId === l.id && (
                      <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-2.5 space-y-2">
                        <p className="text-[10px] font-bold text-emerald-900">Tạo link đặt cọc VietQR (nhớ lưu STK trong tab Cài đặt)</p>
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="number"
                            min={1000}
                            step={50000}
                            value={payAmountDraft}
                            onChange={(e) => setPayAmountDraft(e.target.value)}
                            placeholder="Số tiền (VND)"
                            className="field py-1 px-2 text-[11px] bg-white font-mono"
                          />
                          <input
                            value={payMemoDraft}
                            onChange={(e) => setPayMemoDraft(e.target.value)}
                            placeholder="Nội dung CK"
                            className="field py-1 px-2 text-[11px] bg-white"
                          />
                        </div>
                        {payError && <p className="text-[10px] font-semibold text-rose-600">{payError}</p>}
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPayLeadId(null)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] font-semibold"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            disabled={savingPayId === l.id}
                            onClick={() => void handleCreatePayment(l)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 disabled:opacity-60"
                          >
                            {savingPayId === l.id ? "Đang tạo..." : "Tạo link /pay"}
                          </button>
                        </div>
                      </div>
                    )}

                    {noteLeadId === l.id && (
                      <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[10px] font-bold text-amber-900">Hẹn gọi lại</label>
                          <input
                            type="date"
                            value={followUpDraft}
                            onChange={(e) => setFollowUpDraft(e.target.value)}
                            className="field py-1 px-2 text-[11px] w-auto bg-white"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="VD: Khách hẹn tối 19h gọi lại chốt gói Pro..."
                          className="field text-[11px] py-1.5 bg-white"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setNoteLeadId(null)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] font-semibold"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            disabled={savingNoteId === l.id}
                            onClick={() => void handleSaveNotes(l.id)}
                            className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold hover:bg-amber-700 disabled:opacity-60"
                          >
                            {savingNoteId === l.id ? "Đang lưu..." : "Lưu ghi chú"}
                          </button>
                        </div>
                      </div>
                    )}

                    {scriptLeadId === l.id && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-2">
                        {buildSalesScripts(l).map((sc, sIdx) => {
                          const cKey = `${l.id}-${sIdx}`;
                          return (
                            <div key={cKey} className="rounded-lg bg-white border border-slate-200/80 p-2 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-bold text-slate-700">{sc.title}</span>
                                <button
                                  type="button"
                                  onClick={() => void copyScript(cKey, sc.text)}
                                  className="text-[10px] font-bold text-blue-600 hover:underline inline-flex items-center gap-1"
                                >
                                  {copiedKey === cKey ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                                  {copiedKey === cKey ? "Đã chép" : "Copy"}
                                </button>
                              </div>
                              <p className="text-[11px] text-slate-600 leading-relaxed">{sc.text}</p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
