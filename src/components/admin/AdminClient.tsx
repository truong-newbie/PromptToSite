"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BarChart3, Globe, Loader2, Receipt, RefreshCw, Users, X } from "lucide-react";
import { PromptToSiteLogo } from "@/components/Logo";
import type { AdminOverviewData } from "@/lib/store/admin";
import { OverviewTab } from "./OverviewTab";
import { UsersTab } from "./UsersTab";
import { OrdersTab } from "./OrdersTab";
import { SitesModerationTab } from "./SitesModerationTab";

type AdminTab = "overview" | "users" | "orders" | "sites";

export function AdminClient({ initialData }: { initialData: AdminOverviewData }) {
  const [data, setData] = useState<AdminOverviewData>(initialData);
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const notify = useCallback((text: string, isError = false) => {
    setNotice({ text, isError });
  }, []);

  const refreshOverview = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/overview");
      const d = await res.json();
      if (res.ok && d.success) {
        setData(d);
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "overview", label: "Tổng quan", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "users", label: "Người dùng & Gói", icon: <Users className="w-4 h-4" /> },
    { id: "orders", label: "Đơn hàng PayOS", icon: <Receipt className="w-4 h-4" /> },
    {
      id: "sites",
      label: "Trang & Kiểm duyệt",
      icon: <Globe className="w-4 h-4" />,
      badge: data.stats.totalFlags > 0 ? data.stats.totalFlags : undefined,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 overflow-x-hidden">
      <header className="h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-40">
        <div className="flex items-center gap-3 min-w-0">
          <PromptToSiteLogo className="w-8 h-8 flex-shrink-0" />
          <div className="min-w-0">
            <span className="font-extrabold text-slate-900 text-sm block truncate">
              PromptToSite <span className="text-blue-600">Admin</span>
            </span>
            <p className="text-[11px] text-slate-500 hidden sm:block truncate">
              Điều hành doanh thu PayOS, người dùng, gói AI &amp; kiểm duyệt
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void refreshOverview()}
            className="btn-ghost px-3 py-2 text-xs min-h-[40px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Làm mới</span>
          </button>
          <Link href="/" className="btn-primary px-3.5 sm:px-4 py-2 text-xs min-h-[40px]">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Về Studio</span>
          </Link>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col lg:flex-row gap-6">
        <aside className="lg:w-60 flex-shrink-0">
          <nav
            aria-label="Menu quản trị"
            className="flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0 lg:sticky lg:top-22"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition min-h-[42px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    active
                      ? "bg-blue-600 text-white shadow-sm"
                      : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/80"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                        active ? "bg-white/20 text-white" : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 min-w-0 space-y-5">
          {notice && (
            <div
              className={`rounded-2xl border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3 ${
                notice.isError
                  ? "bg-rose-50 border-rose-200 text-rose-800"
                  : "bg-emerald-50 border-emerald-200 text-emerald-800"
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Đóng thông báo"
                className="p-1 rounded-lg hover:bg-black/5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeTab === "overview" && <OverviewTab data={data} />}
          {activeTab === "users" && <UsersTab onNotify={notify} />}
          {activeTab === "orders" && <OrdersTab onNotify={notify} />}
          {activeTab === "sites" && (
            <SitesModerationTab
              onNotify={notify}
              onConfirmAction={(opts) => setConfirmState(opts)}
              onDataMutated={() => void refreshOverview()}
            />
          )}
        </main>
      </div>

      {confirmState && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-extrabold text-slate-900">{confirmState.title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{confirmState.message}</p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmState(null)}
                className="btn-ghost px-4 py-2 text-xs min-h-[40px]"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await confirmState.onConfirm();
                    setConfirmState(null);
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                {confirmBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
