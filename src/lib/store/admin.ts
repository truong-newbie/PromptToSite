import { getPrisma } from "../db";
import { PlanTier } from "../types";
import {
  FLAGS_FILE,
  LEADS_FILE,
  PROJECTS_FILE,
  SUBSCRIPTIONS_FILE,
  StoredModerationFlag,
  StoredProject,
  StoredSubscription,
  StoredUser,
  USERS_FILE,
  loadList,
  resolveEffectivePlanTier,
} from "./shared";

export interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  role: string;
  planTier: PlanTier;
  projectsCount: number;
  leadsCount: number;
  createdAt: string;
}

export interface AdminFlagRow {
  id: string;
  projectId?: string;
  userId?: string;
  reason: string;
  matched?: string;
  createdAt: string;
}

export interface AdminOverviewData {
  stats: {
    totalUsers: number;
    totalProjects: number;
    totalPublished: number;
    totalLeads: number;
    totalFlags: number;
  };
  users: AdminUserRow[];
  flags: AdminFlagRow[];
}

export async function getAdminOverview(): Promise<AdminOverviewData> {
  const prisma = getPrisma();
  if (prisma) {
    const [users, totalProjects, totalPublished, totalLeads, flags] = await Promise.all([
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          createdAt: true,
          subscription: { select: { planTier: true, status: true, currentPeriodEnd: true } },
          _count: { select: { projects: true } },
          projects: { select: { _count: { select: { leads: true } } } },
        },
      }),
      prisma.project.count(),
      prisma.publishedSite.count(),
      prisma.lead.count(),
      prisma.moderationFlag.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, projectId: true, userId: true, reason: true, matched: true, createdAt: true },
      }),
    ]);

    const userRows: AdminUserRow[] = users.map((u) => {
      const effectiveTier: PlanTier = u.subscription
        ? resolveEffectivePlanTier({
            planTier: (u.subscription.planTier as PlanTier) || "free",
            status: (u.subscription.status as "active" | "past_due" | "canceled") || "active",
            currentPeriodEnd: u.subscription.currentPeriodEnd?.toISOString(),
          })
        : "free";
      return {
        id: u.id,
        email: u.email,
        fullName: u.fullName || u.email.split("@")[0],
        role: u.role,
        planTier: effectiveTier,
        projectsCount: u._count.projects,
        leadsCount: u.projects.reduce((s, p) => s + p._count.leads, 0),
        createdAt: u.createdAt.toISOString(),
      };
    });

    return {
      stats: {
        totalUsers: users.length,
        totalProjects,
        totalPublished,
        totalLeads,
        totalFlags: flags.length,
      },
      users: userRows,
      flags: flags.map((f) => ({
        id: f.id,
        projectId: f.projectId || undefined,
        userId: f.userId || undefined,
        reason: f.reason,
        matched: f.matched || undefined,
        createdAt: f.createdAt.toISOString(),
      })),
    };
  }

  const [users, projects, leads, subs, flags] = await Promise.all([
    loadList<StoredUser>("users", USERS_FILE),
    loadList<StoredProject>("projects", PROJECTS_FILE),
    loadList<any>("leads", LEADS_FILE),
    loadList<StoredSubscription>("subscriptions", SUBSCRIPTIONS_FILE),
    loadList<StoredModerationFlag>("flags", FLAGS_FILE),
  ]);

  const userRows: AdminUserRow[] = users.map((u) => {
    const userProjs = projects.filter((p) => p.userId === u.id);
    const projIds = new Set(userProjs.map((p) => p.id));
    const sub = subs.find((s) => s.userId === u.id);
    return {
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      planTier: sub ? resolveEffectivePlanTier(sub) : "free",
      projectsCount: userProjs.length,
      leadsCount: leads.filter((l) => l.projectId && projIds.has(l.projectId)).length,
      createdAt: u.createdAt,
    };
  });

  return {
    stats: {
      totalUsers: users.length,
      totalProjects: projects.length,
      totalPublished: projects.filter((p) => p.publishedSlug).length,
      totalLeads: leads.length,
      totalFlags: flags.length,
    },
    users: userRows,
    flags: flags.slice(0, 50).map((f) => ({
      id: f.id,
      projectId: f.projectId,
      userId: f.userId,
      reason: f.reason,
      matched: f.matched,
      createdAt: f.createdAt,
    })),
  };
}
