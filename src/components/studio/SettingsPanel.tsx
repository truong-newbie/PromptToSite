"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft, BarChart3, Bell, Check, ChevronRight, Copy, CreditCard, ExternalLink, Globe, Info, KeyRound, Loader2, Mail, Plug, Plus, Send, Shield, ShieldAlert, Sparkles, Trash2, Webhook, Zap } from "lucide-react";
import { ApiTokenItem } from "@/lib/types";
import type { MarketingConfig } from "@/lib/marketing";
import { SITE_ORIGIN } from "@/lib/site-origin";
import { VIETQR_BANKS } from "@/lib/vietqr";
import { MarketingSettingsSection } from "./MarketingSettingsSection";

export interface StudioSettings {
  aiProvider: "auto" | "mock" | "gemini" | "openai";
  apiKey: string;
  telegramToken: string;
  telegramChatId: string;
}

type SettingsCategory = "domain" | "vietqr" | "notifications" | "ads" | "conversion" | "ai_dev";

interface Props {
  settings: StudioSettings;
  onChange: (next: StudioSettings) => void;
  projectId?: string;
  marketing?: MarketingConfig;
  brandName?: string;
  publishedSlug?: string;
  onBackToEditor?: () => void;
  onDomainChange?: (domain: string | undefined, status: "pending" | "verified" | "active") => void;
  onSaveMarketing?: (next: MarketingConfig | undefined) => void;
}

