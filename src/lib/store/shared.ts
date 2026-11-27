import fs from "fs/promises";
import path from "path";
import { LeadSubmission, IndustryType, PlanTier, ProjectVersionItem, ApiTokenItem } from "../types";
import { TemplateBlockConfig } from "../blocks/template-engine";
import type { BlockDocumentV2 } from "../blocks/v2/types";

export const DATA_DIR = path.join(process.cwd(), "data");
export const LEADS_FILE = path.join(DATA_DIR, "leads.json");
export const SITE_FILE = path.join(DATA_DIR, "site.json");
export const SITES_DIR = path.join(DATA_DIR, "sites");
export const PROJECTS_FILE = path.join(DATA_DIR, "projects.json");
export const VERSIONS_FILE = path.join(DATA_DIR, "versions.json");
export const USERS_FILE = path.join(DATA_DIR, "users.json");
export const MAGIC_LINKS_FILE = path.join(DATA_DIR, "magic_links.json");
export const TOKENS_FILE = path.join(DATA_DIR, "tokens.json");
export const INTEGRATIONS_FILE = path.join(DATA_DIR, "integrations.json");
export const EVENTS_FILE = path.join(DATA_DIR, "events.json");
export const FLAGS_FILE = path.join(DATA_DIR, "moderation_flags.json");
export const SUBSCRIPTIONS_FILE = path.join(DATA_DIR, "subscriptions.json");
export const ORDERS_FILE = path.join(DATA_DIR, "billing_orders.json");

export interface SiteState {
  projectId?: string;
  userId?: string;
  name?: string;
  config: TemplateBlockConfig;
  blockDoc?: BlockDocumentV2;
  industry: IndustryType;
  version: number;
  source: "studio" | "mcp" | "ai";
  customDomain?: string;
  domainVerifyCode?: string;
  domainStatus?: "pending" | "verified" | "active";
  publishedSlug?: string;
  updatedAt: string;
  usagePeriodStart?: string;
}

export interface PublishedSite {
  slug: string;
  projectId?: string;
  userId?: string;
  html: string;
  brandName: string;
  telegram?: { botToken: string; chatId: string };
  createdAt: string;
}

export interface StoredUser {
  id: string;
  email: string;
  fullName: string;
  passwordHash?: string;
  googleId?: string;
  avatarUrl?: string;
  emailVerifiedAt?: string;
  role: "user" | "admin";
  createdAt: string;
}

export interface StoredMagicLinkToken {
  id: string;
  email: string;
  tokenHash: string;
  expiresAt: string;
  usedAt?: string;
  createdAt: string;
}

export interface StoredProject extends SiteState {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
}

export interface StoredVersion extends ProjectVersionItem {
  configSnapshot: TemplateBlockConfig;
  blockDocSnapshot?: BlockDocumentV2;
  htmlSnapshot: string;
}

export interface StoredToken extends ApiTokenItem {
  userId: string;
  tokenHash: string;
}

export type IntegrationType = "telegram" | "email" | "webhook" | "auto_reply" | "ads" | "delivery_log" | "vietqr";

export interface StoredIntegration {
  id: string;
  projectId: string;
  type: IntegrationType;
  config: Record<string, any>;
  isActive: boolean;
  updatedAt: string;
}

export interface StoredEvent {
  id: string;
  siteSlug: string;
  projectId?: string;
  type: "pageview" | "cta_click";
  visitorHash: string;
  label?: string;
  createdAt: string;
}

export interface StoredModerationFlag {
  id: string;
  projectId?: string;
  userId?: string;
  reason: string;
  matched?: string;
  snapshot: Record<string, any>;
  createdAt: string;
}

export interface StoredSubscription {
  id: string;
  userId: string;
  planTier: PlanTier;
  aiCreditsRemaining: number;
  aiUsedThisMonth: number;
  leadsThisMonth: number;
  maxActiveDomains: number;
  currentPeriodEnd?: string;
  status: "active" | "past_due" | "canceled";
  updatedAt: string;
  usagePeriodStart?: string;
}

