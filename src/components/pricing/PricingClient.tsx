"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import confetti from "canvas-confetti";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { PromptToSiteLogo } from "@/components/Logo";
import { PageActionsBar } from "@/components/PageActionsBar";
import { SITE_ORIGIN, getPricingMarkdown } from "@/lib/site-origin";
import { PlanTier } from "@/lib/types";

interface PlanCard {
  tier: PlanTier;
  name: string;
  price: string;
  period: string;
  desc: string;
  badge?: string;
  features: string[];
}

interface VietqrModalOrder {
  orderCode: number;
  planTier: PlanTier;
  planName: string;
  amount: number;
  description: string;
  bin?: string;
  accountNumber?: string;
  accountName?: string;
  qrCode?: string;
  checkoutUrl: string;
  paid?: boolean;
}

const BIN_BANK_NAMES: Record<string, string> = {
  "970422": "MB Bank",
  "970416": "ACB",
  "970418": "BIDV",
  "970415": "VietinBank",
  "970448": "OCB",
  "970452": "KienlongBank",
  "970436": "Vietcombank",
  "970407": "Techcombank",
  "970423": "TPBank",
  "970432": "VPBank",
  "970403": "Sacombank",
  "970426": "MSB",
  "970441": "VIB",
  "970405": "Agribank",
  "970409": "Bac A Bank",
  "970437": "HDBank",
};

function buildVietqrImageUrl(order: VietqrModalOrder): string | null {
  if (!order.bin || !order.accountNumber) return null;
  const params = new URLSearchParams({
    amount: String(order.amount),
    addInfo: order.description,
  });
  if (order.accountName) params.set("accountName", order.accountName);
  return `https://img.vietqr.io/image/${encodeURIComponent(order.bin)}-${encodeURIComponent(order.accountNumber)}-compact2.png?${params.toString()}`;
}

const PLANS: PlanCard[] = [
  {
    tier: "free",
    name: "Free Trial",
    price: "0đ",
    period: "Dùng thử miễn phí",
    desc: "Trải nghiệm tạo trang AI và xuất bản nhanh trên tên miền con.",
    features: [
      "1 Landing Page hoạt động",
      "20 lượt AI / tháng (hoặc BYOK miễn phí)",
      "Thu thập tối đa 50 Leads / tháng",
      "Có gắn huy hiệu PromptToSite",
    ],
  },
  {
    tier: "starter",
    name: "Starter",
    price: "199.000đ",
    period: "/ tháng",
    desc: "Phù hợp hộ kinh doanh, shop online và freelancer chạy quảng cáo.",
    features: [
      "3 Landing Pages hoạt động cùng lúc",
      "1 Tên miền riêng (Custom Domain + SSL)",
      "100 lượt AI / tháng",
      "200 Leads / tháng + Báo Telegram/Email",
    ],
  },
  {
    tier: "pro",
    name: "Pro Marketer",
    price: "499.000đ",
    period: "/ tháng",
    badge: "PHỔ BIẾN NHẤT",
    desc: "Dành cho đội ngũ tăng trưởng, chạy nhiều chiến dịch chuyển đổi cao.",
    features: [
      "10 Landing Pages hoạt động",
      "Không giới hạn Tên miền riêng & SSL",
      "Không giới hạn Leads & Export .zip",
      "300 lượt AI / tháng & Ẩn logo nền tảng",
    ],
  },
  {
    tier: "agency",
    name: "Agency / Business",
    price: "1.299.000đ",
    period: "/ tháng",
    desc: "Không giới hạn quy mô cho Agency và doanh nghiệp nhiều thương hiệu.",
    features: [
      "Không giới hạn Landing Pages & Domains",
      "Không giới hạn lượt AI & Leads",
      "Webhook CRM tùy biến & MCP Go Harness",
      "Ẩn logo nền tảng & hỗ trợ ưu tiên",
    ],
  },
];

interface PricingClientProps {
  initialAuthenticated: boolean;
  initialPayosConfigured?: boolean;
  isProduction?: boolean;
}