function Section({ icon, title, desc, children }: { icon: React.ReactNode; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white ring-1 ring-slate-200 shadow-soft p-5 space-y-3.5">
      <div className="flex items-start gap-3">
        <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0">{icon}</span>
        <div>
          <h4 className="text-sm font-bold text-slate-900">{title}</h4>
          {desc && <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">{desc}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">{children}</label>
);

export function SettingsPanel({ settings, onChange, projectId, marketing, brandName, publishedSlug, onBackToEditor, onDomainChange, onSaveMarketing }: Props) {
  const [activeCategory, setActiveCategory] = useState<SettingsCategory>("domain");
  const [origin, setOrigin] = useState(SITE_ORIGIN);
  const [copied, setCopied] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [savingTg, setSavingTg] = useState(false);
  const [maskedToken, setMaskedToken] = useState("");
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // Quản lý MCP Token (A3)
  const [tokens, setTokens] = useState<ApiTokenItem[]>([]);
  const [tokenName, setTokenName] = useState("");
  const [creatingToken, setCreatingToken] = useState(false);
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<string | null>(null);

  // Tích hợp Email & Webhook (C3)
  const [emailRecipient, setEmailRecipient] = useState("");
  const [emailActive, setEmailActive] = useState(false);
  const [emailMsg, setEmailMsg] = useState<string | null>(null);

  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [maskedWebhookSecret, setMaskedWebhookSecret] = useState("");
  const [webhookActive, setWebhookActive] = useState(false);
  const [webhookMsg, setWebhookMsg] = useState<string | null>(null);
  const [showSheetsSnippet, setShowSheetsSnippet] = useState(false);

  // Email tự động gửi cho khách (Phase 02)
  const [autoReplyActive, setAutoReplyActive] = useState(false);
  const [autoReplySubject, setAutoReplySubject] = useState("");
  const [autoReplyBody, setAutoReplyBody] = useState("");
  const [autoReplyGiftUrl, setAutoReplyGiftUrl] = useState("");
  const [autoReplyMsg, setAutoReplyMsg] = useState<string | null>(null);

  // Meta Conversions API server-side (Phase 03)
  const [capiActive, setCapiActive] = useState(false);
  const [capiPixelId, setCapiPixelId] = useState("");
  const [capiToken, setCapiToken] = useState("");
  const [maskedCapiToken, setMaskedCapiToken] = useState("");
  const [capiTestCode, setCapiTestCode] = useState("");
  const [capiMsg, setCapiMsg] = useState<string | null>(null);

  // Tài khoản nhận cọc VietQR (Phase 01)
  const [vqActive, setVqActive] = useState(false);
  const [vqBankId, setVqBankId] = useState("MB");
  const [vqAccountNo, setVqAccountNo] = useState("");
  const [vqAccountName, setVqAccountName] = useState("");
  const [vqDefaultAmount, setVqDefaultAmount] = useState("500000");
  const [vqMsg, setVqMsg] = useState<string | null>(null);

  // Nhật ký gửi gần nhất
  const [recentDeliveries, setRecentDeliveries] = useState<
    { at: string; channel: string; ok: boolean; status?: number; error?: string }[]
  >([]);

  // Tên miền riêng & SSL tự động (Vercel Domains API / Caddy fallback)
  const [customDomain, setCustomDomain] = useState("");
  const [domainStatus, setDomainStatus] = useState<"pending" | "verified" | "active">("pending");
  const [dnsRecord, setDnsRecord] = useState<{
    isApex: boolean;
    recordType: "A" | "CNAME";
    hostLabel: string;
    targetValue: string;
  } | null>(null);
  const [domainVerification, setDomainVerification] = useState<{ type: string; domain: string; value: string }[]>([]);
  const [domainMsg, setDomainMsg] = useState<{ ok: boolean; text: string; canTransfer?: boolean } | null>(null);
  const [savingDomain, setSavingDomain] = useState(false);
  const [verifyingDomain, setVerifyingDomain] = useState(false);
  const [removingDomain, setRemovingDomain] = useState(false);

  useEffect(() => {
    const host = window.location.hostname;
    const isVercelGitPreview = host.includes("-git-") && host.endsWith(".vercel.app");
    setOrigin(isVercelGitPreview ? SITE_ORIGIN : window.location.origin);
    fetch("/api/tokens")
      .then((r) => r.json())
      .then((d) => d.success && Array.isArray(d.tokens) && setTokens(d.tokens))
      .catch(() => {});

    // Chờ UUID dự án thật trước khi gọi các endpoint theo projectId để tránh lỗi 404 thoáng qua với "proj_default"
    if (!projectId || projectId === "proj_default") return;

    const qs = `?projectId=${encodeURIComponent(projectId)}`;
    fetch(`/api/integrations/telegram${qs}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setMaskedToken(d.maskedToken || "");
          onChange({ ...settings, telegramToken: "", telegramChatId: d.chatId || "" });
        }
      })
      .catch(() => {});

    fetch(`/api/integrations${qs}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setEmailRecipient(d.email?.recipient || "");
          setEmailActive(Boolean(d.email?.isActive));
          setAutoReplyActive(Boolean(d.autoReply?.isActive));
          setAutoReplySubject(d.autoReply?.subject || "");
          setAutoReplyBody(d.autoReply?.bodyText || "");
          setAutoReplyGiftUrl(d.autoReply?.giftUrl || "");
          setWebhookUrl(d.webhook?.url || "");
          setMaskedWebhookSecret(d.webhook?.maskedSecret || "");
          setWebhookActive(Boolean(d.webhook?.isActive));
          setCapiActive(Boolean(d.ads?.isActive));
          setCapiPixelId(d.ads?.pixelId || "");
          setMaskedCapiToken(d.ads?.maskedToken || "");
          setCapiTestCode(d.ads?.testEventCode || "");
          setVqActive(Boolean(d.vietqr?.isActive));
          setVqBankId(d.vietqr?.bankId || "MB");
          setVqAccountNo(d.vietqr?.accountNo || "");
          setVqAccountName(d.vietqr?.accountName || "");
          setVqDefaultAmount(String(d.vietqr?.defaultAmount || 500000));
          setRecentDeliveries(Array.isArray(d.recentDeliveries) ? d.recentDeliveries : []);
        }
      })
      .catch(() => {});

    fetch(`/api/domains${qs}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setCustomDomain(d.customDomain || "");
          setDomainStatus(d.domainStatus || "pending");
          setDnsRecord(d.dnsRecord || null);
          setDomainVerification(Array.isArray(d.verification) ? d.verification : []);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const set = <K extends keyof StudioSettings>(key: K, value: StudioSettings[K]) => onChange({ ...settings, [key]: value });

  const copy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(id);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* trình duyệt chặn clipboard */
    }
  };

  const handleCreateToken = async () => {
    setCreatingToken(true);
    try {
      const res = await fetch("/api/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: tokenName || "Claude Desktop Token" }),
      });
      const data = await res.json();
      if (data.success && data.token && data.item) {
        setNewlyCreatedToken(data.token);
        setTokens((prev) => [data.item, ...prev]);
        setTokenName("");
      }
    } finally {
      setCreatingToken(false);
    }
  };

  const handleRevokeToken = async (id: string) => {
    await fetch(`/api/tokens?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setTokens((prev) => prev.map((t) => (t.id === id ? { ...t, revokedAt: new Date().toISOString() } : t)));
  };

  const saveTelegramServer = async () => {
    setSavingTg(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/integrations/telegram", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          botToken: settings.telegramToken,
          chatId: settings.telegramChatId,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMaskedToken(data.maskedToken || "");
        onChange({ ...settings, telegramToken: "" });
        setTestResult({ ok: true, message: "Đã mã hóa AES-256-GCM và lưu cấu hình trên máy chủ." });
      } else {
        setTestResult({ ok: false, message: data.error || "Lưu thất bại" });
      }
    } catch {
      setTestResult({ ok: false, message: "Không kết nối được máy chủ." });
    } finally {
      setSavingTg(false);
    }
  };

  const testTelegram = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/telegram-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          botToken: settings.telegramToken,
          chatId: settings.telegramChatId,
        }),
      });
      const data = await res.json();
      setTestResult(data.success ? { ok: true, message: "Đã gửi tin thử, hãy kiểm tra Telegram của bạn." } : { ok: false, message: data.error || "Gửi thất bại" });
    } catch {
      setTestResult({ ok: false, message: "Không kết nối được máy chủ." });
    } finally {
      setTesting(false);
    }
  };

  const displayToken = newlyCreatedToken || "<token>";
  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        prompttosite: {
          command: "npx",
          args: ["-y", "mcp-remote", `${origin}/api/mcp`, "--header", `Authorization: Bearer ${displayToken}`],
        },
      },
    },
    null,
    2
  );

  const categories: {
    id: SettingsCategory;
    label: string;
    shortDesc: string;
    guideTitle: string;
    guideDesc: string;
    guideTip: string;
    icon: React.ReactNode;
    activeBadge?: string;
  }[] = [
    {
      id: "domain",
      label: "Tên miền riêng",
      shortDesc: "Gắn tên miền .vn/.com của riêng bạn",
      guideTitle: "Dùng tên miền thương hiệu của riêng bạn",
      guideDesc: "Thay vì gửi link dài mặc định, bạn có thể gắn tên miền riêng (như khuyenmai.shop.vn) để tăng độ tin cậy khi chạy quảng cáo. Hệ thống tự cấp chứng chỉ bảo mật HTTPS miễn phí.",
      guideTip: "Chỉ cần tạo 1 bản ghi DNS (CNAME hoặc A) tại nơi mua tên miền (Cloudflare, Tenten, Mắt Bão...).",
      icon: <Globe className="w-4 h-4 text-cyan-600" />,
      activeBadge: domainStatus === "active" ? "HTTPS Bật" : customDomain ? "Chờ DNS" : undefined,
    },
    {
      id: "vietqr",
      label: "Đặt cọc VietQR (CRM)",
      shortDesc: "Tạo link QR thu cọc theo từng khách",
      guideTitle: "Nhận tiền đặt cọc nhanh bằng mã VietQR",
      guideDesc: "Nhập Số tài khoản ngân hàng 1 lần duy nhất. Khi tư vấn khách trong tab Khách hàng, bạn bấm tạo link thanh toán QR riêng — khách mở link quét bằng app ngân hàng là tự điền sẵn số tiền và nội dung.",
      guideTip: "Không cần đăng ký cổng thanh toán phức tạp hay thẻ tín dụng, tiền về thẳng tài khoản của bạn.",
      icon: <CreditCard className="w-4 h-4 text-emerald-600" />,
      activeBadge: vqActive ? "Đã bật" : undefined,
    },
    {
      id: "notifications",
      label: "Thông báo & Chăm sóc",
      shortDesc: "Báo Telegram, Email & trả lời tự động",
      guideTitle: "Nhận tin báo đơn tức thì & chăm sóc tự động",
      guideDesc: "Mỗi khi có khách điền form trên Landing Page, hệ thống báo ngay về Telegram hoặc Email của bạn để gọi chốt nhanh, đồng thời có thể gửi email cảm ơn kèm link quà tặng cho khách.",
      guideTip: "Nên bật Telegram để nhận tin trong 1–2 giây ngay trên điện thoại.",
      icon: <Bell className="w-4 h-4 text-blue-600" />,
      activeBadge: maskedToken || emailActive || autoReplyActive ? "Đang bật" : undefined,
    },
    {
      id: "ads",
      label: "Quảng cáo & A/B Test",
      shortDesc: "Meta Pixel, TikTok, GA4, CAPI & Bản B",
      guideTitle: "Đo lường chuyển đổi chuẩn & tối ưu tỷ lệ chốt",
      guideDesc: "Gắn mã theo dõi Facebook, TikTok, Google Analytics để tối ưu máy học quảng cáo, bật Meta CAPI gửi sự kiện từ máy chủ chống sót đơn, và thử nghiệm 2 tiêu đề Hero (A/B) xem bản nào chốt tốt hơn.",
      guideTip: "Nếu bạn chạy Facebook Ads, hãy bật thêm Meta CAPI để không bị mất dữ liệu khi khách chặn cookie.",
      icon: <BarChart3 className="w-4 h-4 text-indigo-600" />,
      activeBadge: marketing?.metaPixelId || marketing?.tiktokPixelId || marketing?.abTestEnabled || capiActive ? "Đã cấu hình" : undefined,
    },
    {
      id: "conversion",
      label: "Tăng chuyển đổi (Popup & Chat)",
      shortDesc: "Link đẹp, nút Zalo/FB, Popup & Toast",
      guideTitle: "Giữ chân khách & tăng tỷ lệ để lại số điện thoại",
      guideDesc: "Tùy chỉnh đường dẫn ngắn dễ nhớ, gắn nút nổi Chat Zalo/Messenger, thanh đếm ngược tạo khan hiếm, Popup ưu đãi khi khách định rời trang và Social Proof Toast.",
      guideTip: "Nhớ bấm “Lưu cấu hình Marketing” rồi bấm “Xuất bản” lại để cập nhật lên trang công khai.",
      icon: <Sparkles className="w-4 h-4 text-amber-600" />,
      activeBadge: marketing?.popupEnabled || marketing?.zaloUrl || marketing?.countdownEnabled ? "Đã bật" : undefined,
    },
    {
      id: "ai_dev",
      label: "AI, Webhook & Kết nối",
      shortDesc: "Chọn AI, Google Sheets, n8n & MCP",
      guideTitle: "Tùy chọn mô hình AI & đồng bộ dữ liệu ngoài",
      guideDesc: "Chọn dùng AI hệ thống hoặc nhập API key riêng (BYOK), tự động đẩy khách mới sang Google Sheets / n8n / Zapier qua Webhook và tạo API Token kết nối Cursor/Claude.",
      guideTip: "Có sẵn đoạn mã Google Apps Script copy 1 chạm ở mục Webhook để đẩy lead thẳng vào Google Sheet.",
      icon: <Zap className="w-4 h-4 text-slate-700" />,
      activeBadge: webhookActive ? "Webhook Bật" : undefined,
    },
  ];

  const currentCat = categories.find((c) => c.id === activeCategory) || categories[0];

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50/70">
      {/* Thanh tiêu đề toàn trang Cài đặt */}
      <div className="bg-white border-b border-slate-200/80 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 flex-shrink-0">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight truncate">
            Trung tâm Cài đặt — {brandName || "Dự án"}
          </h2>
          <p className="text-[11px] text-slate-500 hidden sm:block">
            Chọn từng mục bên trái để xem hướng dẫn dễ hiểu và cấu hình linh hoạt cho dự án của bạn.
          </p>
        </div>
        {onBackToEditor && (
          <button
            type="button"
            onClick={onBackToEditor}
            className="btn-ghost min-h-[38px] px-3 py-1.5 text-xs font-bold flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Quay lại chỉnh trang
          </button>
        )}
      </div>

      {/* Bố cục 2 cột: Menu trái + Nội dung phải */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Menu điều hướng Cài đặt */}
        <nav
          aria-label="Danh mục cài đặt"
          className="lg:w-72 xl:w-80 flex-shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200/80 p-3 lg:p-4 flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto"
        >
          {categories.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`flex-shrink-0 lg:w-full text-left rounded-2xl p-3 border transition flex items-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  active
                    ? "bg-blue-50/90 border-blue-200 shadow-sm"
                    : "bg-white border-slate-200/70 hover:bg-slate-50 hover:border-slate-300"
                }`}
              >
                <span className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${active ? "bg-white shadow-sm" : "bg-slate-100"}`}>
                  {cat.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className={`text-xs font-extrabold truncate ${active ? "text-blue-900" : "text-slate-900"}`}>
                      {cat.label}
                    </span>
                    {cat.activeBadge && (
                      <span className="hidden lg:inline-flex px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[9px] font-bold flex-shrink-0">
                        {cat.activeBadge}
                      </span>
                    )}
                  </div>
                  <p className="hidden lg:block text-[11px] text-slate-500 leading-snug mt-0.5 line-clamp-2">
                    {cat.shortDesc}
                  </p>
                </div>
                <ChevronRight className={`hidden lg:block w-4 h-4 mt-1 flex-shrink-0 ${active ? "text-blue-600" : "text-slate-300"}`} />
              </button>
            );
          })}
        </nav>

        {/* Vùng nội dung chính */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-3xl mx-auto space-y-5">
            {/* Thẻ giải thích dễ hiểu */}
            <div className="rounded-2xl bg-gradient-to-br from-blue-50/90 via-white to-indigo-50/50 border border-blue-200/80 p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2 text-blue-800">
                <Info className="w-4 h-4 flex-shrink-0" />
                <h3 className="text-sm sm:text-base font-extrabold">{currentCat.guideTitle}</h3>
              </div>
              <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">{currentCat.guideDesc}</p>
              <p className="text-[11px] font-semibold text-blue-700 bg-white/80 border border-blue-100 rounded-xl px-3 py-2">
                💡 Mẹo nhanh: {currentCat.guideTip}
              </p>
            </div>

      {activeCategory === "ai_dev" && (
      <Section
        icon={<Zap className="w-4 h-4 text-amber-500" />}
        title="Trí tuệ nhân tạo"
        desc="AI hệ thống theo gói mặc định, BYOK hoặc Smart Template Engine miễn phí."
      >
        <div>
          <Label>Mô hình</Label>
          <select
            value={settings.aiProvider}
            onChange={(e) => set("aiProvider", e.target.value as StudioSettings["aiProvider"])}
            className="field"
          >
            <option value="auto">AI hệ thống (mặc định theo gói)</option>
            <option value="gemini">Google Gemini 2.0 Flash (BYOK)</option>
            <option value="openai">OpenAI GPT-4o mini (BYOK)</option>
            <option value="mock">Smart Template Engine (miễn phí)</option>
          </select>
        </div>
        {settings.aiProvider !== "mock" && (
          <div>
            <Label>API key</Label>
            <div className="relative">
              <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={settings.apiKey}
                onChange={(e) => set("apiKey", e.target.value)}
                placeholder="Dán API key"
                autoComplete="off"
                className="field pl-9 font-mono text-xs"
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5">Key chỉ giữ trong phiên làm việc này, không được lưu lại.</p>
          </div>
        )}
      </Section>
      )}

      {activeCategory === "notifications" && (
      <Section
        icon={<Bell className="w-4 h-4 text-blue-600" />}
        title="Thông báo khách mới qua Telegram"
        desc="Được mã hóa AES-256-GCM và lưu trên máy chủ theo từng dự án. Không còn lưu trong localStorage."
      >
        <div>
          <Label>
            Bot Token {maskedToken ? <span className="text-emerald-600 font-mono">(Đã lưu: {maskedToken})</span> : null}
          </Label>
          <input
            type="password"
            value={settings.telegramToken}
            onChange={(e) => set("telegramToken", e.target.value)}
            placeholder={maskedToken ? "Nhập mới nếu muốn thay đổi token..." : "7123456789:AAH..."}
            autoComplete="off"
            className="field font-mono text-xs"
          />
        </div>
        <div>
          <Label>Chat ID</Label>
          <input
            value={settings.telegramChatId}
            onChange={(e) => set("telegramChatId", e.target.value)}
            placeholder="123456789"
            autoComplete="off"
            className="field font-mono text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={saveTelegramServer}
            disabled={savingTg || (!settings.telegramToken && !settings.telegramChatId)}
            className="btn-primary py-2.5 text-xs disabled:opacity-50"
          >
            {savingTg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            Lưu cấu hình
          </button>
          <button
            onClick={testTelegram}
            disabled={testing || ((!settings.telegramToken && !maskedToken) || !settings.telegramChatId)}
            className="btn-ghost py-2.5 text-xs disabled:opacity-50"
          >
            {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Gửi tin thử
          </button>
        </div>
        {testResult && (
          <p className={`text-[11px] font-semibold ${testResult.ok ? "text-emerald-600" : "text-rose-600"}`}>{testResult.message}</p>
        )}
      </Section>
      )}

      {activeCategory === "notifications" && (
      <Section
        icon={<Mail className="w-4 h-4 text-emerald-600" />}
        title="Thông báo khách mới qua Email"
        desc="Gửi email tự động qua Resend ngay khi có khách đăng ký tư vấn."
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700">Kích hoạt gửi Email</span>
          <input
            type="checkbox"
            checked={emailActive}
            onChange={(e) => setEmailActive(e.target.checked)}
            className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
          />
        </div>
        <div>
          <Label>Email nhận thông báo</Label>
          <input
            type="email"
            value={emailRecipient}
            onChange={(e) => setEmailRecipient(e.target.value)}
            placeholder="cskh@thuonghieu.vn"
            className="field text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={async () => {
              const res = await fetch("/api/integrations", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ projectId, type: "email", recipient: emailRecipient, isActive: emailActive }),
              });
              const d = await res.json();
              setEmailMsg(d.success ? "Đã lưu cấu hình Email." : d.error || "Lưu thất bại");
            }}
            className="btn-primary py-2 text-xs"
          >
            <Check className="w-3.5 h-3.5" /> Lưu Email
          </button>
          <button
            type="button"
            disabled={!emailRecipient}
            onClick={async () => {
              const res = await fetch("/api/integrations", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ projectId, type: "email", recipient: emailRecipient }),
              });
              const d = await res.json();
              setEmailMsg(d.success ? "Đã gửi email thử nghiệm!" : d.error || "Gửi thử thất bại");
            }}
            className="btn-ghost py-2 text-xs disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> Gửi thử
          </button>
        </div>
        {emailMsg && <p className="text-[11px] font-semibold text-emerald-600">{emailMsg}</p>}
      </Section>
      )}

      {activeCategory === "ai_dev" && (
      <Section
        icon={<Webhook className="w-4 h-4 text-rose-600" />}
        title="Đồng bộ Webhook (CRM / Google Sheets / n8n)"
        desc="Bắn JSON kèm chữ ký HMAC-SHA256 (X-P2S-Signature), tự động thử lại tối đa 3 lần."
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700">Kích hoạt Webhook</span>
          <input
            type="checkbox"
            checked={webhookActive}
            onChange={(e) => setWebhookActive(e.target.checked)}
            className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
          />
        </div>
        <div>
          <Label>Webhook URL</Label>
          <input
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://hooks.zapier.com/... hoặc n8n webhook"
            className="field font-mono text-xs"
          />
        </div>
        <div>
          <Label>
            Khóa ký HMAC Secret {maskedWebhookSecret ? <span className="text-emerald-600 font-mono">({maskedWebhookSecret})</span> : null}
          </Label>
          <input
            type="password"
            value={webhookSecret}
            onChange={(e) => setWebhookSecret(e.target.value)}
            placeholder={maskedWebhookSecret ? "Nhập mới nếu muốn đổi secret..." : "Chuỗi bí mật ký X-P2S-Signature"}
            className="field font-mono text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={async () => {
              const res = await fetch("/api/integrations", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  projectId,
                  type: "webhook",
                  url: webhookUrl,
                  secret: webhookSecret,
                  isActive: webhookActive,
                }),
              });
              const d = await res.json();
              if (d.success) {
                setMaskedWebhookSecret(d.maskedSecret || "");
                setWebhookSecret("");
                setWebhookMsg("Đã lưu cấu hình Webhook.");
              } else {
                setWebhookMsg(d.error || "Lưu thất bại");
              }
            }}
            className="btn-primary py-2 text-xs"
          >
            <Check className="w-3.5 h-3.5" /> Lưu Webhook
          </button>
          <button
            type="button"
            disabled={!webhookUrl}
            onClick={async () => {
              const res = await fetch("/api/integrations", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ projectId, type: "webhook", url: webhookUrl, secret: webhookSecret }),
              });
              const d = await res.json();
              setWebhookMsg(d.success ? "Đã bắn thử Webhook thành công!" : d.error || "Gửi thử thất bại");
            }}
            className="btn-ghost py-2 text-xs disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> Bắn thử
          </button>
        </div>
        {webhookMsg && <p className="text-[11px] font-semibold text-emerald-600">{webhookMsg}</p>}

        {/* Preset Google Sheets Apps Script */}
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-700">Kết nối nhanh Google Sheets</span>
            <button
              type="button"
              onClick={() => setShowSheetsSnippet((v) => !v)}
              className="text-[11px] font-bold text-blue-600 hover:underline"
            >
              {showSheetsSnippet ? "Ẩn mã Script" : "Xem mã Apps Script"}
            </button>
          </div>
          {showSheetsSnippet && (
            <div className="space-y-1.5">
              <pre className="rounded-xl bg-slate-900 text-slate-100 text-[10px] p-2.5 overflow-x-auto font-mono leading-relaxed">{`function doPost(e) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var d = JSON.parse(e.postData.contents).flat || {};
  sh.appendRow([d.submittedAt, d.fullName, d.phone, d.email, d.note, d.utmSource, d.utmCampaign, d.abVariant]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true }));
}`}</pre>
              <button
                type="button"
                onClick={() =>
                  copy(
                    "sheets_script",
                    `function doPost(e) {\n  var sh = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();\n  var d = JSON.parse(e.postData.contents).flat || {};\n  sh.appendRow([d.submittedAt, d.fullName, d.phone, d.email, d.note, d.utmSource, d.utmCampaign, d.abVariant]);\n  return ContentService.createTextOutput(JSON.stringify({ ok: true }));\n}`
                  )
                }
                className="btn-ghost py-1.5 text-[11px] w-full"
              >
                {copied === "sheets_script" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied === "sheets_script" ? "Đã sao chép Apps Script" : "Sao chép mã Google Apps Script"}
              </button>
            </div>
          )}
        </div>

        {/* Nhật ký gửi gần nhất */}
        {recentDeliveries.length > 0 && (
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <Label>Nhật ký gửi tự động gần nhất</Label>
            <div className="max-h-32 overflow-y-auto space-y-1">
              {recentDeliveries.slice(0, 8).map((d, idx) => (
                <div key={`${d.at}-${idx}`} className="flex items-center justify-between gap-2 text-[10px] px-2 py-1 rounded-lg bg-slate-50 border border-slate-200/70">
                  <span className="font-mono uppercase text-slate-600">{d.channel}</span>
                  <span className={d.ok ? "text-emerald-700 font-bold" : "text-rose-600 font-bold"}>
                    {d.ok ? `OK${d.status ? ` (${d.status})` : ""}` : d.error || "Lỗi"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Section>
      )}

      {activeCategory === "notifications" && (
      <Section
        icon={<Mail className="w-4 h-4 text-emerald-600" />}
        title="Email tự động cho khách (Auto-Reply)"
        desc="Tự động gửi email cảm ơn / link quà tặng ngay khi khách để lại email trong form."
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700">Bật Auto-Reply Email</span>
          <input
            type="checkbox"
            checked={autoReplyActive}
            onChange={(e) => setAutoReplyActive(e.target.checked)}
            className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
          />
        </div>
        <div>
          <Label>Tiêu đề email</Label>
          <input
            value={autoReplySubject}
            onChange={(e) => setAutoReplySubject(e.target.value)}
            placeholder="Cảm ơn bạn đã đăng ký nhận ưu đãi!"
            className="field text-xs"
          />
        </div>
        <div>
          <Label>Nội dung email</Label>
          <textarea
            rows={3}
            value={autoReplyBody}
            onChange={(e) => setAutoReplyBody(e.target.value)}
            placeholder="Chào bạn, chúng tôi đã nhận được đăng ký và gửi kèm tài liệu bên dưới..."
            className="field text-xs"
          />
        </div>
        <div>
          <Label>Link tài liệu / Quà tặng (tùy chọn)</Label>
          <input
            value={autoReplyGiftUrl}
            onChange={(e) => setAutoReplyGiftUrl(e.target.value)}
            placeholder="https://drive.google.com/..."
            className="field font-mono text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={async () => {
              const res = await fetch("/api/integrations", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  projectId,
                  type: "auto_reply",
                  subject: autoReplySubject,
                  bodyText: autoReplyBody,
                  giftUrl: autoReplyGiftUrl,
                  isActive: autoReplyActive,
                }),
              });
              const d = await res.json();
              setAutoReplyMsg(d.success ? "Đã lưu Email tự động." : d.error || "Lưu thất bại");
            }}
            className="btn-primary py-2 text-xs"
          >
            <Check className="w-3.5 h-3.5" /> Lưu Auto-Reply
          </button>
          <button
            type="button"
            onClick={async () => {
              const res = await fetch("/api/integrations", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  projectId,
                  type: "auto_reply",
                  subject: autoReplySubject,
                  bodyText: autoReplyBody,
                  giftUrl: autoReplyGiftUrl,
                }),
              });
              const d = await res.json();
              setAutoReplyMsg(d.success ? "Đã gửi thử Auto-Reply!" : d.error || "Gửi thử thất bại");
            }}
            className="btn-ghost py-2 text-xs"
          >
            <Send className="w-3.5 h-3.5" /> Gửi thử
          </button>
        </div>
        {autoReplyMsg && <p className="text-[11px] font-semibold text-emerald-600">{autoReplyMsg}</p>}
      </Section>
      )}

      {activeCategory === "ads" && (
      <Section
        icon={<Shield className="w-4 h-4 text-blue-600" />}
        title="Meta Conversions API (CAPI Server-side)"
        desc="Gửi sự kiện Lead từ máy chủ kèm băm SHA-256 & chống trùng lặp event_id với Meta Pixel."
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700">Kích hoạt Meta CAPI</span>
          <input
            type="checkbox"
            checked={capiActive}
            onChange={(e) => setCapiActive(e.target.checked)}
            className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
          />
        </div>
        <div>
          <Label>Meta Pixel ID</Label>
          <input
            value={capiPixelId}
            onChange={(e) => setCapiPixelId(e.target.value)}
            placeholder="VD: 123456789012345"
            className="field font-mono text-xs"
          />
        </div>
        <div>
          <Label>
            Access Token (mã hóa AES) {maskedCapiToken ? <span className="text-emerald-600 font-mono">({maskedCapiToken})</span> : null}
          </Label>
          <input
            type="password"
            value={capiToken}
            onChange={(e) => setCapiToken(e.target.value)}
            placeholder={maskedCapiToken ? "Nhập mới nếu muốn đổi token..." : "EAAG..."}
            className="field font-mono text-xs"
          />
        </div>
        <div>
          <Label>Test Event Code (tùy chọn khi test trên Events Manager)</Label>
          <input
            value={capiTestCode}
            onChange={(e) => setCapiTestCode(e.target.value)}
            placeholder="VD: TEST12345"
            className="field font-mono text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={async () => {
              const res = await fetch("/api/integrations", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  projectId,
                  type: "ads",
                  pixelId: capiPixelId,
                  accessToken: capiToken,
                  testEventCode: capiTestCode,
                  isActive: capiActive,
                }),
              });
              const d = await res.json();
              if (d.success) {
                setMaskedCapiToken(d.maskedToken || "");
                setCapiToken("");
                setCapiMsg("Đã lưu cấu hình Meta CAPI.");
              } else {
                setCapiMsg(d.error || "Lưu thất bại");
              }
            }}
            className="btn-primary py-2 text-xs"
          >
            <Check className="w-3.5 h-3.5" /> Lưu CAPI
          </button>
          <button
            type="button"
            disabled={!capiPixelId}
            onClick={async () => {
              const res = await fetch("/api/integrations", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  projectId,
                  type: "ads",
                  pixelId: capiPixelId,
                  accessToken: capiToken,
                  testEventCode: capiTestCode,
                }),
              });
              const d = await res.json();
              setCapiMsg(d.success ? "Đã bắn sự kiện Lead thử nghiệm tới Meta CAPI!" : d.error || "Gửi thử thất bại");
            }}
            className="btn-ghost py-2 text-xs disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> Bắn thử
          </button>
        </div>
        {capiMsg && <p className="text-[11px] font-semibold text-emerald-600">{capiMsg}</p>}
      </Section>
      )}

      {activeCategory === "vietqr" && (
      <Section
        icon={<CreditCard className="w-4 h-4 text-emerald-600" />}
        title="Tài khoản nhận cọc VietQR (CRM)"
        desc="Nhập 1 lần để tạo link mã QR chuyển khoản riêng cho từng Lead ngay trong tab Khách hàng."
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700">Kích hoạt tạo link đặt cọc VietQR</span>
          <input
            type="checkbox"
            checked={vqActive}
            onChange={(e) => setVqActive(e.target.checked)}
            className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
          />
        </div>
        <div>
          <Label>Ngân hàng nhận tiền</Label>
          <select value={vqBankId} onChange={(e) => setVqBankId(e.target.value)} className="field text-xs">
            {VIETQR_BANKS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.shortName} ({b.id})
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <Label>Số tài khoản</Label>
            <input
              value={vqAccountNo}
              onChange={(e) => setVqAccountNo(e.target.value)}
              placeholder="VD: 0988123456"
              className="field font-mono text-xs"
            />
          </div>
          <div>
            <Label>Tiền cọc mặc định (VND)</Label>
            <input
              type="number"
              min={0}
              step={50000}
              value={vqDefaultAmount}
              onChange={(e) => setVqDefaultAmount(e.target.value)}
              placeholder="500000"
              className="field font-mono text-xs"
            />
          </div>
        </div>
        <div>
          <Label>Tên chủ tài khoản (không dấu)</Label>
          <input
            value={vqAccountName}
            onChange={(e) => setVqAccountName(e.target.value)}
            placeholder="VD: NGUYEN VAN AN"
            className="field text-xs uppercase"
          />
        </div>
        <button
          type="button"
          onClick={async () => {
            const res = await fetch("/api/integrations", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                projectId,
                type: "vietqr",
                bankId: vqBankId,
                accountNo: vqAccountNo,
                accountName: vqAccountName,
                defaultAmount: Number(vqDefaultAmount) || 0,
                isActive: vqActive || Boolean(vqAccountNo.trim()),
              }),
            });
            const d = await res.json();
            if (d.success) {
              setVqActive(Boolean(d.isActive));
              setVqMsg("Đã lưu tài khoản nhận cọc VietQR.");
            } else {
              setVqMsg(d.error || "Lưu thất bại");
            }
          }}
          className="btn-primary w-full py-2 text-xs"
        >
          <Check className="w-3.5 h-3.5" /> Lưu tài khoản VietQR
        </button>
        {vqMsg && <p className="text-[11px] font-semibold text-emerald-600">{vqMsg}</p>}
      </Section>
      )}

      {activeCategory === "ai_dev" && (
      <Section
        icon={<Plug className="w-4 h-4 text-indigo-600" />}
        title="Kết nối MCP & API Token"
        desc="Tạo khóa cá nhân (SHA-256) để Claude Desktop, Cursor điều khiển dự án của bạn an toàn."
      >
        <div>
          <Label>Endpoint</Label>
          <div className="flex gap-2">
            <code className="flex-1 min-w-0 truncate rounded-xl bg-slate-900 text-emerald-400 text-[11px] px-3 py-2.5 font-mono">{origin}/api/mcp</code>
            <button onClick={() => copy("url", `${origin}/api/mcp`)} className="btn-ghost px-3" aria-label="Sao chép endpoint">
              {copied === "url" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Tạo API Token */}
        <div className="pt-1 space-y-2">
          <Label>Tạo API Token mới</Label>
          <div className="flex gap-2">
            <input
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              placeholder="Tên gợi nhớ (VD: Máy bàn văn phòng)"
              className="field flex-1 text-xs"
            />
            <button
              onClick={handleCreateToken}
              disabled={creatingToken}
              className="btn-primary px-3 py-2 text-xs flex-shrink-0"
            >
              {creatingToken ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Tạo token
            </button>
          </div>
        </div>

        {newlyCreatedToken && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
            <p className="text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
              Hãy sao chép ngay – Token chỉ hiển thị duy nhất 1 lần:
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate bg-white px-2.5 py-1.5 rounded-lg border border-amber-200 font-mono text-[11px] text-slate-900">
                {newlyCreatedToken}
              </code>
              <button
                onClick={() => copy("newtok", newlyCreatedToken)}
                className="btn-ghost px-2.5 py-1.5 text-xs"
              >
                {copied === "newtok" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        )}

        {tokens.length > 0 && (
          <div className="space-y-1.5">
            <Label>Danh sách Token đã cấp</Label>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {tokens.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 truncate">{t.name}</p>
                    <p className="text-[10px] font-mono text-slate-500">
                      {t.tokenHint} {t.revokedAt ? "• Đã thu hồi" : t.lastUsedAt ? "• Đã dùng" : "• Chưa dùng"}
                    </p>
                  </div>
                  {!t.revokedAt && (
                    <button
                      onClick={() => handleRevokeToken(t.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                      title="Thu hồi token"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <Label>Cấu hình cho Claude Desktop</Label>
          <div className="relative">
            <pre className="rounded-xl bg-slate-900 text-slate-200 text-[10px] leading-relaxed p-3 overflow-x-auto font-mono">{mcpSnippet}</pre>
            <button
              onClick={() => copy("cfg", mcpSnippet)}
              className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center transition"
              aria-label="Sao chép cấu hình"
            >
              {copied === "cfg" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
        <p className="text-[10px] text-slate-400">
          Công cụ: list_blocks, read_block, patch_block, reorder_blocks, deploy_site, generate_landing_page, publish_landing_page, get_crm_leads.
        </p>
      </Section>
      )}

      {activeCategory === "domain" && (
      <Section
        icon={<Globe className="w-4 h-4 text-cyan-600" />}
        title="Tên miền riêng & SSL tự động"
        desc="Chỉ cần trỏ 1 bản ghi DNS (CNAME hoặc A), hệ thống tự động cấp chứng chỉ HTTPS miễn phí."
      >
        <div className="flex gap-2">
          <input
            value={customDomain}
            onChange={(e) => setCustomDomain(e.target.value)}
            placeholder="khuyenmai.thuonghieu.vn"
            className="field flex-1 text-xs font-mono"
          />
          <button
            type="button"
            disabled={savingDomain}
            onClick={async () => {
              setSavingDomain(true);
              setDomainMsg(null);
              const res = await fetch("/api/domains", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ projectId, domain: customDomain }),
              });
              const d = await res.json();
              setSavingDomain(false);
              if (!res.ok || !d.success) {
                setDomainMsg({ ok: false, text: d.error || "Không lưu được tên miền.", canTransfer: Boolean(d.canTransfer) });
                return;
              }
              setCustomDomain(d.customDomain || "");
              setDomainStatus(d.domainStatus || "pending");
              setDnsRecord(d.dnsRecord || null);
              setDomainVerification(Array.isArray(d.verification) ? d.verification : []);
              onDomainChange?.(d.customDomain || undefined, d.domainStatus || "pending");
              setDomainMsg({
                ok: true,
                text: "Đã đăng ký tên miền. Hãy thêm đúng 1 bản ghi DNS bên dưới rồi bấm Kiểm tra & Kích hoạt.",
              });
            }}
            className="btn-primary px-3 py-2 text-xs flex-shrink-0"
          >
            {savingDomain ? "..." : "Lưu"}
          </button>
        </div>

        {customDomain && dnsRecord && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-700">Trạng thái HTTPS:</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  domainStatus === "active"
                    ? "bg-emerald-100 text-emerald-700"
                    : domainStatus === "verified"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-amber-100 text-amber-700"
                }`}
              >
                {domainStatus === "active"
                  ? "Đang hoạt động HTTPS ✓"
                  : domainStatus === "verified"
                    ? "Đã xác minh DNS"
                    : "Chờ trỏ DNS"}
              </span>
            </div>

            <div className="rounded-lg bg-white border border-slate-200/80 p-2.5 space-y-1.5 font-mono text-[10px] text-slate-700">
              <div className="flex items-center justify-between gap-2">
                <span>
                  Loại: <strong className="text-slate-900">{dnsRecord.recordType}</strong>
                </span>
                <span className="text-slate-400">{dnsRecord.isApex ? "Tên miền gốc" : "Tên miền phụ"}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">
                  Tên (Host): <strong className="text-slate-900">{dnsRecord.hostLabel}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => copy("dns_host", dnsRecord.hostLabel)}
                  className="text-blue-600 font-sans font-bold hover:underline flex-shrink-0"
                >
                  {copied === "dns_host" ? "Đã chép" : "Copy"}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">
                  Giá trị: <strong className="text-blue-700">{dnsRecord.targetValue}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => copy("dns_val", dnsRecord.targetValue)}
                  className="text-blue-600 font-sans font-bold hover:underline flex-shrink-0"
                >
                  {copied === "dns_val" ? "Đã chép" : "Copy"}
                </button>
              </div>
            </div>

            {domainVerification.length > 0 && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 space-y-1 font-mono text-[10px] text-amber-900">
                <p className="font-sans font-bold text-[10px]">Xác minh chủ sở hữu bổ sung (TXT):</p>
                {domainVerification.map((v, i) => (
                  <div key={i} className="space-y-0.5 break-all">
                    <p>Host: <strong>{v.domain}</strong></p>
                    <p>Giá trị: <strong>{v.value}</strong></p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={verifyingDomain}
                onClick={async () => {
                  setVerifyingDomain(true);
                  setDomainMsg(null);
                  const res = await fetch("/api/domains/verify", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ projectId }),
                  });
                  const d = await res.json();
                  setVerifyingDomain(false);
                  if (Array.isArray(d.verification)) setDomainVerification(d.verification);
                  if (d.dnsRecord) setDnsRecord(d.dnsRecord);
                  if (!res.ok || !d.success) {
                    if (d.domainStatus) {
                      setDomainStatus(d.domainStatus);
                      onDomainChange?.(customDomain || undefined, d.domainStatus);
                    }
                    setDomainMsg({ ok: false, text: d.error || "Chưa xác minh được DNS." });
                    return;
                  }
                  const nextStatus = (d.domainStatus || "active") as "pending" | "verified" | "active";
                  setDomainStatus(nextStatus);
                  setDomainVerification([]);
                  onDomainChange?.(customDomain || undefined, nextStatus);
                  setDomainMsg({ ok: true, text: d.message || "Đã kích hoạt HTTPS thành công!" });
                }}
                className="flex-1 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition disabled:opacity-50"
              >
                {verifyingDomain ? "Đang kiểm tra DNS..." : "Kiểm tra & Kích hoạt"}
              </button>
              {domainStatus === "active" && (
                <a
                  href={`https://${customDomain}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Mở
                </a>
              )}
              <button
                type="button"
                disabled={removingDomain}
                onClick={async () => {
                  setRemovingDomain(true);
                  setDomainMsg(null);
                  const res = await fetch(`/api/domains?projectId=${encodeURIComponent(projectId || "")}`, {
                    method: "DELETE",
                  });
                  setRemovingDomain(false);
                  if (res.ok) {
                    setCustomDomain("");
                    setDnsRecord(null);
                    setDomainVerification([]);
                    setDomainStatus("pending");
                    onDomainChange?.(undefined, "pending");
                    setDomainMsg({ ok: true, text: "Đã gỡ tên miền khỏi dự án." });
                  }
                }}
                title="Gỡ tên miền"
                aria-label="Gỡ tên miền"
                className="px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 transition disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
        {domainMsg && (
          <div className="space-y-2">
            <p className={`text-[11px] font-semibold ${domainMsg.ok ? "text-emerald-600" : "text-rose-600"}`}>
              {domainMsg.text}
            </p>
            {domainMsg.canTransfer && (
              <button
                type="button"
                disabled={savingDomain}
                onClick={async () => {
                  setSavingDomain(true);
                  setDomainMsg(null);
                  const res = await fetch("/api/domains", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ projectId, domain: customDomain, forceTransfer: true }),
                  });
                  const d = await res.json();
                  setSavingDomain(false);
                  if (!res.ok || !d.success) {
                    setDomainMsg({ ok: false, text: d.error || "Không chuyển được tên miền." });
                    return;
                  }
                  setCustomDomain(d.customDomain || "");
                  setDomainStatus(d.domainStatus || "pending");
                  setDnsRecord(d.dnsRecord || null);
                  setDomainVerification(Array.isArray(d.verification) ? d.verification : []);
                  onDomainChange?.(d.customDomain || undefined, d.domainStatus || "pending");
                  setDomainMsg({
                    ok: true,
                    text: "Đã chuyển tên miền sang dự án này! Hãy kiểm tra bản ghi DNS bên dưới rồi bấm Kiểm tra & Kích hoạt.",
                  });
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 text-xs font-bold transition disabled:opacity-50"
              >
                Chuyển tên miền sang dự án này ngay
              </button>
            )}
          </div>
        )}
      </Section>
      )}

      {(activeCategory === "ads" || activeCategory === "conversion") && onSaveMarketing && (
        <MarketingSettingsSection
          marketing={marketing}
          brandName={brandName || "PromptToSite"}
          publishedSlug={publishedSlug}
          group={activeCategory}
          onSaveMarketing={onSaveMarketing}
        />
      )}
          </div>
        </div>
      </div>
    </div>
  );
}
