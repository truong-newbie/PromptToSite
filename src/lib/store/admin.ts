import { getPrisma } from "../db";
import { PlanTier } from "../types";
import {
  FLAGS_FILE,
  LEADS_FILE,
  ORDERS_FILE,
  PROJECTS_FILE,
  SITES_DIR,
  SUBSCRIPTIONS_FILE,
  StoredBillingOrder,
  StoredModerationFlag,
  StoredProject,
  StoredSubscription,
  StoredUser,
  USERS_FILE,
  loadList,
  resolveEffectivePlanTier,
  serialize,
  writeJson,
} from "./shared";
import fs from "fs/promises";
import path from "path";

export interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  role: string;
  planTier: PlanTier;
  aiUsedThisMonth: number;
  aiCreditsRemaining: number;
  leadsThisMonth: number;
  currentPeriodEnd?: string;
  projectsCount: number;
  leadsCount: number;
  createdAt: string;
}

export interface AdminOrderRow {
  id: string;
  orderCode: number;
  userId: string;
  userEmail: string;
  userName: string;
  planTier: PlanTier;
  amount: number;
  status: "pending" | "paid" | "canceled";
  createdAt: string;
  paidAt?: string;
}

export interface AdminSiteRow {
  slug: string;
  projectId?: string;
  brandName: string;
  ownerEmail: string;
  ownerName: string;
  customDomain?: string;
  domainStatus?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminFlagRow {
  id: string;
  projectId?: string;
  userId?: string;
  reason: string;
  matched?: string;
  createdAt: string;
}

export interface AdminDailyPoint {
  date: string;
  revenue: number;
  newUsers: number;
}

export interface AdminRecentEvent {
  id: string;
  kind: "order" | "flag";
  title: string;
  subtitle: string;
  createdAt: string;
}

export interface AdminOverviewData {
  stats: {
    totalUsers: number;
    totalProjects: number;
    totalPublished: number;
    totalLeads: number;
    totalFlags: number;
    totalRevenuePaid: number;
    revenueThisMonth: number;
    paidOrdersCount: number;
    pendingOrdersCount: number;
  };
  planBreakdown: Record<PlanTier, number>;
  dailySeries: AdminDailyPoint[];
  recentEvents: AdminRecentEvent[];
  users: AdminUserRow[];
  flags: AdminFlagRow[];
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

function buildDailySeries(
  days: number,
  paidOrders: { amount: number; paidAt?: Date | string | null; createdAt: Date | string }[],
  users: { createdAt: Date | string }[]
): AdminDailyPoint[] {
  const now = new Date();
  const map = new Map<string, AdminDailyPoint>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400_000);
    const key = d.toISOString().slice(0, 10);
    map.set(key, { date: key, revenue: 0, newUsers: 0 });
  }
  for (const o of paidOrders) {
    const dt = new Date(o.paidAt || o.createdAt);
    const key = dt.toISOString().slice(0, 10);
    const row = map.get(key);
    if (row) row.revenue += Number(o.amount) || 0;
  }
  for (const u of users) {
    const key = new Date(u.createdAt).toISOString().slice(0, 10);
    const row = map.get(key);
    if (row) row.newUsers += 1;
  }
  return Array.from(map.values());
}

function monthStartUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export async function getAdminOverview(): Promise<AdminOverviewData> {
  const prisma = getPrisma();
  const monthStart = monthStartUtc();
  const since14d = new Date(Date.now() - 14 * 86400_000);

  if (prisma) {
    const [
      totalUsers,
      totalProjects,
      totalPublished,
      totalLeads,
      totalFlags,
      paidAggregate,
      monthRevenueAgg,
      paidOrdersCount,
      pendingOrdersCount,
      allSubs,
      recentPaidOrders,
      recentUsers14d,
      users,
      flags,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.project.count(),
      prisma.publishedSite.count(),
      prisma.lead.count(),
      prisma.moderationFlag.count(),
      prisma.billingOrder.aggregate({ where: { status: "paid" }, _sum: { amount: true } }),
      prisma.billingOrder.aggregate({
        where: { status: "paid", OR: [{ paidAt: { gte: monthStart } }, { paidAt: null, createdAt: { gte: monthStart } }] },
        _sum: { amount: true },
      }),
      prisma.billingOrder.count({ where: { status: "paid" } }),
      prisma.billingOrder.count({ where: { status: "pending" } }),
      prisma.subscription.findMany({ select: { planTier: true, status: true, currentPeriodEnd: true } }),
      prisma.billingOrder.findMany({
        where: { status: "paid" },
        orderBy: { createdAt: "desc" },
        take: 200,
        select: { id: true, orderCode: true, userId: true, planTier: true, amount: true, paidAt: true, createdAt: true },
      }),
      prisma.user.findMany({ where: { createdAt: { gte: since14d } }, select: { createdAt: true } }),
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          createdAt: true,
          subscription: {
            select: {
              planTier: true,
              status: true,
              currentPeriodEnd: true,
              aiUsedThisMonth: true,
              aiCreditsRemaining: true,
              leadsThisMonth: true,
            },
          },
          _count: { select: { projects: true } },
          projects: { select: { _count: { select: { leads: true } } } },
        },
      }),
      prisma.moderationFlag.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, projectId: true, userId: true, reason: true, matched: true, createdAt: true },
      }),
    ]);

    const planBreakdown: Record<PlanTier, number> = { free: 0, starter: 0, pro: 0, agency: 0 };
    for (const s of allSubs) {
      const eff = resolveEffectivePlanTier({
        planTier: (s.planTier as PlanTier) || "free",
        status: (s.status as StoredSubscription["status"]) || "active",
        currentPeriodEnd: s.currentPeriodEnd?.toISOString(),
      });
      planBreakdown[eff] += 1;
    }
    const subTotal = planBreakdown.free + planBreakdown.starter + planBreakdown.pro + planBreakdown.agency;
    if (totalUsers > subTotal) planBreakdown.free += totalUsers - subTotal;

    const userRows: AdminUserRow[] = users.map((u) => {
      const effectiveTier: PlanTier = u.subscription
        ? resolveEffectivePlanTier({
            planTier: (u.subscription.planTier as PlanTier) || "free",
            status: (u.subscription.status as StoredSubscription["status"]) || "active",
            currentPeriodEnd: u.subscription.currentPeriodEnd?.toISOString(),
          })
        : "free";
      return {
        id: u.id,
        email: u.email,
        fullName: u.fullName || u.email.split("@")[0],
        role: u.role,
        planTier: effectiveTier,
        aiUsedThisMonth: u.subscription?.aiUsedThisMonth ?? 0,
        aiCreditsRemaining: u.subscription?.aiCreditsRemaining ?? 20,
        leadsThisMonth: u.subscription?.leadsThisMonth ?? 0,
        currentPeriodEnd: u.subscription?.currentPeriodEnd?.toISOString(),
        projectsCount: u._count.projects,
        leadsCount: u.projects.reduce((s, p) => s + p._count.leads, 0),
        createdAt: u.createdAt.toISOString(),
      };
    });

    const recentEvents: AdminRecentEvent[] = [
      ...recentPaidOrders.slice(0, 6).map((o) => ({
        id: `ord_${o.id}`,
        kind: "order" as const,
        title: `Đơn #${o.orderCode} • ${o.planTier.toUpperCase()}`,
        subtitle: `+${o.amount.toLocaleString("vi-VN")}đ`,
        createdAt: (o.paidAt || o.createdAt).toISOString(),
      })),
      ...flags.slice(0, 6).map((f) => ({
        id: `flg_${f.id}`,
        kind: "flag" as const,
        title: f.reason,
        subtitle: f.matched ? `Từ khóa: ${f.matched}` : "Cờ kiểm duyệt nội dung",
        createdAt: f.createdAt.toISOString(),
      })),
    ]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8);

    return {
      stats: {
        totalUsers,
        totalProjects,
        totalPublished,
        totalLeads,
        totalFlags,
        totalRevenuePaid: paidAggregate._sum.amount ?? 0,
        revenueThisMonth: monthRevenueAgg._sum.amount ?? 0,
        paidOrdersCount,
        pendingOrdersCount,
      },
      planBreakdown,
      dailySeries: buildDailySeries(14, recentPaidOrders, recentUsers14d),
      recentEvents,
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

  const [users, projects, leads, subs, flags, orders] = await Promise.all([
    loadList<StoredUser>("users", USERS_FILE),
    loadList<StoredProject>("projects", PROJECTS_FILE),
    loadList<any>("leads", LEADS_FILE),
    loadList<StoredSubscription>("subscriptions", SUBSCRIPTIONS_FILE),
    loadList<StoredModerationFlag>("flags", FLAGS_FILE),
    loadList<StoredBillingOrder>("orders", ORDERS_FILE),
  ]);

  const planBreakdown: Record<PlanTier, number> = { free: 0, starter: 0, pro: 0, agency: 0 };
  const userRows: AdminUserRow[] = users.map((u) => {
    const userProjs = projects.filter((p) => p.userId === u.id);
    const projIds = new Set(userProjs.map((p) => p.id));
    const sub = subs.find((s) => s.userId === u.id);
    const tier = sub ? resolveEffectivePlanTier(sub) : "free";
    planBreakdown[tier] += 1;
    return {
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      planTier: tier,
      aiUsedThisMonth: sub?.aiUsedThisMonth ?? 0,
      aiCreditsRemaining: sub?.aiCreditsRemaining ?? 20,
      leadsThisMonth: sub?.leadsThisMonth ?? 0,
      currentPeriodEnd: sub?.currentPeriodEnd,
      projectsCount: userProjs.length,
      leadsCount: leads.filter((l) => l.projectId && projIds.has(l.projectId)).length,
      createdAt: u.createdAt,
    };
  });

  const paidOrders = orders.filter((o) => o.status === "paid");
  const totalRevenuePaid = paidOrders.reduce((s, o) => s + (o.amount || 0), 0);
  const revenueThisMonth = paidOrders
    .filter((o) => new Date(o.paidAt || o.createdAt) >= monthStart)
    .reduce((s, o) => s + (o.amount || 0), 0);

  const recentEvents: AdminRecentEvent[] = [
    ...paidOrders.slice(0, 6).map((o) => ({
      id: `ord_${o.id}`,
      kind: "order" as const,
      title: `Đơn #${o.orderCode} • ${o.planTier.toUpperCase()}`,
      subtitle: `+${o.amount.toLocaleString("vi-VN")}đ`,
      createdAt: o.paidAt || o.createdAt,
    })),
    ...flags.slice(0, 6).map((f) => ({
      id: `flg_${f.id}`,
      kind: "flag" as const,
      title: f.reason,
      subtitle: f.matched ? `Từ khóa: ${f.matched}` : "Cờ kiểm duyệt nội dung",
      createdAt: f.createdAt,
    })),
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 8);

  return {
    stats: {
      totalUsers: users.length,
      totalProjects: projects.length,
      totalPublished: projects.filter((p) => p.publishedSlug).length,
      totalLeads: leads.length,
      totalFlags: flags.length,
      totalRevenuePaid,
      revenueThisMonth,
      paidOrdersCount: paidOrders.length,
      pendingOrdersCount: orders.filter((o) => o.status === "pending").length,
    },
    planBreakdown,
    dailySeries: buildDailySeries(14, paidOrders, users),
    recentEvents,
    users: userRows.slice(0, 20),
    flags: flags.slice(0, 20).map((f) => ({
      id: f.id,
      projectId: f.projectId,
      userId: f.userId,
      reason: f.reason,
      matched: f.matched,
      createdAt: f.createdAt,
    })),
  };
}