function PricingContent({
  initialAuthenticated,
  initialPayosConfigured = false,
  isProduction = false,
}: PricingClientProps) {
  const searchParams = useSearchParams();
  const [currentTier, setCurrentTier] = useState<PlanTier>("free");
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [payosConfigured, setPayosConfigured] = useState(initialPayosConfigured);
  const [loadingTier, setLoadingTier] = useState<PlanTier | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [sandboxOrder, setSandboxOrder] = useState<{ orderCode: number; amount: number } | null>(null);
  const [vietqrOrder, setVietqrOrder] = useState<VietqrModalOrder | null>(null);
  const [qrImgFailed, setQrImgFailed] = useState(false);
  const [checkingOrder, setCheckingOrder] = useState(false);
  const [pollTimedOut, setPollTimedOut] = useState(false);
  const [pollNote, setPollNote] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const loadBilling = useCallback(
    async (verifyOrderCode?: number) => {
      if (!initialAuthenticated) return null;
      try {
        const qs = verifyOrderCode ? `?orderCode=${encodeURIComponent(String(verifyOrderCode))}` : "";
        const res = await fetch(`/api/billing/orders${qs}`, { cache: "no-store" });
        if (res.status === 401) {
          setAuthenticated(false);
          return null;
        }
        const d = await res.json();
        if (typeof d.payosConfigured === "boolean") {
          setPayosConfigured(d.payosConfigured);
        }
        if (d.success) {
          setAuthenticated(true);
          setCurrentTier(d.planTier || "free");
          setOrders(Array.isArray(d.orders) ? d.orders : []);
          return d;
        }
      } catch {}
      return null;
    },
    [initialAuthenticated]
  );

  useEffect(() => {
    const status = searchParams.get("status");
    const orderCode = Number(searchParams.get("orderCode"));
    const isSandbox = searchParams.get("sandbox") === "1";
    const amount = Number(searchParams.get("amount") || 0);

    if (isSandbox && orderCode) {
      setSandboxOrder({ orderCode, amount });
      loadBilling();
      return;
    }

    if (status === "PAID" && Number.isFinite(orderCode) && orderCode > 0) {
      // Đối chiếu trực tiếp với PayOS/DB phía server — không tin cậy query string đơn thuần
      loadBilling(orderCode).then((d) => {
        if (d?.checkedOrder?.status === "paid") {
          setNotice({ ok: true, text: `Thanh toán đơn #${orderCode} đã được xác nhận! Gói cước của bạn đã được kích hoạt.` });
          confetti({ particleCount: 70, spread: 70, origin: { y: 0.5 } });
        } else {
          setNotice({ ok: true, text: `Đơn hàng #${orderCode} đang được đối chiếu tự động với PayOS...` });
        }
      });
      return;
    }

    loadBilling();
    if (status === "CANCELLED") {
      setNotice({ ok: false, text: "Bạn đã hủy giao dịch thanh toán." });
    }
  }, [loadBilling, searchParams]);

  // Đóng Modal VietQR bằng phím Escape
  const isVietqrModalOpen = Boolean(vietqrOrder);
  useEffect(() => {
    if (!isVietqrModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setVietqrOrder(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isVietqrModalOpen]);

  // Tự động polling tuần tự mỗi 3 giây (tránh chồng chéo request) khi Modal VietQR đang mở chờ thanh toán
  useEffect(() => {
    const targetOrderCode = vietqrOrder?.orderCode;
    const targetPlanTier = vietqrOrder?.planTier;
    const targetPlanName = vietqrOrder?.planName || "";
    const isPaid = vietqrOrder?.paid;
    if (!targetOrderCode || isPaid) return;

    let active = true;
    let polls = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const scheduleNext = () => {
      if (!active) return;
      timer = setTimeout(tick, 3000);
    };

    const tick = async () => {
      if (!active) return;
      if (polls >= 200) {
        setPollTimedOut(true);
        return;
      }
      polls += 1;
      const d = await loadBilling(targetOrderCode);
      if (!active) return;
      if (d?.checkedOrder?.status === "paid") {
        if (targetPlanTier) setCurrentTier(targetPlanTier);
        setVietqrOrder((prev) => (prev && prev.orderCode === targetOrderCode ? { ...prev, paid: true } : prev));
        setNotice({ ok: true, text: `Thanh toán VietQR đơn #${targetOrderCode} thành công! Gói ${targetPlanName} đã được kích hoạt.` });
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.5 } });
        return;
      }
      scheduleNext();
    };

    scheduleNext();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [vietqrOrder?.orderCode, vietqrOrder?.planTier, vietqrOrder?.planName, vietqrOrder?.paid, loadBilling]);

  const payosBetaPending = isProduction && !payosConfigured;

  const handleCheckout = async (tier: PlanTier) => {
    if (tier === "free") return;
    if (payosBetaPending) {
      setNotice({
        ok: true,
        text: "Cổng thanh toán PayOS tự động đang chờ kích hoạt trên máy chủ. Hiện bạn có thể dùng Free Trial hoặc liên hệ đội ngũ PromptToSite để mở gói Beta.",
      });
      return;
    }
    if (!authenticated) {
      window.location.href = "/login";
      return;
    }
    setLoadingTier(tier);
    setNotice(null);
    setQrImgFailed(false);
    setPollTimedOut(false);
    setPollNote(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planTier: tier }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) {
        setNotice({ ok: false, text: d.error || "Không tạo được giao dịch thanh toán." });
        return;
      }
      if (d.sandboxMode) {
        setSandboxOrder({ orderCode: d.orderCode, amount: d.amount });
      } else if (d.checkoutUrl) {
        const matchedPlan = PLANS.find((p) => p.tier === tier);
        setVietqrOrder({
          orderCode: d.orderCode,
          planTier: tier,
          planName: d.planName || matchedPlan?.name || tier.toUpperCase(),
          amount: Number(d.amount || 0),
          description: String(d.description || `P2S ${tier.toUpperCase()} ${d.orderCode}`),
          bin: d.bin,
          accountNumber: d.accountNumber,
          accountName: d.accountName,
          qrCode: d.qrCode,
          checkoutUrl: d.checkoutUrl,
          paid: false,
        });
        loadBilling();
      }
    } catch {
      setNotice({ ok: false, text: "Không thể kết nối cổng thanh toán." });
    } finally {
      setLoadingTier(null);
    }
  };

  const handleManualCheck = async () => {
    if (!vietqrOrder || checkingOrder) return;
    setCheckingOrder(true);
    setPollNote(null);
    try {
      const d = await loadBilling(vietqrOrder.orderCode);
      if (d?.checkedOrder?.status === "paid") {
        setVietqrOrder((prev) => (prev ? { ...prev, paid: true } : null));
        setNotice({ ok: true, text: `Thanh toán VietQR đơn #${vietqrOrder.orderCode} thành công! Gói ${vietqrOrder.planName} đã được kích hoạt.` });
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.5 } });
      } else {
        setPollNote("Chưa thấy giao dịch vào. Vui lòng đợi vài giây rồi thử lại.");
      }
    } finally {
      setCheckingOrder(false);
    }
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => setCopiedField((cur) => (cur === key ? null : cur)), 1800);
    } catch {}
  };

  const handleSandboxApprove = async () => {
    if (!sandboxOrder) return;
    try {
      const res = await fetch("/api/billing/webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sandboxApprove: true,
          orderCode: sandboxOrder.orderCode,
          data: { orderCode: sandboxOrder.orderCode, amount: sandboxOrder.amount },
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) {
        setSandboxOrder(null);
        setNotice({ ok: true, text: `Thanh toán Sandbox #${sandboxOrder.orderCode} thành công! Gói cước đã được kích hoạt.` });
        await loadBilling();
      } else {
        setNotice({ ok: false, text: d.error || "Không xác nhận được thanh toán thử nghiệm." });
      }
    } catch {
      setNotice({ ok: false, text: "Không thể kết nối máy chủ để xác nhận đơn Sandbox." });
    }
  };

  const pricingJsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "PromptToSite",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: `${SITE_ORIGIN}/pricing`,
    offers: [
      { "@type": "Offer", name: "Free Trial", price: "0", priceCurrency: "VND" },
      { "@type": "Offer", name: "Starter", price: "199000", priceCurrency: "VND" },
      { "@type": "Offer", name: "Pro Marketer", price: "499000", priceCurrency: "VND" },
      { "@type": "Offer", name: "Agency / Business", price: "1299000", priceCurrency: "VND" },
    ],
  };

  const vietqrImageUrl = vietqrOrder ? buildVietqrImageUrl(vietqrOrder) : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(pricingJsonLd) }}
      />
      <header className="h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-40">
        <Link href="/" className="flex items-center gap-2.5 min-w-0 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl">
          <PromptToSiteLogo className="w-8 h-8 flex-shrink-0" />
          <span className="font-extrabold text-slate-900 text-sm">
            Prompt<span className="text-blue-600">ToSite</span>
          </span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          {authenticated ? (
            <Link href="/" className="btn-primary min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 text-xs">
              <ArrowLeft className="w-3.5 h-3.5" /> Quay lại Web Studio
            </Link>
          ) : (
            <Link href="/login" className="btn-primary min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs">
              Đăng nhập
            </Link>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
            <Crown className="w-3.5 h-3.5" /> Thanh toán theo tháng linh hoạt · Không ràng buộc năm
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Bảng giá dịch vụ PromptToSite
          </h1>
          <p className="text-sm text-slate-600">
            Quét mã VietQR chuyển khoản trực tiếp qua PayOS, hệ thống tự động nâng cấp gói và mở khóa tên miền riêng sau vài giây.
          </p>
          <div className="pt-1">
            <PageActionsBar
              mdPath="/pricing.md"
              canonicalUrl={`${SITE_ORIGIN}/pricing`}
              title="Bảng giá dịch vụ PromptToSite"
              markdownText={getPricingMarkdown(SITE_ORIGIN)}
            />
          </div>
        </div>

        {notice && (
          <div
            className={`max-w-2xl mx-auto rounded-2xl px-4 py-3 text-xs font-semibold border flex items-center gap-2 ${
              notice.ok
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-700"
            }`}
          >
            {notice.ok ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
            <span>{notice.text}</span>
          </div>
        )}

        {sandboxOrder && (
          <div className="max-w-xl mx-auto rounded-2xl bg-amber-50 border border-amber-300 p-5 space-y-3 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>Chế độ PayOS Sandbox cục bộ (chưa gắn PAYOS_CLIENT_ID)</span>
            </div>
            <p className="text-xs text-amber-800">
              Mã đơn hàng: <strong>#{sandboxOrder.orderCode}</strong> · Số tiền:{" "}
              <strong>{sandboxOrder.amount.toLocaleString("vi-VN")}đ</strong>
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSandboxApprove}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                Giả lập thanh toán thành công
              </button>
              <button
                type="button"
                onClick={() => setSandboxOrder(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                Đóng
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {PLANS.map((p) => {
            const isCurrent = authenticated && currentTier === p.tier;
            return (
              <div
                key={p.tier}
                className={`relative rounded-3xl bg-white p-6 flex flex-col justify-between gap-6 transition ${
                  p.badge ? "border-2 border-blue-600 shadow-xl" : "border border-slate-200 shadow-soft"
                }`}
              >
                {p.badge && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
                    {p.badge}
                  </span>
                )}
                <div className="space-y-4">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">{p.name}</h2>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{p.desc}</p>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-black text-slate-900">{p.price}</span>
                    <span className="text-xs text-slate-600">{p.period}</span>
                  </div>
                  <ul className="space-y-2.5 text-xs text-slate-600">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {p.tier === "free" ? (
                  <Link
                    href={authenticated ? "/" : "/login"}
                    className="w-full min-h-[44px] flex items-center justify-center py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-xs font-bold text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    {isCurrent ? "Đang sử dụng" : "Bắt đầu miễn phí"}
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={isCurrent || loadingTier === p.tier}
                    onClick={() => handleCheckout(p.tier)}
                    className={`w-full min-h-[44px] py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      isCurrent
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
                        : p.badge
                        ? "btn-primary"
                        : "bg-slate-900 hover:bg-slate-800 text-white"
                    }`}
                  >
                    {loadingTier === p.tier ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                    {isCurrent ? "Gói hiện tại" : payosBetaPending ? "Thanh toán sắp mở (Beta)" : "Nâng cấp qua PayOS"}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {authenticated && orders.length > 0 && (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">Lịch sử giao dịch gần đây</h3>
              <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Xác thực webhook HMAC-SHA256
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-600">
                    <th className="py-2 pr-3">Mã đơn</th>
                    <th className="py-2 pr-3">Gói cước</th>
                    <th className="py-2 pr-3">Số tiền</th>
                    <th className="py-2 pr-3">Trạng thái</th>
                    <th className="py-2">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 pr-3 font-mono font-bold">#{o.orderCode}</td>
                      <td className="py-2.5 pr-3 uppercase font-semibold">{o.planTier}</td>
                      <td className="py-2.5 pr-3">{Number(o.amount).toLocaleString("vi-VN")}đ</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            o.status === "paid" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {o.status === "paid" ? "Đã thanh toán" : "Đang chờ"}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-600">{new Date(o.createdAt).toLocaleString("vi-VN")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {vietqrOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vietqr-modal-title"
          onClick={() => setVietqrOrder(null)}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-pop"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-100">
              <div className="min-w-0">
                <h2 id="vietqr-modal-title" className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5 min-w-0">
                  <QrCode className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  <span className="truncate">Thanh toán gói {vietqrOrder.planName}</span>
                </h2>
                <p className="text-[11px] font-mono text-slate-500">Đơn hàng #{vietqrOrder.orderCode}</p>
              </div>
              <button
                type="button"
                onClick={() => setVietqrOrder(null)}
                aria-label="Đóng cửa sổ thanh toán VietQR"
                className="min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 flex items-center justify-center flex-shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {vietqrOrder.paid ? (
              <div className="p-6 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-slate-900">Đã nhận chuyển khoản thành công!</h3>
                  <p className="text-xs text-slate-600">
                    Gói <strong>{vietqrOrder.planName}</strong> đã được mở khóa cho tài khoản của bạn.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <Link
                    href="/"
                    className="flex-1 btn-primary min-h-[44px] py-2.5 px-4 text-xs font-bold inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    Vào Web Studio ngay
                  </Link>
                  <button
                    type="button"
                    onClick={() => setVietqrOrder(null)}
                    className="min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                <div className="flex flex-col items-center gap-2 bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
                  {vietqrImageUrl && !qrImgFailed ? (
                    <img
                      src={vietqrImageUrl}
                      alt={`Mã VietQR thanh toán đơn ${vietqrOrder.orderCode}`}
                      onError={() => setQrImgFailed(true)}
                      className="w-52 h-auto rounded-xl bg-white p-2 border border-slate-200 shadow-sm"
                    />
                  ) : (
                    <div className="w-full py-4 px-3 text-center space-y-3">
                      <p className="text-xs font-semibold text-slate-700">
                        Mở ứng dụng ngân hàng để chuyển khoản theo thông tin bên dưới hoặc mở trang thanh toán PayOS.
                      </p>
                      <a
                        href={vietqrOrder.checkoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-primary min-h-[44px] px-4 py-2 text-xs inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <span>Mở trang QR PayOS</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                  <p className="text-[11px] text-slate-500 text-center">
                    Quét bằng app Ngân hàng bất kỳ · Giữ nguyên nội dung chuyển khoản
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 text-xs">
                  {vietqrOrder.bin && (
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                      <span className="text-slate-500 flex-shrink-0">Ngân hàng</span>
                      <span className="font-bold text-slate-900 text-right">{BIN_BANK_NAMES[vietqrOrder.bin] || `BIN ${vietqrOrder.bin}`}</span>
                    </div>
                  )}
                  {vietqrOrder.accountNumber && (
                    <div className="flex items-center justify-between gap-2 px-3.5 py-1.5">
                      <span className="text-slate-500 flex-shrink-0">Số tài khoản</span>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono font-bold text-slate-900 break-all text-right">{vietqrOrder.accountNumber}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy("acc", vietqrOrder.accountNumber!)}
                          aria-label="Sao chép số tài khoản"
                          className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 inline-flex items-center justify-center flex-shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          {copiedField === "acc" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  )}
                  {vietqrOrder.accountName && (
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                      <span className="text-slate-500 flex-shrink-0">Chủ tài khoản</span>
                      <span className="font-bold text-slate-900 text-right">{vietqrOrder.accountName}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 px-3.5 py-1.5">
                    <span className="text-slate-500 flex-shrink-0">Số tiền</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-extrabold text-blue-700">{vietqrOrder.amount.toLocaleString("vi-VN")}đ</span>
                      <button
                        type="button"
                        onClick={() => handleCopy("amt", String(vietqrOrder.amount))}
                        aria-label="Sao chép số tiền"
                        className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 inline-flex items-center justify-center flex-shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        {copiedField === "amt" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3.5 py-1.5">
                    <span className="text-slate-500 flex-shrink-0">Nội dung CK</span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono font-bold text-slate-900 break-all text-right">{vietqrOrder.description}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy("desc", vietqrOrder.description)}
                        aria-label="Sao chép nội dung chuyển khoản"
                        className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 inline-flex items-center justify-center flex-shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        {copiedField === "desc" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-blue-50/80 border border-blue-200 px-3.5 py-2 space-y-1 text-xs text-blue-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-semibold">
                      {!pollTimedOut && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 flex-shrink-0" />}
                      <span>
                        {pollTimedOut
                          ? "Hết thời gian tự động kiểm tra — bấm nút bên cạnh sau khi chuyển khoản"
                          : "Đang chờ tiền về tự động (3s/lần)..."}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={handleManualCheck}
                      disabled={checkingOrder}
                      className="min-h-[44px] sm:min-h-[36px] px-2.5 inline-flex items-center gap-1 font-bold text-blue-700 hover:text-blue-900 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg flex-shrink-0"
                    >
                      <RefreshCw className={`w-3 h-3 ${checkingOrder ? "animate-spin" : ""}`} />
                      <span>Kiểm tra</span>
                    </button>
                  </div>
                  {pollNote && <p className="text-[11px] text-amber-700 font-medium">{pollNote}</p>}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <a
                    href={vietqrOrder.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg px-2"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Mở trang PayOS dự phòng</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setVietqrOrder(null)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function PricingClient(props: PricingClientProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 flex items-center justify-center text-xs text-slate-600">Đang tải bảng giá...</div>}>
      <PricingContent {...props} />
    </Suspense>
  );
}
