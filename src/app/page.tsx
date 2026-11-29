"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import confetti from "canvas-confetti";
import {
  Award,
  Bell,
  Check,
  CircleCheck,
  Download,
  Eye,
  Globe,
  Lock,
  Monitor,
  MessageSquare,
  Pencil,
  Settings,
  ShieldCheck,
  Smartphone,
  Tablet,
  TriangleAlert,
  Users,
  LogOut,
  User as UserIcon,
  Undo2,
  Redo2,
  History,
  FolderKanban,
  BarChart3,
  Layers,
  LayoutTemplate,
  Gauge,
  X,
  Sparkles,
} from "lucide-react";
import { PromptToSiteLogo } from "@/components/Logo";
import { ChatMessage, ChatPanel, GENERATION_STEPS } from "@/components/studio/ChatPanel";
import { BlockOutlinePanel } from "@/components/studio/BlockOutlinePanel";
import { LeadsPanel } from "@/components/studio/LeadsPanel";
import { SettingsPanel, StudioSettings } from "@/components/studio/SettingsPanel";
import { PublishModal, PublishState } from "@/components/studio/PublishModal";
import { HistoryDrawer, VersionRecord } from "@/components/studio/HistoryDrawer";
import { ImageModal } from "@/components/studio/ImageModal";
import { TemplateGalleryModal } from "@/components/studio/TemplateGalleryModal";
import { CroAuditModal } from "@/components/studio/CroAuditModal";
import { AnalyticsPanel } from "@/components/studio/AnalyticsPanel";
import { runCroAudit } from "@/lib/cro-audit";
import {
  BLOCK_CATALOG,
  BlockDocumentV2,
  COLOR_THEMES,
  ColorTheme,
  FONT_CATALOG,
  INDUSTRY_PRESETS,
  TemplateBlockConfig,
  addBlockListItem,
  applyBlockFieldEdit,
  applyLegacyKeyEdit,
  applyThemeFont,
  buildDocFromTemplatePreset,
  extractV1FromV2,
  isBlockDocumentV2,
  migrateConfigV1ToV2,
  moveBlock,
  removeBlockListItem,
  reorderBlocks,
  resolveFontOption,
  setBlockVariant,
  toggleBlockVisibility,
} from "@/lib/blocks/template-engine";
import { IndustryType, LeadSubmission } from "@/lib/types";

type Device = "desktop" | "tablet" | "mobile";
type Tab = "chat" | "blocks" | "crm" | "analytics" | "settings";
type ToastState = { text: string; tone: "ok" | "error" } | null;

const DEVICE_WIDTH: Record<Device, string> = { desktop: "100%", tablet: "768px", mobile: "390px" };

const WELCOME: ChatMessage = {
  role: "assistant",
  text: "Xin chào! Mình là trợ lý của PromptToSite. Bạn muốn tạo landing page cho ngành hay sản phẩm nào? Hãy gõ mô tả, hoặc chọn nhanh một ngành mẫu bên dưới.",
  time: "Vừa xong",
};

const clock = () => new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "") || "trangcuaban";