export interface StoredBillingOrder {
  id: string;
  orderCode: number;
  userId: string;
  planTier: PlanTier;
  amount: number;
  status: "pending" | "paid" | "canceled";
  createdAt: string;
  paidAt?: string;
}

export const PLAN_LIMITS: Record<
  PlanTier,
  { name: string; priceVnd: number; maxProjects: number; maxLeadsPerMonth: number; maxAiPerMonth: number; maxDomains: number; hideBadge: boolean }
> = {
  free: { name: "Free Trial", priceVnd: 0, maxProjects: 1, maxLeadsPerMonth: 50, maxAiPerMonth: 20, maxDomains: 0, hideBadge: false },
  starter: { name: "Starter", priceVnd: 199000, maxProjects: 3, maxLeadsPerMonth: 200, maxAiPerMonth: 100, maxDomains: 1, hideBadge: false },
  pro: { name: "Pro Marketer", priceVnd: 499000, maxProjects: 10, maxLeadsPerMonth: 999999, maxAiPerMonth: 300, maxDomains: 999, hideBadge: true },
  agency: { name: "Agency / Business", priceVnd: 1299000, maxProjects: 9999, maxLeadsPerMonth: 999999, maxAiPerMonth: 999999, maxDomains: 9999, hideBadge: true },
};

const VN_OFFSET_MS = 7 * 3600_000;

export function getVietnamMonthKey(date: Date = new Date()): string {
  const safe = Number.isNaN(date.getTime()) ? new Date(0) : date;
  return new Date(safe.getTime() + VN_OFFSET_MS).toISOString().slice(0, 7);
}

export function getVietnamMonthStartUtc(now: Date = new Date()): Date {
  const vn = new Date(now.getTime() + VN_OFFSET_MS);
  const vnStartUtc = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), 1, 0, 0, 0);
  return new Date(vnStartUtc - VN_OFFSET_MS);
}

export function resolveEffectivePlanTier(
  sub: Pick<StoredSubscription, "planTier" | "status" | "currentPeriodEnd">
): PlanTier {
  if (sub.planTier === "free") return "free";
  if (sub.status !== "active") return "free";
  if (sub.currentPeriodEnd && new Date(sub.currentPeriodEnd).getTime() < Date.now()) {
    return "free";
  }
  return sub.planTier;
}

const g = globalThis as unknown as {
  __p2s?: {
    leads: LeadSubmission[] | null;
    site: SiteState | null;
    published: Map<string, PublishedSite>;
    projects: StoredProject[] | null;
    versions: StoredVersion[] | null;
    users: StoredUser[] | null;
    magicLinks: StoredMagicLinkToken[] | null;
    tokens: StoredToken[] | null;
    integrations: StoredIntegration[] | null;
    events: StoredEvent[] | null;
    flags: StoredModerationFlag[] | null;
    subscriptions: StoredSubscription[] | null;
    orders: StoredBillingOrder[] | null;
    lock: Promise<unknown>;
  };
};

export const mem = (g.__p2s ??= {
  leads: null,
  site: null,
  published: new Map(),
  projects: null,
  versions: null,
  users: null,
  magicLinks: null,
  tokens: null,
  integrations: null,
  events: null,
  flags: null,
  subscriptions: null,
  orders: null,
  lock: Promise.resolve(),
});

export function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const run = mem.lock.then(fn, fn);
  mem.lock = run.catch(() => undefined);
  return run;
}

export async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(file, "utf-8")) as T;
  } catch {
    return null;
  }
}

export async function writeJson(file: string, data: unknown): Promise<void> {
  try {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.warn("Không ghi được file, chỉ giữ trong bộ nhớ:", file, err);
  }
}

export async function loadList<T>(key: keyof Omit<NonNullable<typeof g.__p2s>, "site" | "published" | "lock">, file: string): Promise<T[]> {
  const cur = mem[key] as T[] | null;
  if (cur) return cur;
  const stored = await readJson<T[]>(file);
  const arr = Array.isArray(stored) ? stored : [];
  (mem[key] as unknown) = arr;
  return arr;
}
