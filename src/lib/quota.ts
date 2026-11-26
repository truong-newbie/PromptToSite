import { PlanTier } from "./types";
import { PLAN_LIMITS, StoredSubscription, getUserSubscription, listProjects } from "./store";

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
      aiCreditsRemaining: effectiveTier === "free" && sub.planTier !== "free" ? PLAN_LIMITS.free.maxAiPerMonth : sub.aiCreditsRemaining,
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

export async function shouldHidePlatformBadge(userId?: string): Promise<boolean> {
  if (!userId) return false;
  const sub = await getUserSubscription(userId);
  const tier = getEffectivePlanTier(sub);
  return Boolean(PLAN_LIMITS[tier]?.hideBadge);
}