export async function listAdminUsers(opts: {
  q?: string;
  planTier?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<AdminUserRow>> {
  const q = (opts.q || "").trim().toLowerCase();
  const filterTier = opts.planTier && opts.planTier !== "all" ? (opts.planTier as PlanTier) : undefined;
  const page = Math.max(1, Math.round(Number(opts.page) || 1));
  const pageSize = Math.min(50, Math.max(5, Math.round(Number(opts.pageSize) || 20)));

  const prisma = getPrisma();
  if (prisma) {
    const where: any = q
      ? {
          OR: [
            { email: { contains: q, mode: "insensitive" } },
            { fullName: { contains: q, mode: "insensitive" } },
          ],
        }
      : {};

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        createdAt: true,
        subscription: {
          select: {
            planTier: true,
            status: true,
            currentPeriodEnd: true,
            aiUsedThisMonth: true,
            aiCreditsRemaining: true,
            leadsThisMonth: true,
          },
        },
        _count: { select: { projects: true } },
        projects: { select: { _count: { select: { leads: true } } } },
      },
    });

    const mapped: AdminUserRow[] = users
      .map((u) => {
        const effectiveTier: PlanTier = u.subscription
          ? resolveEffectivePlanTier({
              planTier: (u.subscription.planTier as PlanTier) || "free",
              status: (u.subscription.status as StoredSubscription["status"]) || "active",
              currentPeriodEnd: u.subscription.currentPeriodEnd?.toISOString(),
            })
          : "free";
        return {
          id: u.id,
          email: u.email,
          fullName: u.fullName || u.email.split("@")[0],
          role: u.role,
          planTier: effectiveTier,
          aiUsedThisMonth: u.subscription?.aiUsedThisMonth ?? 0,
          aiCreditsRemaining: u.subscription?.aiCreditsRemaining ?? 20,
          leadsThisMonth: u.subscription?.leadsThisMonth ?? 0,
          currentPeriodEnd: u.subscription?.currentPeriodEnd?.toISOString(),
          projectsCount: u._count.projects,
          leadsCount: u.projects.reduce((s, p) => s + p._count.leads, 0),
          createdAt: u.createdAt.toISOString(),
        };
      })
      .filter((r) => (!filterTier ? true : r.planTier === filterTier));

    const start = (page - 1) * pageSize;
    return { items: mapped.slice(start, start + pageSize), total: mapped.length, page, pageSize };
  }

  const [users, projects, leads, subs] = await Promise.all([
    loadList<StoredUser>("users", USERS_FILE),
    loadList<StoredProject>("projects", PROJECTS_FILE),
    loadList<any>("leads", LEADS_FILE),
    loadList<StoredSubscription>("subscriptions", SUBSCRIPTIONS_FILE),
  ]);

  const filtered = users
    .map((u) => {
      const userProjs = projects.filter((p) => p.userId === u.id);
      const projIds = new Set(userProjs.map((p) => p.id));
      const sub = subs.find((s) => s.userId === u.id);
      const tier = sub ? resolveEffectivePlanTier(sub) : "free";
      return {
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        role: u.role,
        planTier: tier,
        aiUsedThisMonth: sub?.aiUsedThisMonth ?? 0,
        aiCreditsRemaining: sub?.aiCreditsRemaining ?? 20,
        leadsThisMonth: sub?.leadsThisMonth ?? 0,
        currentPeriodEnd: sub?.currentPeriodEnd,
        projectsCount: userProjs.length,
        leadsCount: leads.filter((l) => l.projectId && projIds.has(l.projectId)).length,
        createdAt: u.createdAt,
      };
    })
    .filter((u) => (!q ? true : u.email.toLowerCase().includes(q) || u.fullName.toLowerCase().includes(q)))
    .filter((u) => (!filterTier ? true : u.planTier === filterTier));

  const start = (page - 1) * pageSize;
  return { items: filtered.slice(start, start + pageSize), total: filtered.length, page, pageSize };
}

