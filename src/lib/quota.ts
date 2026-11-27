import { PlanTier } from "./types";
import { PLAN_LIMITS, StoredSubscription, getLeads, getUserSubscription, listProjects } from "./store";
import { LeadSubmission } from "./types";

export type QuotaCheckResult =
  | { allowed: true }
  | { allowed: false; status: 402; error: string; limitType: "projects" | "ai" | "domains" };

export function getEffectivePlanTier(sub: StoredSubscription): PlanTier {
  if (sub.planTier === "free") return "free";
  if (sub.status !== "active") return "free";
  if (sub.currentPeriodEnd && new Date(sub.currentPeriodEnd).getTime() < Date.now()) {
    return "free";
  }
  return sub.planTier;
}

export async function getUsageSummary(userId: string) {
  const [sub, projects] = await Promise.all([getUserSubscription(userId), listProjects(userId)]);
  const effectiveTier = getEffectivePlanTier(sub);
  const planInfo = PLAN_LIMITS[effectiveTier] || PLAN_LIMITS.free;
  const domainsCount = projects.filter((p) => Boolean(p.customDomain)).length;

  return {
    planTier: effectiveTier,
    planInfo,
    subscription: { ...sub, planTier: effectiveTier },
    usage: {
      projectsCount: projects.length,
      maxProjects: planInfo.maxProjects,
      domainsCount,
      maxDomains: planInfo.maxDomains,
      aiCreditsRemaining: effectiveTier === "free" && sub.planTier !== "free"
        ? PLAN_LIMITS.free.maxAiPerMonth
        : Math.min(sub.aiCreditsRemaining, planInfo.maxAiPerMonth),
      aiUsedThisMonth: sub.aiUsedThisMonth,
      maxAiPerMonth: planInfo.maxAiPerMonth,
      leadsThisMonth: sub.leadsThisMonth,
      maxLeadsPerMonth: planInfo.maxLeadsPerMonth,
    },
  };
}

export async function assertCanCreateProject(userId: string): Promise<QuotaCheckResult> {
  const summary = await getUsageSummary(userId);
  if (summary.usage.projectsCount >= summary.planInfo.maxProjects) {
    return {
      allowed: false,
      status: 402,
      limitType: "projects",
      error: `Gói ${summary.planInfo.name} chỉ cho phép tối đa ${summary.planInfo.maxProjects} dự án. Vui lòng nâng cấp để tạo thêm.`,
    };
  }
  return { allowed: true };
}

export async function assertCanUseAi(userId: string, isByok: boolean): Promise<QuotaCheckResult> {
  if (isByok) return { allowed: true };
  const summary = await getUsageSummary(userId);
  if (summary.usage.aiCreditsRemaining <= 0) {
    return {
      allowed: false,
      status: 402,
      limitType: "ai",
      error: `Bạn đã hết lượt AI của gói ${summary.planInfo.name}. Nâng cấp gói hoặc nhập API Key riêng (BYOK) trong Cài đặt.`,
    };
  }
  return { allowed: true };
}

export async function assertCanAttachDomain(userId: string, projectId: string): Promise<QuotaCheckResult> {
  const [summary, projects] = await Promise.all([getUsageSummary(userId), listProjects(userId)]);
  if (summary.planInfo.maxDomains <= 0) {
    return {
      allowed: false,
      status: 402,
      limitType: "domains",
      error: `Gói ${summary.planInfo.name} chưa hỗ trợ gắn tên miền riêng. Vui lòng nâng cấp lên Starter trở lên.`,
    };
  }
  const otherDomains = projects.filter((p) => p.id !== projectId && Boolean(p.customDomain)).length;
  if (otherDomains >= summary.planInfo.maxDomains) {
    return {
      allowed: false,
      status: 402,
      limitType: "domains",
      error: `Gói ${summary.planInfo.name} cho phép tối đa ${summary.planInfo.maxDomains} tên miền riêng.`,
    };
  }
  return { allowed: true };
}

export async function getLeadVisibilityQuota(userId: string): Promise<{
  maxLeadsPerMonth: number;
  leadsThisMonth: number;
  isOverLimit: boolean;
  planName: string;
  lockedCount: number;
}> {
  const [sub, allLeads] = await Promise.all([getUserSubscription(userId), getLeads({ userId })]);
  const summary = await getUsageSummary(userId);
  const limit = summary.planInfo.maxLeadsPerMonth;
  const month = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).slice(0, 7);
  const thisMonth = allLeads.filter((lead) => {
    const created = lead.createdAt ? new Date(lead.createdAt) : new Date(0);
    return created.toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).slice(0, 7) === month;
  });
  const lockedCount = limit > 0 ? thisMonth.filter((lead) => (lead.monthlySeq || 0) > limit).length : 0;
  return {
    maxLeadsPerMonth: limit,
    leadsThisMonth: thisMonth.length,
    isOverLimit: limit > 0 && thisMonth.length > limit,
    planName: summary.planInfo.name,
    lockedCount,
  };
}

export async function applyLeadSoftCap(userId: string, leads: LeadSubmission[]): Promise<LeadSubmission[]> {
  const quota = await getLeadVisibilityQuota(userId);
  if (quota.maxLeadsPerMonth <= 0) return leads;
  return leads.map((lead) => {
    const seq = lead.monthlySeq;
    const locked = typeof seq === "number" ? seq > quota.maxLeadsPerMonth : false;
    if (!locked) return lead;
    return {
      ...lead,
      phone: lead.phone.replace(/^(\+84|0)(.*)(.{3})$/, "$1****$3"),
      note: "Nâng cấp gói để xem đầy đủ thông tin lead.",
      locked: true,
    };
  });
}

export async function shouldHidePlatformBadge(userId?: string): Promise<boolean> {
  if (!userId) return false;
  const sub = await getUserSubscription(userId);
  const tier = getEffectivePlanTier(sub);
  return Boolean(PLAN_LIMITS[tier]?.hideBadge);
}
