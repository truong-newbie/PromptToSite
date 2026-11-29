"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { PromptToSiteLogo } from "@/components/Logo";
import { IndustryType } from "@/lib/types";

interface ProjectCardItem {
  id: string;
  name: string;
  industry: IndustryType;
  primaryColor: string;
  secondaryColor: string;
  publishedSlug?: string;
  leadCount: number;
  version: number;
  updatedAt: string;
}

const INDUSTRY_LABELS: Record<IndustryType, string> = {
  spa: "Thẩm mỹ & Spa",
  coffee: "Cà phê & F&B",
  course: "Khóa học & Đào tạo",
  fashion: "Thời trang & Mỹ phẩm",
  general: "Doanh nghiệp & Dịch vụ",
};

export default function ProjectsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newIndustry, setNewIndustry] = useState<IndustryType>("spa");
  const [creating, setCreating] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [quotaInfo, setQuotaInfo] = useState<{ planName: string; projectsCount: number; maxProjects: number; aiCreditsRemaining: number } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [savingRename, setSavingRename] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectCardItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!deleteTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDeleteTarget(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deleteTarget]);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/projects");
      const data = await res.json();
      if (data.success && Array.isArray(data.projects)) {
        setProjects(data.projects);
      }
      if (data.quota?.planInfo && data.quota?.usage) {
        setQuotaInfo({
          planName: data.quota.planInfo.name,
          projectsCount: data.quota.usage.projectsCount,
          maxProjects: data.quota.usage.maxProjects,
          aiCreditsRemaining: data.quota.usage.aiCreditsRemaining,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
    fetch("/api/auth")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.isAdmin) setIsAdmin(true);
      })
      .catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setQuotaError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim() || undefined, industry: newIndustry }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQuotaError(data.error || "Không thể tạo dự án mới.");
        return;
      }
      if (data.success && data.project) {
        router.push(`/?project=${encodeURIComponent(data.project.id)}`);
      }
    } finally {
      setCreating(false);
    }
  };

  const startRename = (proj: ProjectCardItem) => {
    setEditingId(proj.id);
    setEditingName(proj.name);
  };

  const handleSaveRename = async (proj: ProjectCardItem) => {
    const trimmed = editingName.trim();
    if (!trimmed || trimmed === proj.name) {
      setEditingId(null);
      return;
    }
    setSavingRename(true);
    try {
      const res = await fetch("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: proj.id, name: trimmed }),
      });
      const data = await res.json();
      if (data.success) {
        setProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, name: trimmed } : p)));
      }
    } finally {
      setSavingRename(false);
      setEditingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await fetch(`/api/projects?id=${encodeURIComponent(deleteTarget.id)}`, { method: "DELETE" });
      setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleDuplicate = async (p: ProjectCardItem) => {
    setQuotaError(null);
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ duplicateFromId: p.id }),
    });
    const d = await res.json();
    if (!res.ok) {
      setQuotaError(d.error || "Không nhân bản được dự án.");
      return;
    }
    await loadProjects();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 overflow-x-hidden">
      <header className="h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-40">
        <Link href="/" className="flex items-center gap-2.5 sm:gap-3 group min-w-0">
          <PromptToSiteLogo className="w-9 h-9 flex-shrink-0 group-hover:scale-105 transition-transform" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-slate-900 tracking-tight text-sm whitespace-nowrap">
                Prompt<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-cyan-600">ToSite</span>
              </span>
              <span className="hidden sm:inline-block text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                Workspace
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium hidden sm:block truncate">Quản lý các dự án Landing Page & khách hàng tiềm năng</p>
          </div>
        </Link>
        <div className="flex items-center gap-2 flex-shrink-0">
          {isAdmin && (
            <Link
              href="/admin"
              aria-label="Trang quản trị Admin"
              title="Mở trang quản trị Admin"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-xs font-bold text-indigo-700 whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="sm:hidden">Admin</span>
              <span className="hidden sm:inline">Quản trị</span>
            </Link>
          )}
          <Link href="/" className="btn-primary min-h-[38px] px-3.5 sm:px-4 py-2 text-xs whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            <span className="sm:hidden">Web Studio</span>
            <span className="hidden sm:inline">Quay lại Web Studio</span>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {quotaInfo && (
          <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-bold text-slate-900">
                Gói hiện tại: <span className="text-blue-600">{quotaInfo.planName}</span>
              </span>
              <span className="text-slate-600">
                Dự án: <strong>{quotaInfo.projectsCount}/{quotaInfo.maxProjects >= 9999 ? "∞" : quotaInfo.maxProjects}</strong>
              </span>
              <span className="text-slate-600">
                Lượt AI còn lại: <strong>{quotaInfo.aiCreditsRemaining >= 999999 ? "∞" : quotaInfo.aiCreditsRemaining}</strong>
              </span>
            </div>
            <Link href="/pricing" className="text-blue-600 font-bold hover:underline">
              Nâng cấp gói →
            </Link>
          </div>
        )}

        {quotaError && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
            <span className="font-semibold">{quotaError}</span>
            <Link href="/pricing" className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold">
              Xem bảng giá &amp; Nâng cấp
            </Link>
          </div>
        )}

        {/* Khung tạo dự án mới */}
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-3xl border border-slate-200 shadow-soft p-6 flex flex-col md:flex-row items-stretch md:items-end gap-4"
        >
          <div className="flex-1">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Tên dự án / Thương hiệu mới</label>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="VD: Nha Khoa Quốc Tế Ánh Dương"
              className="field text-xs"
            />
          </div>
          <div className="w-full md:w-56">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Ngành nghề</label>
            <select
              value={newIndustry}
              onChange={(e) => setNewIndustry(e.target.value as IndustryType)}
              className="field text-xs"
            >
              {(Object.keys(INDUSTRY_LABELS) as IndustryType[]).map((k) => (
                <option key={k} value={k}>
                  {INDUSTRY_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" disabled={creating} className="btn-primary px-6 py-2.5 text-xs flex-shrink-0">
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Tạo dự án mới
          </button>
        </form>

        {/* Danh sách dự án */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <FolderKanban className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-extrabold text-slate-900">Danh sách dự án của bạn ({projects.length})</h2>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true" aria-label="Đang tải danh sách dự án">
              {[0, 1, 2].map((i) => (
                <div key={i} className="bg-white rounded-3xl border border-slate-200/90 p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-2xl skeleton flex-shrink-0" />
                    <div className="space-y-1.5 flex-1">
                      <div className="h-4 w-32 rounded skeleton" />
                      <div className="h-3 w-20 rounded skeleton" />
                    </div>
                  </div>
                  <div className="h-6 w-28 rounded-full skeleton" />
                  <div className="pt-3 border-t border-slate-100 flex justify-between items-center">
                    <div className="h-3 w-20 rounded skeleton" />
                    <div className="h-9 w-28 rounded-xl skeleton" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="bg-white rounded-3xl border border-slate-200/90 shadow-soft hover:shadow-lg transition p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className="w-9 h-9 rounded-2xl flex items-center justify-center text-white font-bold text-sm shadow-sm flex-shrink-0"
                          style={{ background: `linear-gradient(135deg, ${p.primaryColor}, ${p.secondaryColor})` }}
                        >
                          {Array.from(p.name.trim())[0]?.toUpperCase() || "P"}
                        </span>
                        <div className="min-w-0 flex-1">
                          {editingId === p.id ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                void handleSaveRename(p);
                              }}
                              className="flex items-center gap-1"
                            >
                              <input
                                autoFocus
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onKeyDown={(e) => e.key === "Escape" && setEditingId(null)}
                                className="w-full px-2 py-1 rounded-lg border border-blue-400 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                aria-label="Tên dự án mới"
                              />
                              <button
                                type="submit"
                                disabled={savingRename}
                                className="p-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex-shrink-0"
                                aria-label="Lưu tên dự án"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 flex-shrink-0"
                                aria-label="Hủy đổi tên"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </form>
                          ) : (
                            <>
                              <h3 className="font-bold text-slate-900 text-sm truncate">{p.name}</h3>
                              <span className="text-[11px] text-slate-500">{INDUSTRY_LABELS[p.industry] || p.industry}</span>
                            </>
                          )}
                        </div>
                      </div>
                      {editingId !== p.id && (
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            onClick={() => void handleDuplicate(p)}
                            className="p-1.5 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                            title="Nhân bản dự án"
                            aria-label="Nhân bản dự án"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => startRename(p)}
                            className="p-1.5 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                            title="Đổi tên dự án"
                            aria-label="Đổi tên dự án"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {projects.length > 1 && (
                            <button
                              onClick={() => setDeleteTarget(p)}
                              className="p-1.5 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                              title="Xóa dự án"
                              aria-label="Xóa dự án"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500 pt-1">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px]">
                        <Users className="w-3 h-3" /> {p.leadCount} khách hàng
                      </span>
                      <span className="text-[11px] text-slate-400">Phiên bản #{p.version}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    {p.publishedSlug ? (
                      <a
                        href={`/s/${p.publishedSlug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> /s/{p.publishedSlug}
                      </a>
                    ) : (
                      <span className="text-[11px] text-slate-400">Chưa xuất bản</span>
                    )}

                    <Link
                      href={`/?project=${encodeURIComponent(p.id)}`}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <span>Mở trong Studio</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận xóa dự án"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 space-y-4 animate-pop"
          >
            <h3 className="text-base font-extrabold text-slate-900">
              Xóa dự án “{deleteTarget.name}”?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Thao tác này sẽ xóa vĩnh viễn dự án, trang đã xuất bản{deleteTarget.publishedSlug ? ` (/s/${deleteTarget.publishedSlug})` : ""} và toàn bộ{" "}
              <strong>{deleteTarget.leadCount} khách hàng</strong> liên quan.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn-ghost min-h-[40px] px-4 py-2 text-xs"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Xóa dự án</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