export default function StudioPage() {
  const [device, setDevice] = useState<Device>("desktop");
  const [tab, setTab] = useState<Tab>("chat");
  const [mobileView, setMobileView] = useState<"panel" | "preview">("panel");

  const [industry, setIndustry] = useState<IndustryType>("spa");
  const [blockDoc, setBlockDoc] = useState<BlockDocumentV2>(() => migrateConfigV1ToV2(INDUSTRY_PRESETS.spa, "spa"));
  const config = useMemo(() => extractV1FromV2(blockDoc, INDUSTRY_PRESETS[industry] || INDUSTRY_PRESETS.spa), [blockDoc, industry]);
  const [projectId, setProjectId] = useState<string>("proj_default");
  const [siteReady, setSiteReady] = useState(false);
  const [siteMeta, setSiteMeta] = useState<{ publishedSlug?: string; customDomain?: string; domainStatus?: string }>({});
  const [projects, setProjects] = useState<{ id: string; name: string; industry: IndustryType }[]>([]);
  const [undoStack, setUndoStack] = useState<BlockDocumentV2[]>([]);
  const [redoStack, setRedoStack] = useState<BlockDocumentV2[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [croAuditOpen, setCroAuditOpen] = useState(false);
  const croResult = useMemo(() => runCroAudit(blockDoc, siteMeta.publishedSlug), [blockDoc, siteMeta.publishedSlug]);
  const [imageTarget, setImageTarget] = useState<{ blockId: string; field: string }>({ blockId: "blk_hero", field: "heroImage" });
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>("blk_hero");
  const [aiBarBlockId, setAiBarBlockId] = useState<string | null>(null);
  const [aiBarPrompt, setAiBarPrompt] = useState("");
  const [patchingBlockId, setPatchingBlockId] = useState<string | null>(null);
  // HTML nạp vào iframe. Chỉ đổi khi tạo/tải trang mới hoặc đổi bố cục, nên sửa text trực tiếp không làm iframe tải lại.
  const [previewHtml, setPreviewHtml] = useState<string>(
    "<!doctype html><html><body style='margin:0;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f8fafc;color:#64748b;font-size:14px'>Đang tải xem trước...</body></html>"
  );
  const [renderNonce, setRenderNonce] = useState(1);

  const [generating, setGenerating] = useState(false);
  const [step, setStep] = useState(0);
  const [isEditMode, setIsEditMode] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);

  const [leads, setLeads] = useState<LeadSubmission[]>([]);
  const [leadQuota, setLeadQuota] = useState<{ used: number; limit: number; lockedCount: number; planName: string } | null>(null);
  const [leadAlert, setLeadAlert] = useState<{ lead: LeadSubmission; telegram: boolean } | null>(null);
  const [settings, setSettings] = useState<StudioSettings>({ aiProvider: "auto", apiKey: "", telegramToken: "", telegramChatId: "" });
  const [publish, setPublish] = useState<PublishState | null>(null);
  const [currentUser, setCurrentUser] = useState<{ fullName: string; email: string; isAdmin?: boolean } | null>(null);
  const [planInfo, setPlanInfo] = useState<{ planTier: string; name: string } | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const generateAbortRef = useRef<AbortController | null>(null);
  const iframeLoadedResolveRef = useRef<(() => void) | null>(null);
  const hydrated = useRef(false);
  const knownVersion = useRef(0);
  const remoteApplied = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();
  const alertTimer = useRef<ReturnType<typeof setTimeout>>();
  const ownLeadIds = useRef(new Set<string>());
  const leadsRef = useRef<LeadSubmission[]>([]);
  const latest = useRef({ settings, config, blockDoc });
  latest.current = { settings, config, blockDoc };
  leadsRef.current = leads;

  const selectedThemeId = COLOR_THEMES.find((t) => t.primary === blockDoc.theme.primaryColorHex)?.id;

  const showToast = useCallback((text: string, tone: "ok" | "error" = "ok") => {
    setToast({ text, tone });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const loadPage = useCallback((cfgOrDoc: TemplateBlockConfig | BlockDocumentV2, ind: IndustryType, html?: string) => {
    const nextDoc = isBlockDocumentV2(cfgOrDoc) ? cfgOrDoc : migrateConfigV1ToV2(cfgOrDoc, ind);
    setBlockDoc(nextDoc);
    setIndustry(ind);
    if (html) {
      setPreviewHtml(html);
    } else {
      setRenderNonce((n) => n + 1);
    }
    setIsEditMode(false);
  }, []);

  const updateDocWithHistory = useCallback((updater: (prev: BlockDocumentV2) => BlockDocumentV2, reloadIframe = false) => {
    setBlockDoc((prev) => {
      const next = updater(prev);
      setUndoStack((u) => [...u.slice(-49), prev]);
      setRedoStack([]);
      return next;
    });
    if (reloadIframe) {
      setRenderNonce((n) => n + 1);
    }
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1];
      setBlockDoc((cur) => {
        setRedoStack((r) => [...r, cur]);
        return previous;
      });
      setRenderNonce((n) => n + 1);
      setIsEditMode(false);
      showToast("Đã hoàn tác (Undo)");
      return u.slice(0, -1);
    });
  }, [showToast]);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const nextDoc = r[r.length - 1];
      setBlockDoc((cur) => {
        setUndoStack((u) => [...u, cur]);
        return nextDoc;
      });
      setRenderNonce((n) => n + 1);
      setIsEditMode(false);
      showToast("Đã làm lại (Redo)");
      return r.slice(0, -1);
    });
  }, [showToast]);

  // Đồng bộ HTML xem trước từ Go Harness qua /api/render (debounce 300ms + AbortController)
  useEffect(() => {
    if (renderNonce === 0) return;
    const ac = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/render", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ blockDoc: latest.current.blockDoc, options: { disablePixels: true } }),
          signal: ac.signal,
        });
        const d = await res.json().catch(() => ({}));
        if (res.ok && typeof d.html === "string") {
          setPreviewHtml(d.html);
        } else if (res.status === 503) {
          showToast(d.error || "Core Engine (Go Harness) chưa được kết nối.", "error");
        }
      } catch {
        // Ignore aborted or transient fetch errors
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      ac.abort();
    };
  }, [renderNonce, showToast]);

  // Phím tắt Ctrl+Z / Ctrl+Shift+Z (ngoài ô nhập liệu) (B1)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  // ---------- Nạp dữ liệu ban đầu & đồng bộ tab/device trên URL ----------
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const urlProj = sp.get("project") || undefined;
    const urlTab = sp.get("tab") as Tab | null;
    const urlDevice = sp.get("device") as Device | null;
    if (urlTab && ["chat", "blocks", "crm", "analytics", "settings"].includes(urlTab)) setTab(urlTab);
    if (urlDevice && ["desktop", "tablet", "mobile"].includes(urlDevice)) setDevice(urlDevice);

    fetch("/api/auth")
      .then((r) => r.json())
      .then((d) => {
        if (d.user) setCurrentUser({ fullName: d.user.fullName, email: d.user.email, isAdmin: Boolean(d.isAdmin) });
        if (d.subscription && d.planInfo) setPlanInfo({ planTier: d.subscription.planTier, name: d.planInfo.name });
      })
      .catch(() => {});

    fetch("/api/projects")
      .then((r) => r.json())
      .then((d) => d.success && Array.isArray(d.projects) && setProjects(d.projects))
      .catch(() => {});

    fetch("/api/leads")
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.leads)) setLeads(d.leads);
        if (d.leadQuota) setLeadQuota({ used: d.leadQuota.used, limit: d.leadQuota.limit, lockedCount: d.leadQuota.lockedCount, planName: d.leadQuota.planName });
      })
      .catch(() => {});

    const siteUrl = urlProj ? `/api/site?projectId=${encodeURIComponent(urlProj)}` : "/api/site";
    fetch(siteUrl)
      .then((r) => r.json())
      .then((d) => {
        if (d.site) {
          knownVersion.current = d.site.version;
          if (d.site.projectId) setProjectId(d.site.projectId);
          setSiteMeta({
            publishedSlug: d.site.publishedSlug,
            customDomain: d.site.customDomain,
            domainStatus: d.site.domainStatus,
          });
          remoteApplied.current = true; // đã khớp với máy chủ, không cần đẩy ngược lại
          loadPage(d.site.blockDoc || d.site.config, d.site.industry);
        }
      })
      .catch(() => {})
      .finally(() => {
        hydrated.current = true;
        setSiteReady(true);
      });
  }, [loadPage]);

  useEffect(() => {
    if (!hydrated.current) return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    url.searchParams.set("device", device);
    if (projectId && projectId !== "proj_default") url.searchParams.set("project", projectId);
    window.history.replaceState({}, "", url.toString());
  }, [tab, device, projectId]);

  // ---------- Đồng bộ trang đang soạn lên máy chủ (để MCP đọc được) ----------
  useEffect(() => {
    if (!hydrated.current) return;
    if (remoteApplied.current) {
      remoteApplied.current = false;
      return;
    }
    const t = setTimeout(() => {
      fetch("/api/site", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config, blockDoc, industry, projectId }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (typeof d.version === "number") knownVersion.current = d.version;
          if (typeof d.projectId === "string") setProjectId(d.projectId);
        })
        .catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, [config, blockDoc, industry, projectId]);

  // ---------- Theo dõi thay đổi từ AI Agent (MCP) và lead mới từ trang đã xuất bản ----------
  useEffect(() => {
    const poll = async () => {
      if (document.hidden) return;
      try {
        const [siteRes, leadRes] = await Promise.all([
          fetch("/api/site", { cache: "no-store" }).then((r) => r.json()),
          fetch("/api/leads", { cache: "no-store" }).then((r) => r.json()),
        ]);

        const site = siteRes.site;
        if (site && site.source === "mcp" && site.version > knownVersion.current) {
          knownVersion.current = site.version;
          remoteApplied.current = true;
          loadPage(site.blockDoc || site.config, site.industry);
          showToast("AI Agent vừa cập nhật trang qua MCP");
        }

        if (leadRes.success && Array.isArray(leadRes.leads)) {
          const known = new Set(leadsRef.current.map((l) => l.id));
          const fresh: LeadSubmission[] = leadRes.leads.filter((l: LeadSubmission) => !known.has(l.id) && !ownLeadIds.current.has(l.id));
          const signature = leadRes.leads.map((l: LeadSubmission) => `${l.id}:${l.locked ? "1" : "0"}:${l.phone}`).join("|");
          const oldSignature = leadsRef.current.map((l) => `${l.id}:${l.locked ? "1" : "0"}:${l.phone}`).join("|");
          if (signature !== oldSignature || fresh.length) setLeads(leadRes.leads);
          if (leadRes.leadQuota) setLeadQuota({ used: leadRes.leadQuota.used, limit: leadRes.leadQuota.limit, lockedCount: leadRes.leadQuota.lockedCount, planName: leadRes.leadQuota.planName });
          if (fresh.length) {
            setLeadAlert({ lead: fresh[0], telegram: false });
            confetti({ particleCount: 70, spread: 70, origin: { y: 0.3, x: 0.8 } });
            clearTimeout(alertTimer.current);
            alertTimer.current = setTimeout(() => setLeadAlert(null), 6000);
          }
        }
      } catch {
        /* mất kết nối tạm thời, lần sau thử lại */
      }
    };
    const id = setInterval(poll, 3500);
    return () => clearInterval(id);
  }, [loadPage, showToast]);

  // ---------- Nhận sự kiện từ iframe (lead, sửa trực tiếp) ----------
  useEffect(() => {
    const onMessage = async (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow || !event.data) return;

      if (event.data.type === "PROMPTTOSITE_LEAD_SUBMITTED") {
        const { config: c } = latest.current;
        const p = event.data.payload || {};
        try {
          const res = await fetch("/api/leads", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              fullName: p.fullName,
              phone: p.phone,
              note: p.note,
              brandName: p.brandName || c.brandName,
              consentAt: p.consentAt,
              projectId,
            }),
          });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.error || "Không lưu được khách hàng");
          ownLeadIds.current.add(data.lead.id);
          const fresh = await fetch("/api/leads", { cache: "no-store" }).then((r) => r.json());
          if (fresh.success && Array.isArray(fresh.leads)) setLeads(fresh.leads);
          if (fresh.leadQuota) setLeadQuota({ used: fresh.leadQuota.used, limit: fresh.leadQuota.limit, lockedCount: fresh.leadQuota.lockedCount, planName: fresh.leadQuota.planName });
          setLeadAlert({ lead: data.lead, telegram: data.telegramNotification?.success === true });
          confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
          clearTimeout(alertTimer.current);
          alertTimer.current = setTimeout(() => setLeadAlert(null), 6000);
        } catch (err: any) {
          showToast(err?.message || "Không lưu được khách hàng", "error");
        }
      }

      if (event.data.type === "PROMPTTOSITE_TEXT_UPDATED") {
        const { blockId, field, key, value } = event.data.payload || {};
        if (typeof value !== "string" || !value.trim()) return;
        if (typeof blockId === "string" && blockId && typeof field === "string" && field) {
          updateDocWithHistory((prev) => applyBlockFieldEdit(prev, blockId, field, value), false);
          showToast("Đã lưu chỉnh sửa");
        } else if (typeof key === "string" && key) {
          updateDocWithHistory((prev) => applyLegacyKeyEdit(prev, key, value), false);
          showToast("Đã lưu chỉnh sửa");
        }
      }

      if (event.data.type === "PROMPTTOSITE_IMAGE_EDIT") {
        const p = event.data.payload || {};
        setImageTarget({
          blockId: typeof p.blockId === "string" && p.blockId ? p.blockId : "blk_hero",
          field: typeof p.field === "string" && p.field ? p.field : "heroImage",
        });
        setImageModalOpen(true);
      }

      if (event.data.type === "PROMPTTOSITE_BLOCK_SELECT") {
        const bid = event.data.payload?.blockId;
        if (typeof bid === "string" && bid) {
          setSelectedBlockId(bid);
        }
      }

      if (event.data.type === "PROMPTTOSITE_IFRAME_READY") {
        iframeLoadedResolveRef.current?.();
        iframeLoadedResolveRef.current = null;
      }

      if (event.data.type === "PROMPTTOSITE_OPEN_BLOCK_AI") {
        const bid = event.data.payload?.blockId;
        if (typeof bid === "string" && bid) {
          setSelectedBlockId(bid);
          setAiBarBlockId(bid);
          setAiBarPrompt("");
        }
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [showToast, updateDocWithHistory]);

  // ---------- Hành động ----------
  const postToPreview = (message: Record<string, unknown>) => iframeRef.current?.contentWindow?.postMessage(message, "*");

  const toggleEditMode = () => {
    const next = !isEditMode;
    setIsEditMode(next);
    postToPreview({ type: "PROMPTTOSITE_TOGGLE_EDIT_MODE", active: next });
  };

  const applyTheme = (theme: ColorTheme) => {
    updateDocWithHistory(
      (prev) => ({
        ...prev,
        theme: { ...prev.theme, primaryColorHex: theme.primary, accentColorHex: theme.accent },
      }),
      false
    );
    postToPreview({ type: "PROMPTTOSITE_SET_PALETTE", primary: theme.primary, accent: theme.accent });
    showToast(`Đã đổi sang màu ${theme.name.split(" (")[0]}`);
  };

  const handleAiPatchBlock = async (blockId: string, prompt: string, quickAction?: string) => {
    if (patchingBlockId || generating) return;
    setPatchingBlockId(blockId);
    postToPreview({
      type: "PROMPTTOSITE_SET_BLOCK_BUSY",
      blockId,
      busy: true,
      label: "AI đang chỉnh sửa khối này...",
      scrollIntoView: true,
    });
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "patch_block",
          prompt,
          ...(quickAction ? { quickAction } : {}),
          blockDoc: latest.current.blockDoc,
          targetBlockId: blockId,
          industry,
          provider: settings.aiProvider,
          apiKey: settings.apiKey,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.blockDoc) throw new Error(data.error || "Không sửa được khối");
      setUndoStack((u) => [...u.slice(-49), latest.current.blockDoc]);
      setRedoStack([]);
      if (typeof data.blockHtml === "string" && data.blockHtml.trim()) {
        // Cập nhật state & thay đúng DOM khối đó trong iframe (0 reload, giữ nguyên vị trí cuộn)
        setBlockDoc(data.blockDoc);
        if (data.industry) setIndustry(data.industry);
        postToPreview({
          type: "PROMPTTOSITE_PATCH_BLOCK_DOM",
          blockId,
          html: data.blockHtml,
          scrollIntoView: false,
        });
      } else {
        loadPage(data.blockDoc, data.industry || industry, data.html);
      }
      if (data.fallbackReason) {
        showToast(data.fallbackReason, data.upgradeRequired ? "error" : "ok");
      } else {
        showToast(`Đã cập nhật khối tức thì (${data.aiMode === "byok" ? "BYOK AI" : data.aiMode === "system" ? "AI hệ thống" : "Smart Engine"})`);
      }
    } catch (err: any) {
      postToPreview({ type: "PROMPTTOSITE_SET_BLOCK_BUSY", blockId, busy: false });
      showToast(err?.message || "Chưa sửa được khối", "error");
    } finally {
      setPatchingBlockId(null);
    }
  };

  const handleStopGenerate = () => {
    generateAbortRef.current?.abort();
    generateAbortRef.current = null;
    postToPreview({ type: "PROMPTTOSITE_CLEAR_SKELETONS" });
    setGenerating(false);
    showToast("Đã dừng tạo trang — giữ nguyên các khối đã hoàn thiện");
  };

  const handleGenerate = async (prompt: string, imageData?: { mimeType: string; base64: string }) => {
    setTab("chat");
    setAiBarBlockId(null);
    setMessages((prev) => [...prev, { role: "user", text: imageData ? `${prompt}\n[Đã đính kèm ảnh sản phẩm]` : prompt, time: clock() }]);
    setGenerating(true);
    setStep(0);

    generateAbortRef.current?.abort();
    const ac = new AbortController();
    generateAbortRef.current = ac;

    const prevDocSnapshot = latest.current.blockDoc;
    let workingDoc: BlockDocumentV2 | null = null;
    let detectedIndustry: IndustryType = industry;
    let providerUsed = "smart-template-engine";
    let fallbackNote = "";
    let stageToken = "";

    const waitIframeReady = () =>
      new Promise<void>((resolve) => {
        let settled = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const finish = () => {
          if (settled) return;
          settled = true;
          if (timer) clearTimeout(timer);
          ac.signal.removeEventListener("abort", finish);
          if (iframeLoadedResolveRef.current === finish) {
            iframeLoadedResolveRef.current = null;
          }
          resolve();
        };
        iframeLoadedResolveRef.current = finish;
        ac.signal.addEventListener("abort", finish, { once: true });
        timer = setTimeout(finish, 2500);
      });

    try {
      // ===== GIAI ĐOẠN 1: Blueprint (Theme + Navbar + Hero) =====
      const t1 = Date.now();
      const res1 = await fetch("/api/generate-stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ac.signal,
        body: JSON.stringify({
          stage: "blueprint",
          prompt,
          provider: settings.aiProvider,
          apiKey: settings.apiKey,
          ...(imageData ? { imageData } : {}),
        }),
      });
      const d1 = await res1.json();
      if (!res1.ok || !d1.success || !d1.blockDoc) throw new Error(d1.error || "Không tạo được khung trang");

      workingDoc = d1.blockDoc as BlockDocumentV2;
      detectedIndustry = (d1.industry || "general") as IndustryType;
      providerUsed = d1.provider || providerUsed;
      if (typeof d1.stageToken === "string") stageToken = d1.stageToken;
      if (d1.fallbackReason) fallbackNote = d1.fallbackReason;

      setUndoStack((u) => [...u.slice(-49), prevDocSnapshot]);
      setRedoStack([]);
      setBlockDoc(workingDoc);
      setIndustry(detectedIndustry);
      setIsEditMode(false);
      if (typeof d1.shellHtml === "string" && d1.shellHtml) {
        const readyP = waitIframeReady();
        setPreviewHtml(d1.shellHtml);
        setStep(1);
        setMobileView("preview");
        await readyP;
      } else {
        setStep(1);
      }
      if (ac.signal.aborted) throw new DOMException("Aborted", "AbortError");

      // Đánh dấu skeleton cho các khối chưa đổ & shimmer cho Giai đoạn 2
      postToPreview({
        type: "PROMPTTOSITE_SET_STAGE_SKELETONS",
        activeBlockIds: ["blk_social", "blk_features"],
        skeletonBlockIds: ["blk_pricing", "blk_testimonials", "blk_faq", "blk_cta", "blk_footer"],
        label: "AI đang thiết kế Giá trị & Dịch vụ...",
      });
      if (Date.now() - t1 < 260) await sleep(260);
      if (ac.signal.aborted) throw new DOMException("Aborted", "AbortError");

      // ===== GIAI ĐOẠN 2: Body (Social Proof + Features) =====
      const t2 = Date.now();
      const res2 = await fetch("/api/generate-stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ac.signal,
        body: JSON.stringify({
          stage: "body",
          prompt,
          industry: detectedIndustry,
          provider: settings.aiProvider,
          apiKey: settings.apiKey,
          ...(stageToken ? { stageToken } : {}),
          blockDoc: workingDoc,
        }),
      });
      const d2 = await res2.json();
      if (!res2.ok || !d2.success || !d2.blockDoc) throw new Error(d2.error || "Không tạo được khối dịch vụ");

      workingDoc = d2.blockDoc as BlockDocumentV2;
      if (d2.provider && d2.provider !== "smart-template-engine") providerUsed = d2.provider;
      setBlockDoc(workingDoc);

      const b2Html = (d2.blocksHtml || {}) as Record<string, string>;
      for (const bid of (d2.updatedBlockIds || ["blk_social", "blk_features"]) as string[]) {
        if (b2Html[bid]) {
          postToPreview({
            type: "PROMPTTOSITE_PATCH_BLOCK_DOM",
            blockId: bid,
            html: b2Html[bid],
            scrollIntoView: bid === "blk_features",
          });
        }
      }
      setStep(2);
      postToPreview({
        type: "PROMPTTOSITE_SET_STAGE_SKELETONS",
        activeBlockIds: ["blk_pricing", "blk_testimonials", "blk_cta"],
        skeletonBlockIds: ["blk_faq", "blk_footer"],
        label: "AI đang hoàn thiện Bảng giá, Đánh giá & CTA...",
      });
      if (Date.now() - t2 < 280) await sleep(280);
      if (ac.signal.aborted) throw new DOMException("Aborted", "AbortError");

      // ===== GIAI ĐOẠN 3: Conversion (Pricing + Testimonials + FAQ + CTA + Footer) =====
      const res3 = await fetch("/api/generate-stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ac.signal,
        body: JSON.stringify({
          stage: "conversion",
          prompt,
          industry: detectedIndustry,
          provider: settings.aiProvider,
          apiKey: settings.apiKey,
          ...(stageToken ? { stageToken } : {}),
          blockDoc: workingDoc,
        }),
      });
      const d3 = await res3.json();
      if (!res3.ok || !d3.success || !d3.blockDoc) throw new Error(d3.error || "Không hoàn thiện được khối chuyển đổi");

      workingDoc = d3.blockDoc as BlockDocumentV2;
      if (d3.provider && d3.provider !== "smart-template-engine") providerUsed = d3.provider;
      setBlockDoc(workingDoc);

      const b3Html = (d3.blocksHtml || {}) as Record<string, string>;
      for (const bid of (d3.updatedBlockIds || ["blk_pricing", "blk_testimonials", "blk_faq", "blk_cta", "blk_footer"]) as string[]) {
        if (b3Html[bid]) {
          postToPreview({
            type: "PROMPTTOSITE_PATCH_BLOCK_DOM",
            blockId: bid,
            html: b3Html[bid],
            scrollIntoView: bid === "blk_pricing",
          });
        }
      }
      postToPreview({ type: "PROMPTTOSITE_CLEAR_SKELETONS" });
      setStep(GENERATION_STEPS.length);

      const engine = providerUsed === "smart-template-engine" ? "Smart Template Engine" : providerUsed;
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text:
            `Đã dựng trực tiếp 9 khối cho “${workingDoc!.theme.brandName}” qua 3 giai đoạn bằng ${engine}.\n` +
            `• Bấm trực tiếp vào bất kỳ khối nào trên trang để mở thanh AI sửa tức thì tại chỗ (không tải lại trang).\n` +
            `• Hoặc dùng tab “Bố cục” để đổi biến thể, kéo thả thứ tự và tinh chỉnh từng mục.` +
            (fallbackNote ? `\n\nLưu ý: ${fallbackNote}` : ""),
          time: clock(),
        },
      ]);
      confetti({ particleCount: 50, spread: 60, origin: { x: 0.7, y: 0.5 } });
    } catch (err: any) {
      postToPreview({ type: "PROMPTTOSITE_CLEAR_SKELETONS" });
      if (err?.name === "AbortError" || ac.signal.aborted) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: workingDoc
              ? `Đã dừng tạo trang giữa chừng. Các khối đã hoàn thiện cho “${workingDoc.theme.brandName}” vẫn được giữ nguyên trên khung xem trước.`
              : "Đã dừng yêu cầu tạo trang.",
            time: clock(),
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: `Chưa tạo được trang: ${err?.message || "lỗi không xác định"}. Bạn thử lại nhé.`, time: clock() },
        ]);
      }
    } finally {
      if (generateAbortRef.current === ac) {
        generateAbortRef.current = null;
        setGenerating(false);
      }
    }
  };

  const handleExportZip = async () => {
    const res = await fetch("/api/render", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        blockDoc,
        options: { leadEndpoint: `${window.location.origin}/api/leads`, disablePixels: true },
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok || typeof d.html !== "string") {
      showToast(d.error || "Không thể xuất ZIP khi Core Engine chưa kết nối.", "error");
      return;
    }
    const zip = new JSZip();
    zip.file("index.html", d.html);
    zip.file(
      "README.md",
      `# Mã nguồn Landing Page: ${blockDoc.theme.brandName}\n\nTạo bằng PromptToSite.\n\n- Mở index.html trực tiếp, hoặc tải lên bất kỳ hosting nào (Vercel, Netlify, cPanel).\n- Form đăng ký gửi dữ liệu về ${window.location.origin}/api/leads. Nếu bạn tự triển khai, hãy đổi địa chỉ này trong thẻ <script> cuối file.\n`
    );
    saveAs(await zip.generateAsync({ type: "blob" }), `LandingPage_${slugify(blockDoc.theme.brandName)}.zip`);
    showToast("Đã tải mã nguồn (.zip)");
  };

  const handlePublish = async (createNewUrl = false) => {
    setPublish({ status: "loading" });
    try {
      const res = await fetch("/api/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config,
          blockDoc,
          projectId,
          createNewUrl,
          customSlug: blockDoc.marketing?.customSlug,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Máy chủ từ chối yêu cầu");
      if (data.slug) {
        setSiteMeta((prev) => ({
          ...prev,
          publishedSlug: data.slug,
          ...(data.customDomain ? { customDomain: data.customDomain, domainStatus: "active" } : {}),
        }));
      }
      setPublish({
        status: "done",
        url: data.url,
        fallbackUrl: data.fallbackUrl,
        customDomain: data.customDomain,
        updatedExisting: Boolean(data.updatedExisting),
      });
      confetti({ particleCount: 100, spread: 90, origin: { y: 0.4 } });
    } catch (err: any) {
      setPublish({ status: "error", message: err?.message || "Vui lòng thử lại." });
    }
  };

  const switchProject = async (nextId: string) => {
    if (nextId === "__manage__") {
      window.location.href = "/projects";
      return;
    }
    setProjectId(nextId);
    const r = await fetch(`/api/site?projectId=${encodeURIComponent(nextId)}`);
    const d = await r.json();
    if (d.site) {
      knownVersion.current = d.site.version;
      setSiteMeta({
        publishedSlug: d.site.publishedSlug,
        customDomain: d.site.customDomain,
        domainStatus: d.site.domainStatus,
      });
      remoteApplied.current = true;
      loadPage(d.site.blockDoc || d.site.config, d.site.industry);
      showToast(`Đã chuyển sang dự án: ${d.site.name || d.site.config.brandName}`);
    }
  };

  const brandSlug = useMemo(() => slugify(config.brandName), [config.brandName]);
  const previewAddress = useMemo(() => {
    if (siteMeta.customDomain && (siteMeta.domainStatus === "verified" || siteMeta.domainStatus === "active")) {
      return siteMeta.customDomain;
    }
    if (siteMeta.publishedSlug) {
      return `prompt-to-site-ruby.vercel.app/s/${siteMeta.publishedSlug}`;
    }
    return `Chưa xuất bản · ${brandSlug}`;
  }, [siteMeta, brandSlug]);

  const tabs: { id: Tab; label: string; shortLabel: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "chat", label: "Trợ lý AI", shortLabel: "Trợ lý", icon: <MessageSquare className="w-4 h-4" /> },
    { id: "blocks", label: "Bố cục", shortLabel: "Bố cục", icon: <Layers className="w-4 h-4" /> },
    { id: "crm", label: "Khách hàng", shortLabel: "Khách", icon: <Users className="w-4 h-4" />, badge: leads.length },
    { id: "analytics", label: "Thống kê", shortLabel: "Thống kê", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "settings", label: "Cài đặt", shortLabel: "Cài đặt", icon: <Settings className="w-4 h-4" /> },
  ];

  const devices: { id: Device; label: string; icon: React.ReactNode }[] = [
    { id: "desktop", label: "Máy tính", icon: <Monitor className="w-4 h-4" /> },
    { id: "tablet", label: "Máy tính bảng", icon: <Tablet className="w-4 h-4" /> },
    { id: "mobile", label: "Điện thoại", icon: <Smartphone className="w-4 h-4" /> },
  ];

  return (
    <div className="flex flex-col h-[100dvh] overflow-hidden text-slate-800">
      {/* ============================ THANH TRÊN ============================ */}
      <header className="h-14 glass border-b border-slate-200/70 px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 flex-shrink-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
          <Link href="/showcase" className="flex items-center gap-2.5 group select-none min-w-0" title="Xem giới thiệu đề án PromptToSite">
            <PromptToSiteLogo className="w-8 h-8 flex-shrink-0 group-hover:scale-105 transition-transform" />
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-900 tracking-tight text-sm sm:text-base whitespace-nowrap">
                  Prompt<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-cyan-600">ToSite</span>
                </span>
                <span className="hidden lg:inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-700 bg-slate-100/90 border border-slate-200/90 px-2 py-0.5 rounded-full shadow-xs whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>AI Studio</span>
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-medium hidden xl:block truncate">
                Từ prompt đến landing page bán hàng trong 30 giây
              </p>
            </div>
          </Link>
        </div>

        <div className="hidden lg:flex items-center gap-0.5 bg-slate-100 p-1 rounded-xl ring-1 ring-slate-200/70 flex-shrink-0" role="tablist" aria-label="Kích thước xem trước">
          {devices.map((d) => (
            <button
              key={d.id}
              role="tab"
              aria-selected={device === d.id}
              onClick={() => setDevice(d.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                device === d.id ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {d.icon}
              <span className="hidden xl:inline">{d.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <div className="hidden md:flex items-center gap-1.5">
            <select
              value={projectId}
              onChange={(e) => void switchProject(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-xs font-bold text-slate-700 border border-slate-200/80 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer max-w-[140px] lg:max-w-[170px] xl:max-w-[190px] truncate"
              title="Chuyển nhanh dự án"
              aria-label="Chọn dự án"
            >
              {projects.length === 0 ? (
                <option value={projectId}>{config.brandName}</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
              <option value="__manage__">+ Quản lý / Tạo dự án mới...</option>
            </select>
            <Link href="/projects" className="btn-ghost min-h-[38px] px-2.5 py-2 text-xs flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500" title="Danh sách dự án" aria-label="Danh sách dự án">
              <FolderKanban className="w-3.5 h-3.5 text-blue-600" />
            </Link>
          </div>
          <button onClick={handleExportZip} className="btn-ghost min-h-[38px] px-2.5 sm:px-3 py-2 text-xs whitespace-nowrap flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500" title="Tải mã nguồn sạch (.zip)">
            <Download className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
            <span className="hidden sm:inline">Tải ZIP</span>
          </button>
          <button onClick={() => handlePublish(false)} disabled={!siteReady} className="btn-primary min-h-[38px] px-3 sm:px-3.5 py-2 text-xs whitespace-nowrap flex-shrink-0 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            <Globe className="w-3.5 h-3.5 flex-shrink-0" />
            Xuất bản
          </button>
          {currentUser?.isAdmin && (
            <Link
              href="/admin"
              aria-label="Trang quản trị Admin"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 text-xs font-bold text-indigo-700 whitespace-nowrap flex-shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              title="Mở trang quản trị Admin"
            >
              <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="hidden xl:inline">Admin</span>
            </Link>
          )}
          <div className="relative pl-1.5 border-l border-slate-200">
            <button
              type="button"
              onClick={() => setAccountMenuOpen((o) => !o)}
              aria-expanded={accountMenuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              title={currentUser?.email || "Tài khoản & Gói dịch vụ"}
            >
              <UserIcon className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
              <span className="hidden lg:inline max-w-[100px] truncate">{currentUser?.fullName || "Tài khoản"}</span>
            </button>
            {accountMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setAccountMenuOpen(false)} />
                <div
                  role="menu"
                  onKeyDown={(e) => e.key === "Escape" && setAccountMenuOpen(false)}
                  className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-slate-200 shadow-xl p-2 z-50 space-y-1 text-xs"
                >
                  {currentUser && (
                    <div className="px-3 py-2 border-b border-slate-100 space-y-0.5">
                      <p className="font-bold text-slate-900 truncate">{currentUser.fullName}</p>
                      <p className="text-[11px] text-slate-400 truncate">{currentUser.email}</p>
                    </div>
                  )}
                  {projects.length > 0 && (
                    <div className="md:hidden px-2 py-1.5 border-b border-slate-100">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1 px-1">Dự án hiện tại</label>
                      <select
                        value={projectId}
                        onChange={(e) => {
                          setAccountMenuOpen(false);
                          void switchProject(e.target.value);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-slate-800 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        aria-label="Chuyển dự án trên di động"
                      >
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <Link
                    href="/pricing"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 font-semibold transition"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Award className="w-3.5 h-3.5 text-amber-500" />
                      Gói dịch vụ
                    </span>
                    <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                      {planInfo?.name || "Free Trial"}
                    </span>
                  </Link>
                  <Link
                    href="/projects"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <FolderKanban className="w-3.5 h-3.5 text-blue-600" />
                    Quản lý dự án
                  </Link>
                  {currentUser?.isAdmin && (
                    <Link
                      href="/admin"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-indigo-50 text-indigo-700 font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                      Trang quản trị (Admin)
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch("/api/auth", { method: "DELETE" });
                      window.location.href = "/login";
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-rose-50 text-rose-600 font-semibold transition text-left"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Đăng xuất
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ============================ THÂN TRANG ============================ */}
      <div className="flex-1 flex min-h-0">
        {/* ---------- Cột trái: trợ lý, khách hàng, cài đặt (mở rộng toàn trang khi ở Cài đặt) ---------- */}
        <aside
          className={`${
            tab === "settings"
              ? "flex w-full"
              : `${mobileView === "panel" ? "flex" : "hidden"} lg:flex w-full lg:w-[400px] xl:w-[430px] border-r border-slate-200/80`
          } flex-shrink-0 flex-col bg-white min-h-0`}
        >
          <nav
            className={
              tab === "settings"
                ? "flex items-center gap-1.5 px-4 py-2 border-b border-slate-100 bg-white overflow-x-auto"
                : "grid grid-cols-5 gap-1 p-1.5 border-b border-slate-100"
            }
            role="tablist"
            aria-label="Bảng điều khiển Studio"
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`relative rounded-xl font-bold flex items-center justify-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  tab === "settings"
                    ? "px-3 py-2 text-xs gap-1.5 whitespace-nowrap"
                    : "flex-col gap-1 py-2 px-1 text-[11px] leading-tight"
                } ${
                  tab === t.id ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {t.icon}
                <span className="truncate max-w-full">{tab === "settings" ? t.label : t.shortLabel}</span>
                {t.badge ? (
                  <span
                    className={`min-w-[16px] h-[16px] px-1 rounded-full bg-emerald-500 text-white text-[9px] font-bold flex items-center justify-center ${
                      tab === "settings" ? "" : "absolute top-1 right-1"
                    }`}
                  >
                    {t.badge}
                  </span>
                ) : null}
              </button>
            ))}
          </nav>

          {tab === "chat" && (
            <ChatPanel
              messages={messages}
              generating={generating}
              step={step}
              onSend={handleGenerate}
              onStop={handleStopGenerate}
              onOpenTemplates={() => setTemplateModalOpen(true)}
            />
          )}
          {tab === "blocks" && (
            <BlockOutlinePanel
              doc={blockDoc}
              selectedBlockId={selectedBlockId}
              patchingBlockId={patchingBlockId}
              onSelectBlock={(bid) => {
                setSelectedBlockId(bid);
                postToPreview({ type: "PROMPTTOSITE_SELECT_BLOCK", blockId: bid, scrollIntoView: true });
              }}
              onToggleVisible={(bid) => updateDocWithHistory((prev) => toggleBlockVisibility(prev, bid), true)}
              onMoveBlock={(bid, dir) => updateDocWithHistory((prev) => moveBlock(prev, bid, dir), true)}
              onReorderBlocks={(ids) => updateDocWithHistory((prev) => reorderBlocks(prev, ids), true)}
              onChangeVariant={(bid, variant) => updateDocWithHistory((prev) => setBlockVariant(prev, bid, variant), true)}
              onAddListItem={(bid) => updateDocWithHistory((prev) => addBlockListItem(prev, bid), true)}
              onRemoveListItem={(bid, idx) => updateDocWithHistory((prev) => removeBlockListItem(prev, bid, idx), true)}
              onUpdateField={(bid, field, val) => {
                updateDocWithHistory((prev) => applyBlockFieldEdit(prev, bid, field, val), true);
                showToast("Đã cập nhật nội dung khối");
              }}
              onAiPatchBlock={handleAiPatchBlock}
            />
          )}
          {tab === "crm" && (
            <LeadsPanel
              leads={leads}
              leadQuota={leadQuota || undefined}
              currentProjectId={projectId}
              projects={projects.map((p) => ({ id: p.id, name: p.name }))}
              onLeadsChange={setLeads}
            />
          )}
          {tab === "analytics" && <AnalyticsPanel projectId={projectId} />}
          {tab === "settings" && (
            <SettingsPanel
              settings={settings}
              onChange={setSettings}
              projectId={projectId}
              marketing={blockDoc.marketing}
              brandName={blockDoc.theme.brandName}
              publishedSlug={siteMeta.publishedSlug}
              onBackToEditor={() => {
                setTab("chat");
                setMobileView("preview");
              }}
              onDomainChange={(customDomain, domainStatus) => {
                setSiteMeta((prev) => ({ ...prev, customDomain, domainStatus }));
              }}
              onSaveMarketing={(nextMarketing) => {
                const nextDoc = { ...blockDoc };
                if (nextMarketing) nextDoc.marketing = nextMarketing;
                else delete nextDoc.marketing;
                loadPage(nextDoc, industry);
                showToast("Đã cập nhật cấu hình Marketing");
              }}
            />
          )}
        </aside>

        {/* ---------- Cột phải: xem trước ---------- */}
        <main className={`${tab === "settings" ? "hidden" : `${mobileView === "preview" ? "flex" : "hidden"} lg:flex`} flex-1 min-w-0 canvas-dots p-3 md:p-6 relative`}>
          <div
            className="mx-auto w-full h-full flex flex-col rounded-2xl bg-white shadow-float ring-1 ring-slate-300/60 overflow-hidden transition-[max-width] duration-300 ease-out"
            style={{ maxWidth: DEVICE_WIDTH[device] }}
          >
            {/* Thanh địa chỉ */}
            <div className="flex items-center gap-3 px-4 py-2.5 bg-slate-50 border-b border-slate-200/80 flex-shrink-0">
              <div className="hidden sm:flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              </div>
              <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5 bg-white ring-1 ring-slate-200 rounded-lg px-3 py-1.5 text-[11px] text-slate-600 font-mono">
                <Lock className="w-3 h-3 text-emerald-600 flex-shrink-0" />
                <span className="truncate">{previewAddress}</span>
              </div>
              <span className="hidden sm:flex items-center gap-1 text-[10px] font-bold text-slate-500 uppercase tracking-wide flex-shrink-0">
                <Eye className="w-3 h-3" />
                Xem trước
              </span>
            </div>

            {/* Thanh công cụ: màu sắc + font + mẫu + sửa nhanh */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2 border-b border-slate-100 bg-white flex-shrink-0">
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <span className="hidden sm:block text-[11px] font-semibold text-slate-400">Màu</span>
                <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Màu thương hiệu">
                  {COLOR_THEMES.map((theme) => {
                    const active = selectedThemeId === theme.id;
                    return (
                      <button
                        key={theme.id}
                        role="radio"
                        aria-checked={active}
                        aria-label={theme.name}
                        title={theme.name}
                        onClick={() => applyTheme(theme)}
                        className={`w-6 h-6 rounded-full flex items-center justify-center transition hover:scale-110 ${theme.previewBg} ${
                          active ? "ring-2 ring-offset-2 ring-blue-500" : "ring-1 ring-black/5"
                        }`}
                      >
                        {active && <Check className="w-3 h-3 text-white" strokeWidth={3.5} />}
                      </button>
                    );
                  })}
                </div>
                <select
                  value={resolveFontOption(blockDoc.theme.fontFamily).id}
                  onChange={(e) => {
                    const opt = resolveFontOption(e.target.value);
                    updateDocWithHistory((prev) => applyThemeFont(prev, opt.id), false);
                    postToPreview({ type: "PROMPTTOSITE_SET_FONT", googleHref: opt.googleHref, fontCss: opt.cssFamily });
                    showToast(`Đã đổi font ${opt.label.split(" (")[0]}`);
                  }}
                  aria-label="Font chữ tiếng Việt"
                  title="Font chữ trang"
                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-[11px] font-semibold text-slate-700 border border-slate-200/80 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer max-w-[140px] truncate"
                >
                  {FONT_CATALOG.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label.split(" (")[0]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setTemplateModalOpen(true)}
                  className="btn-ghost px-2 py-1 text-xs text-blue-700 bg-blue-50/70 hover:bg-blue-100/80"
                  title="Chọn từ thư viện 10 mẫu ngành"
                >
                  <LayoutTemplate className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Mẫu</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCroAuditOpen(true)}
                  className={`btn-ghost px-2 py-1 text-xs font-bold ${
                    croResult.score >= 80
                      ? "text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                      : "text-amber-700 bg-amber-50 hover:bg-amber-100"
                  }`}
                  title="Chấm điểm chuyển đổi CRO (0–100)"
                >
                  <Gauge className="w-3.5 h-3.5" />
                  <span>CRO {croResult.score}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  onClick={handleUndo}
                  disabled={undoStack.length === 0}
                  className="btn-ghost px-2.5 py-1.5 text-xs disabled:opacity-40"
                  title="Hoàn tác (Ctrl+Z)"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleRedo}
                  disabled={redoStack.length === 0}
                  className="btn-ghost px-2.5 py-1.5 text-xs disabled:opacity-40"
                  title="Làm lại (Ctrl+Shift+Z)"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setHistoryOpen(true)}
                  className="btn-ghost px-2.5 py-1.5 text-xs"
                  title="Xem lịch sử phiên bản"
                >
                  <History className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Lịch sử</span>
                </button>
                <button
                  onClick={toggleEditMode}
                  aria-pressed={isEditMode}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                    isEditMode ? "bg-amber-500 text-white shadow-md ring-4 ring-amber-200/70" : "btn-ghost !rounded-xl"
                  }`}
                  title="Bật để gõ sửa chữ trực tiếp trên trang"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {isEditMode ? "Đang sửa trực tiếp" : "Sửa nhanh"}
                </button>
              </div>
            </div>

            {/* Khung trang */}
            <div className="flex-1 relative min-h-0 bg-white">
              {aiBarBlockId && (() => {
                const activeBlk = blockDoc.blocks.find((b) => b.id === aiBarBlockId);
                const blkLabel = activeBlk ? (BLOCK_CATALOG[activeBlk.type]?.label || activeBlk.type) : aiBarBlockId;
                const isBusy = patchingBlockId === aiBarBlockId;
                const closeBar = () => {
                  setAiBarBlockId(null);
                  postToPreview({ type: "PROMPTTOSITE_SELECT_BLOCK", blockId: null });
                };
                return (
                  <div className="absolute top-3 inset-x-3 mx-auto z-30 max-w-xl bg-white/95 backdrop-blur-md border border-blue-200 rounded-2xl shadow-xl p-3 space-y-2 animate-pop">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                        Sửa khối “{blkLabel}” bằng AI
                        {isBusy && <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">Đang cập nhật trực tiếp...</span>}
                      </span>
                      <button
                        type="button"
                        onClick={closeBar}
                        aria-label="Đóng thanh sửa AI"
                        className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: "Rút gọn", action: "shorter", prompt: "Rút gọn khối này ngắn hơn 30%" },
                        { label: "Mạnh mẽ hơn", action: "persuasive", prompt: "Viết thuyết phục CRO mạnh mẽ hơn" },
                        { label: "Thêm số liệu", action: "metrics", prompt: "Thêm số liệu định lượng tăng uy tín" },
                        { label: "Tăng khan hiếm", action: "urgent", prompt: "Nhấn mạnh ưu đãi giới hạn hôm nay" },
                      ].map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          disabled={isBusy || generating}
                          onClick={async () => {
                            await handleAiPatchBlock(aiBarBlockId, chip.prompt, chip.action);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                    <form
                      className="flex gap-1.5"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const trimmed = aiBarPrompt.trim();
                        if (!trimmed || isBusy || generating) return;
                        await handleAiPatchBlock(aiBarBlockId, trimmed);
                        setAiBarPrompt("");
                      }}
                    >
                      <input
                        autoFocus
                        value={aiBarPrompt}
                        onChange={(e) => setAiBarPrompt(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") closeBar();
                        }}
                        placeholder={`Nhập yêu cầu sửa khối ${blkLabel.toLowerCase()}...`}
                        className="field py-1.5 text-xs flex-1 bg-white"
                      />
                      <button
                        type="submit"
                        disabled={isBusy || generating || !aiBarPrompt.trim()}
                        className="btn-primary px-3 py-1.5 text-xs font-bold disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        {isBusy ? "Đang sửa..." : "Áp dụng"}
                      </button>
                    </form>
                  </div>
                );
              })()}
              <iframe
                ref={iframeRef}
                srcDoc={previewHtml}
                onLoad={() => {
                  iframeLoadedResolveRef.current?.();
                  iframeLoadedResolveRef.current = null;
                }}
                title="Xem trước landing page"
                className="w-full h-full border-0"
                sandbox="allow-scripts allow-forms allow-same-origin"
              />

              {generating && step > 0 && (
                <div className="lg:hidden absolute bottom-4 right-4 z-30 flex items-center gap-2 bg-slate-900/95 text-white px-3 py-2 rounded-full shadow-xl border border-white/15 animate-pop">
                  <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                  <span className="text-[11px] font-semibold">Đang dựng bước {Math.min(step + 1, 3)}/3</span>
                  <button
                    type="button"
                    onClick={handleStopGenerate}
                    className="px-2 py-0.5 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    Dừng
                  </button>
                </div>
              )}

              {generating && step === 0 && (
                <div className="absolute inset-0 bg-white/85 backdrop-blur-sm p-4 sm:p-8 space-y-6 animate-pop">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 text-white text-xs font-bold shadow-md">
                      <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                      AI đang khởi tạo khung thương hiệu & Hero...
                    </div>
                    <button
                      type="button"
                      onClick={handleStopGenerate}
                      className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      Dừng tạo
                    </button>
                  </div>
                  <div className="space-y-3 pt-4">
                    <div className="h-10 w-3/4 rounded-lg skeleton animate-shimmer" />
                    <div className="h-10 w-1/2 rounded-lg skeleton animate-shimmer" />
                    <div className="h-4 w-2/3 rounded skeleton animate-shimmer mt-4" />
                    <div className="h-4 w-1/2 rounded skeleton animate-shimmer" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-28 rounded-2xl skeleton animate-shimmer" />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Thông báo nhỏ */}
          {toast && (
            <div
              role="status"
              className="absolute bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 rounded-full bg-slate-900 text-white pl-3 pr-4 py-2 text-xs font-semibold shadow-float animate-fade-up"
            >
              {toast.tone === "ok" ? <CircleCheck className="w-4 h-4 text-emerald-400" /> : <TriangleAlert className="w-4 h-4 text-rose-400" />}
              {toast.text}
            </div>
          )}

          {/* Khách mới */}
          {leadAlert && (
            <div className="absolute top-6 right-6 z-40 w-72 rounded-2xl bg-slate-900 text-white p-4 shadow-float ring-1 ring-emerald-400/30 flex gap-3 animate-slide-in">
              <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center flex-shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div className="min-w-0 text-xs space-y-0.5">
                <p className="font-extrabold text-emerald-400">Có khách hàng mới</p>
                <p className="font-semibold truncate">{leadAlert.lead.fullName}</p>
                <p className="font-mono text-cyan-300">{leadAlert.lead.phone}</p>
                <p className="text-[10px] text-slate-400 pt-1">
                  Đã lưu vào CRM{leadAlert.telegram ? " và báo về Telegram" : ". Chưa gửi Telegram (kiểm tra mục Cài đặt)"}.
                </p>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Chuyển qua lại giữa trò chuyện và xem trước trên điện thoại */}
      <div className="lg:hidden grid grid-cols-2 gap-1 p-1.5 bg-white border-t border-slate-200 flex-shrink-0">
        {(["panel", "preview"] as const).map((v) => (
          <button
            key={v}
            onClick={() => setMobileView(v)}
            className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              mobileView === v ? "bg-blue-50 text-blue-700" : "text-slate-500"
            }`}
          >
            {v === "panel" ? <MessageSquare className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {v === "panel" ? "Trợ lý & khách hàng" : "Xem trang"}
          </button>
        ))}
      </div>

      {publish && (
        <PublishModal
          state={publish}
          brandName={config.brandName}
          headline={config.headline}
          discountText={config.discountText}
          onClose={() => setPublish(null)}
          onExportZip={handleExportZip}
          onCreateNewUrl={() => handlePublish(true)}
        />
      )}
      <ImageModal
        open={imageModalOpen}
        industry={industry}
        title={imageTarget.field === "heroImage" ? "Đổi ảnh Hero của trang" : "Đổi ảnh hiển thị trong khối"}
        onClose={() => setImageModalOpen(false)}
        onSelect={(url) => {
          updateDocWithHistory((prev) => applyBlockFieldEdit(prev, imageTarget.blockId, imageTarget.field, url), false);
          postToPreview({ type: "PROMPTTOSITE_SET_IMAGE", blockId: imageTarget.blockId, field: imageTarget.field, url });
          showToast(imageTarget.field === "heroImage" ? "Đã cập nhật ảnh Hero" : "Đã cập nhật ảnh khối trang");
        }}
      />
      <TemplateGalleryModal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        onSelect={(preset) => {
          const built = buildDocFromTemplatePreset(preset.id, blockDoc.marketing);
          if (!built) return;
          setUndoStack((u) => [...u, blockDoc]);
          setRedoStack([]);
          loadPage(built.doc, built.preset.industry);
          showToast(`Đã áp dụng mẫu ${built.preset.name}`);
        }}
      />
      <CroAuditModal
        open={croAuditOpen}
        result={croResult}
        onClose={() => setCroAuditOpen(false)}
        onJumpTab={(nextTab) => setTab(nextTab)}
      />
      <HistoryDrawer
        projectId={projectId}
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        onRestore={async (ver: VersionRecord) => {
          const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(ver.id)}/restore`, {
            method: "POST",
          });
          const data = await res.json();
          if (data.success && data.site) {
            setUndoStack((u) => [...u, blockDoc]);
            loadPage(data.site.blockDoc || data.site.config, data.site.industry);
            setHistoryOpen(false);
            showToast(`Đã khôi phục phiên bản #${ver.versionNumber}`);
          }
        }}
      />
    </div>
  );
}
