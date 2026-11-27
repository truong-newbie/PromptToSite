import crypto from "crypto";
import { LeadSubmission } from "../types";
import { getPrisma } from "../db";
import { EVENTS_FILE, FLAGS_FILE, StoredEvent, StoredModerationFlag, loadList, serialize, writeJson } from "./shared";
import { getLeads } from "./leads";

export async function recordAnalyticsEvent(input: {
  siteSlug: string;
  projectId?: string;
  type: "pageview" | "cta_click";
  visitorHash: string;
  label?: string;
}): Promise<void> {
  const prisma = getPrisma();
  if (prisma) {
    await prisma.analyticsEvent
      .create({
        data: {
          siteSlug: input.siteSlug,
          projectId: input.projectId || null,
          type: input.type,
          visitorHash: input.visitorHash,
          label: input.label || null,
        },
      })
      .catch(() => undefined);
    return;
  }
  return serialize(async () => {
    const events = await loadList<StoredEvent>("events", EVENTS_FILE);
    events.push({
      id: `evt_${crypto.randomBytes(5).toString("hex")}`,
      siteSlug: input.siteSlug,
      projectId: input.projectId,
      type: input.type,
      visitorHash: input.visitorHash,
      label: input.label,
      createdAt: new Date().toISOString(),
    });
    if (events.length > 5000) events.splice(0, events.length - 5000);
    await writeJson(EVENTS_FILE, events);
  });
}

function leadTime(l: LeadSubmission): Date | null {
  if (l.consentAt && !Number.isNaN(Date.parse(l.consentAt))) return new Date(l.consentAt);
  const ms = Number(l.id.match(/^lead_(\d{12,})/)?.[1]);
  return Number.isFinite(ms) ? new Date(ms) : null;
}

export async function getAnalyticsSummary(projectId?: string, siteSlug?: string, userId?: string) {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000);

  let events: StoredEvent[] = [];
  const prisma = getPrisma();
  if (prisma) {
    const rows = await prisma.analyticsEvent.findMany({
      where: {
        createdAt: { gte: sevenDaysAgo },
        ...(siteSlug ? { siteSlug } : projectId ? { projectId } : {}),
        ...(userId ? { project: { userId } } : {}),
      },
    });
    events = rows.map((r) => ({
      id: r.id,
      siteSlug: r.siteSlug,
      projectId: r.projectId || undefined,
      type: r.type as StoredEvent["type"],
      visitorHash: r.visitorHash,
      label: r.label || undefined,
      createdAt: r.createdAt.toISOString(),
    }));
  } else {
    const all = await loadList<StoredEvent>("events", EVENTS_FILE);
    events = all.filter((e) => {
      if (new Date(e.createdAt) < sevenDaysAgo) return false;
      if (siteSlug && e.siteSlug !== siteSlug) return false;
      if (projectId && e.projectId && e.projectId !== projectId) return false;
      return true;
    });
  }

  const leads = (await getLeads({ projectId, userId })).filter((l) => {
    if (!l.siteSlug || (siteSlug && l.siteSlug !== siteSlug)) return false;
    const t = leadTime(l);
    return t !== null && t >= sevenDaysAgo;
  });
  const daily: { date: string; views: number; clicks: number; leads: number }[] = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 3600 * 1000);
    const key = d.toISOString().slice(0, 10);
    const label = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
    const dayEvents = events.filter((e) => e.createdAt.slice(0, 10) === key);
    const dayLeads = leads.filter((l) => leadTime(l)?.toISOString().slice(0, 10) === key);
    daily.push({
      date: label,
      views: dayEvents.filter((e) => e.type === "pageview").length,
      clicks: dayEvents.filter((e) => e.type === "cta_click").length,
      leads: dayLeads.length,
    });
  }

  const totalViews = events.filter((e) => e.type === "pageview").length;
  const totalClicks = events.filter((e) => e.type === "cta_click").length;
  const totalLeads = leads.length;
  const conversionRate = totalViews > 0 ? Number(((totalLeads / totalViews) * 100).toFixed(1)) : 0;

  const utmMap = new Map<string, number>();
  for (const l of leads) {
    const src = l.attribution?.utmSource || "Trực tiếp";
    utmMap.set(src, (utmMap.get(src) || 0) + 1);
  }
  const utmBreakdown = Array.from(utmMap.entries())
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count);

  const abEventsA = events.filter((e) => e.type === "pageview" && e.label === "ab:A").length;
  const abEventsB = events.filter((e) => e.type === "pageview" && e.label === "ab:B").length;
  const abLeadsA = leads.filter((l) => l.attribution?.abVariant === "A").length;
  const abLeadsB = leads.filter((l) => l.attribution?.abVariant === "B").length;

  return {
    totalViews,
    totalClicks,
    totalLeads,
    conversionRate,
    daily,
    utmBreakdown,
    abSummary: {
      A: { views: abEventsA, leads: abLeadsA, rate: abEventsA > 0 ? Number(((abLeadsA / abEventsA) * 100).toFixed(1)) : 0 },
      B: { views: abEventsB, leads: abLeadsB, rate: abEventsB > 0 ? Number(((abLeadsB / abEventsB) * 100).toFixed(1)) : 0 },
    },
  };
}

export async function logModerationFlag(input: {
  projectId?: string;
  userId?: string;
  reason: string;
  matched?: string;
  snapshot: Record<string, any>;
}): Promise<void> {
  const prisma = getPrisma();
  if (prisma) {
    await prisma.moderationFlag
      .create({
        data: {
          projectId: input.projectId || null,
          userId: input.userId || null,
          reason: input.reason,
          matched: input.matched || null,
          snapshot: input.snapshot,
        },
      })
      .catch(() => undefined);
    return;
  }
  return serialize(async () => {
    const flags = await loadList<StoredModerationFlag>("flags", FLAGS_FILE);
    flags.unshift({
      id: `flg_${crypto.randomBytes(5).toString("hex")}`,
      projectId: input.projectId,
      userId: input.userId,
      reason: input.reason,
      matched: input.matched,
      snapshot: input.snapshot,
      createdAt: new Date().toISOString(),
    });
    await writeJson(FLAGS_FILE, flags);
  });
}