export async function listAdminOrders(opts: {
  q?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}): Promise<
  PaginatedResult<AdminOrderRow> & {
    summary: { totalPaidAmount: number; paidCount: number; pendingCount: number; canceledCount: number };
  }
> {
  const q = (opts.q || "").trim().toLowerCase();
  const filterStatus = opts.status && opts.status !== "all" ? opts.status : undefined;
  const page = Math.max(1, Math.round(Number(opts.page) || 1));
  const pageSize = Math.min(50, Math.max(5, Math.round(Number(opts.pageSize) || 20)));

  const prisma = getPrisma();
  if (prisma) {
    const [orders, users, paidAgg, paidCount, pendingCount, canceledCount] = await Promise.all([
      prisma.billingOrder.findMany({
        where: filterStatus ? { status: filterStatus } : undefined,
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.findMany({ select: { id: true, email: true, fullName: true } }),
      prisma.billingOrder.aggregate({ where: { status: "paid" }, _sum: { amount: true } }),
      prisma.billingOrder.count({ where: { status: "paid" } }),
      prisma.billingOrder.count({ where: { status: "pending" } }),
      prisma.billingOrder.count({ where: { status: "canceled" } }),
    ]);
    const userMap = new Map(users.map((u) => [u.id, u]));
    const rows: AdminOrderRow[] = orders
      .map((o) => {
        const u = userMap.get(o.userId);
        return {
          id: o.id,
          orderCode: o.orderCode,
          userId: o.userId,
          userEmail: u?.email || o.userId,
          userName: u?.fullName || u?.email?.split("@")[0] || "Người dùng",
          planTier: (o.planTier as PlanTier) || "starter",
          amount: o.amount,
          status: (o.status as AdminOrderRow["status"]) || "pending",
          createdAt: o.createdAt.toISOString(),
          paidAt: o.paidAt?.toISOString(),
        };
      })
      .filter((r) =>
        !q ? true : String(r.orderCode).includes(q) || r.userEmail.toLowerCase().includes(q) || r.userName.toLowerCase().includes(q)
      );

    const start = (page - 1) * pageSize;
    return {
      items: rows.slice(start, start + pageSize),
      total: rows.length,
      page,
      pageSize,
      summary: {
        totalPaidAmount: paidAgg._sum.amount ?? 0,
        paidCount,
        pendingCount,
        canceledCount,
      },
    };
  }

  const [orders, users] = await Promise.all([
    loadList<StoredBillingOrder>("orders", ORDERS_FILE),
    loadList<StoredUser>("users", USERS_FILE),
  ]);
  const userMap = new Map(users.map((u) => [u.id, u]));
  const paidOrders = orders.filter((o) => o.status === "paid");
  const rows: AdminOrderRow[] = orders
    .filter((o) => (!filterStatus ? true : o.status === filterStatus))
    .map((o) => {
      const u = userMap.get(o.userId);
      return {
        id: o.id,
        orderCode: o.orderCode,
        userId: o.userId,
        userEmail: u?.email || o.userId,
        userName: u?.fullName || "Người dùng",
        planTier: o.planTier,
        amount: o.amount,
        status: o.status,
        createdAt: o.createdAt,
        paidAt: o.paidAt,
      };
    })
    .filter((r) =>
      !q ? true : String(r.orderCode).includes(q) || r.userEmail.toLowerCase().includes(q) || r.userName.toLowerCase().includes(q)
    );

  const start = (page - 1) * pageSize;
  return {
    items: rows.slice(start, start + pageSize),
    total: rows.length,
    page,
    pageSize,
    summary: {
      totalPaidAmount: paidOrders.reduce((s, o) => s + (o.amount || 0), 0),
      paidCount: paidOrders.length,
      pendingCount: orders.filter((o) => o.status === "pending").length,
      canceledCount: orders.filter((o) => o.status === "canceled").length,
    },
  };
}

export async function listAdminSites(opts: {
  q?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<AdminSiteRow>> {
  const q = (opts.q || "").trim().toLowerCase();
  const page = Math.max(1, Math.round(Number(opts.page) || 1));
  const pageSize = Math.min(50, Math.max(5, Math.round(Number(opts.pageSize) || 20)));

  const prisma = getPrisma();
  if (prisma) {
    const sites = await prisma.publishedSite.findMany({
      orderBy: { updatedAt: "desc" },
      select: {
        slug: true,
        projectId: true,
        brandName: true,
        createdAt: true,
        updatedAt: true,
        project: {
          select: {
            customDomain: true,
            domainStatus: true,
            user: { select: { email: true, fullName: true } },
          },
        },
      },
    });
    const rows: AdminSiteRow[] = sites
      .map((s) => ({
        slug: s.slug,
        projectId: s.projectId || undefined,
        brandName: s.brandName,
        ownerEmail: s.project?.user?.email || "—",
        ownerName: s.project?.user?.fullName || "Không rõ",
        customDomain: s.project?.customDomain || undefined,
        domainStatus: s.project?.domainStatus || undefined,
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
      }))
      .filter((r) =>
        !q
          ? true
          : r.slug.toLowerCase().includes(q) ||
            r.brandName.toLowerCase().includes(q) ||
            r.ownerEmail.toLowerCase().includes(q) ||
            (r.customDomain || "").toLowerCase().includes(q)
      );
    const start = (page - 1) * pageSize;
    return { items: rows.slice(start, start + pageSize), total: rows.length, page, pageSize };
  }

  const [projects, users] = await Promise.all([
    loadList<StoredProject>("projects", PROJECTS_FILE),
    loadList<StoredUser>("users", USERS_FILE),
  ]);
  const userMap = new Map(users.map((u) => [u.id, u]));
  let files: string[] = [];
  try {
    files = await fs.readdir(SITES_DIR);
  } catch {}
  const rows: AdminSiteRow[] = [];
  for (const f of files) {
    if (!f.endsWith(".json")) continue;
    try {
      const raw = await fs.readFile(path.join(SITES_DIR, f), "utf-8");
      const parsed = JSON.parse(raw);
      const proj = projects.find((p) => p.id === parsed.projectId || p.publishedSlug === parsed.slug);
      const u = proj ? userMap.get(proj.userId) : undefined;
      rows.push({
        slug: parsed.slug,
        projectId: parsed.projectId,
        brandName: parsed.brandName || proj?.name || parsed.slug,
        ownerEmail: u?.email || "—",
        ownerName: u?.fullName || "Demo",
        customDomain: proj?.customDomain,
        domainStatus: proj?.domainStatus,
        createdAt: parsed.createdAt || new Date().toISOString(),
        updatedAt: parsed.createdAt || new Date().toISOString(),
      });
    } catch {}
  }
  const filtered = rows.filter((r) =>
    !q
      ? true
      : r.slug.toLowerCase().includes(q) ||
        r.brandName.toLowerCase().includes(q) ||
        r.ownerEmail.toLowerCase().includes(q) ||
        (r.customDomain || "").toLowerCase().includes(q)
  );
  const start = (page - 1) * pageSize;
  return { items: filtered.slice(start, start + pageSize), total: filtered.length, page, pageSize };
}

export async function listAdminFlags(limit = 50): Promise<AdminFlagRow[]> {
  const prisma = getPrisma();
  if (prisma) {
    const flags = await prisma.moderationFlag.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      select: { id: true, projectId: true, userId: true, reason: true, matched: true, createdAt: true },
    });
    return flags.map((f) => ({
      id: f.id,
      projectId: f.projectId || undefined,
      userId: f.userId || undefined,
      reason: f.reason,
      matched: f.matched || undefined,
      createdAt: f.createdAt.toISOString(),
    }));
  }
  const flags = await loadList<StoredModerationFlag>("flags", FLAGS_FILE);
  return flags.slice(0, limit).map((f) => ({
    id: f.id,
    projectId: f.projectId,
    userId: f.userId,
    reason: f.reason,
    matched: f.matched,
    createdAt: f.createdAt,
  }));
}

export async function deleteAdminFlag(flagId: string): Promise<boolean> {
  const prisma = getPrisma();
  if (prisma) {
    const deleted = await prisma.moderationFlag.deleteMany({ where: { id: flagId } });
    return deleted.count > 0;
  }
  return serialize(async () => {
    const flags = await loadList<StoredModerationFlag>("flags", FLAGS_FILE);
    const next = flags.filter((f) => f.id !== flagId);
    if (next.length === flags.length) return false;
    await writeJson(FLAGS_FILE, next);
    return true;
  });
}
