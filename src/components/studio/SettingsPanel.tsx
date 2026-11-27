"use client";

import React, { useEffect, useState } from "react";
import { Bell, Check, Copy, Globe, KeyRound, Loader2, Mail, Plug, Plus, Send, ShieldAlert, Trash2, Webhook, Zap } from "lucide-react";
import { ApiTokenItem } from "@/lib/types";
import type { MarketingConfig } from "@/lib/marketing";
import { MarketingSettingsSection } from "./MarketingSettingsSection";

export interface StudioSettings {
  aiProvider: "auto" | "mock" | "gemini" | "openai";
  apiKey: string;
  telegramToken: string;
  telegramChatId: string;
}

interface Props {
  settings: StudioSettings;
  onChange: (next: StudioSettings) => void;
  projectId?: string;
  marketing?: MarketingConfig;
  brandName?: string;
  publishedSlug?: string;
  onSaveMarketing?: (next: MarketingConfig | undefined) => void;
}

function Section({ icon, title, desc, children }: { icon: React.ReactNode; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white ring-1 ring-slate-200 shadow-soft p-4 space-y-3">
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

export function SettingsPanel({ settings, onChange, projectId, marketing, brandName, publishedSlug, onSaveMarketing }: Props) {
  const [origin, setOrigin] = useState("http://localhost:3000");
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

  // Tên miền riêng & Caddy On-Demand TLS (Phase 3)
  const [customDomain, setCustomDomain] = useState("");
  const [domainVerifyCode, setDomainVerifyCode] = useState("");
  const [domainStatus, setDomainStatus] = useState<"pending" | "verified" | "active">("pending");
  const [cnameTarget, setCnameTarget] = useState("cname.prompttosite.vn");
  const [domainMsg, setDomainMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingDomain, setSavingDomain] = useState(false);
  const [verifyingDomain, setVerifyingDomain] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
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
          setWebhookUrl(d.webhook?.url || "");
          setMaskedWebhookSecret(d.webhook?.maskedSecret || "");
          setWebhookActive(Boolean(d.webhook?.isActive));
        }
      })
      .catch(() => {});

    fetch(`/api/domains${qs}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setCustomDomain(d.customDomain || "");
          setDomainVerifyCode(d.domainVerifyCode || "");
          setDomainStatus(d.domainStatus || "pending");
          if (d.cnameTarget) setCnameTarget(d.cnameTarget);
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

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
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

      {/* Thông báo qua Email (Resend) (C3) */}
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

      {/* Đồng bộ Webhook CRM / Google Sheets / n8n (C3) */}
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
      </Section>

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

      <Section
        icon={<Globe className="w-4 h-4 text-cyan-600" />}
        title="Tên miền riêng & SSL tự động (Caddy)"
        desc="Trỏ CNAME + TXT để gắn tên miền của riêng bạn và tự động cấp chứng chỉ HTTPS."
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
                setDomainMsg({ ok: false, text: d.error || "Không lưu được tên miền." });
                return;
              }
              setCustomDomain(d.customDomain || "");
              setDomainVerifyCode(d.domainVerifyCode || "");
              setDomainStatus(d.domainStatus || "pending");
              setDomainMsg({ ok: true, text: "Đã lưu tên miền. Hãy tạo 2 bản ghi DNS bên dưới rồi bấm Kiểm tra DNS." });
            }}
            className="btn-primary px-3 py-2 text-xs flex-shrink-0"
          >
            {savingDomain ? "..." : "Lưu"}
          </button>
        </div>

        {customDomain && domainVerifyCode && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700">Trạng thái SSL:</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  domainStatus === "verified" || domainStatus === "active"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {domainStatus === "verified" || domainStatus === "active" ? "Đã xác minh DNS" : "Chờ xác minh TXT"}
              </span>
            </div>
            <div className="space-y-1 font-mono text-[10px] text-slate-600">
              <p>
                <strong>CNAME:</strong> {customDomain} → <span className="text-blue-700">{cnameTarget}</span>
              </p>
              <p className="break-all">
                <strong>TXT:</strong> _p2s-verify.{customDomain} → <span className="text-blue-700">{domainVerifyCode}</span>
              </p>
            </div>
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
                if (!res.ok || !d.success) {
                  setDomainMsg({ ok: false, text: d.error || "Chưa xác minh được DNS." });
                  return;
                }
                setDomainStatus("verified");
                setDomainMsg({ ok: true, text: d.message || "Đã xác minh DNS thành công!" });
              }}
              className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition disabled:opacity-50"
            >
              {verifyingDomain ? "Đang kiểm tra DNS..." : "Kiểm tra DNS & Kích hoạt SSL"}
            </button>
          </div>
        )}
        {domainMsg && (
          <p className={`text-[11px] font-semibold ${domainMsg.ok ? "text-emerald-600" : "text-rose-600"}`}>
            {domainMsg.text}
          </p>
        )}
      </Section>

      {onSaveMarketing && (
        <MarketingSettingsSection
          marketing={marketing}
          brandName={brandName || "PromptToSite"}
          publishedSlug={publishedSlug}
          onSaveMarketing={onSaveMarketing}
        />
      )}
    </div>
  );
}
