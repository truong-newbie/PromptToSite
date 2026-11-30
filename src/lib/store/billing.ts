import crypto from "crypto";
import { PlanTier } from "../types";
import { getPrisma } from "../db";
import {
  ORDERS_FILE,
  PLAN_LIMITS,
  SUBSCRIPTIONS_FILE,
  StoredBillingOrder,
  StoredSubscription,
  getVietnamMonthKey,
  loadList,
  resolveEffectivePlanTier,
  serialize,
  writeJson,
} from "./shared";

export async function getUserSubscription(userId: string): Promise<StoredSubscription> {
  const prisma = getPrisma();
  if (prisma) {
    let sub = await prisma.subscription.upsert({
      where: { userId },
      update: {},
      create: {
        userId,
        planTier: "free",
        aiCreditsRemaining: PLAN_LIMITS.free.maxAiPerMonth,
        maxActiveDomains: PLAN_LIMITS.free.maxDomains,
        status: "active",
      },
    });
    const now = new Date();
    const currentMonth = getVietnamMonthKey(now);
    const periodMonth = getVietnamMonthKey(sub.usagePeriodStart ?? sub.updatedAt);
    const effective = resolveEffectivePlanTier({
      planTier: (sub.planTier as PlanTier) || "free",
      status: (sub.status as StoredSubscription["status"]) || "active",
      currentPeriodEnd: sub.currentPeriodEnd?.toISOString(),
    });
    if (currentMonth !== periodMonth) {
      sub = await prisma.subscription.update({
        where: { userId },
        data: {
          usagePeriodStart: now,
          leadsThisMonth: 0,
          aiUsedThisMonth: 0,
          aiCreditsRemaining: PLAN_LIMITS[effective]?.maxAiPerMonth ?? PLAN_LIMITS.free.maxAiPerMonth,
        },
      });
    } else if (effective === "free" && sub.planTier !== "free" && sub.aiCreditsRemaining > PLAN_LIMITS.free.maxAiPerMonth) {
      sub = await prisma.subscription.update({
        where: { userId },
        data: { aiCreditsRemaining: PLAN_LIMITS.free.maxAiPerMonth },
      });
    }
    return {
      id: sub.id,
      userId: sub.userId,
      planTier: (sub.planTier as PlanTier) || "free",
      aiCreditsRemaining: sub.aiCreditsRemaining,
      aiUsedThisMonth: sub.aiUsedThisMonth,
      leadsThisMonth: sub.leadsThisMonth,
      maxActiveDomains: sub.maxActiveDomains,
      currentPeriodEnd: sub.currentPeriodEnd?.toISOString(),
      status: (sub.status as StoredSubscription["status"]) || "active",
      updatedAt: sub.updatedAt.toISOString(),
      usagePeriodStart: sub.usagePeriodStart.toISOString(),
    };
  }
  return serialize(async () => {
    const subs = await loadList<StoredSubscription>("subscriptions", SUBSCRIPTIONS_FILE);
    let sub = subs.find((s) => s.userId === userId);
    if (!sub) {
      sub = {
        id: `sub_${crypto.randomBytes(6).toString("hex")}`,
        userId,
        planTier: "free",
        aiCreditsRemaining: PLAN_LIMITS.free.maxAiPerMonth,
        aiUsedThisMonth: 0,
        leadsThisMonth: 0,
        maxActiveDomains: PLAN_LIMITS.free.maxDomains,
        status: "active",
        updatedAt: new Date().toISOString(),
        usagePeriodStart: new Date().toISOString(),
      };
      subs.push(sub);
      await writeJson(SUBSCRIPTIONS_FILE, subs);
    } else {
      const now = new Date();
      const currentMonth = getVietnamMonthKey(now);
      const periodMonth = getVietnamMonthKey(new Date(sub.usagePeriodStart || sub.updatedAt));
      const effective = resolveEffectivePlanTier(sub);
      let dirty = false;
      if (periodMonth !== currentMonth) {
        sub.usagePeriodStart = now.toISOString();
        sub.leadsThisMonth = 0;
        sub.aiUsedThisMonth = 0;
        sub.aiCreditsRemaining = PLAN_LIMITS[effective].maxAiPerMonth;
        sub.updatedAt = now.toISOString();
        dirty = true;
      } else if (effective === "free" && sub.planTier !== "free" && sub.aiCreditsRemaining > PLAN_LIMITS.free.maxAiPerMonth) {
        sub.aiCreditsRemaining = PLAN_LIMITS.free.maxAiPerMonth;
        sub.updatedAt = now.toISOString();
        dirty = true;
      }
      if (dirty) await writeJson(SUBSCRIPTIONS_FILE, subs);
    }
    return sub!;
  });
}

export async function updateUserPlan(userId: string, planTier: PlanTier, months = 1): Promise<StoredSubscription> {
  const limits = PLAN_LIMITS[planTier] || PLAN_LIMITS.free;
  const safeMonths = Math.min(24, Math.max(1, Math.round(Number(months) || 1)));
  const periodEnd = new Date(Date.now() + safeMonths * 30 * 24 * 3600 * 1000).toISOString();
  const prisma = getPrisma();
  if (prisma) {
    const sub = await prisma.subscription.upsert({
      where: { userId },
      update: {
        planTier,
        aiCreditsRemaining: limits.maxAiPerMonth,
        maxActiveDomains: limits.maxDomains,
        currentPeriodEnd: new Date(periodEnd),
        status: "active",
      },
      create: {
        userId,
        planTier,
        aiCreditsRemaining: limits.maxAiPerMonth,
        maxActiveDomains: limits.maxDomains,
        currentPeriodEnd: new Date(periodEnd),
        status: "active",
      },
    });
    return {
      id: sub.id,
      userId: sub.userId,
      planTier: sub.planTier as PlanTier,
      aiCreditsRemaining: sub.aiCreditsRemaining,
      aiUsedThisMonth: sub.aiUsedThisMonth,
      leadsThisMonth: sub.leadsThisMonth,
      maxActiveDomains: sub.maxActiveDomains,
      currentPeriodEnd: sub.currentPeriodEnd?.toISOString(),
      status: "active",
      updatedAt: sub.updatedAt.toISOString(),
    };
  }
  return serialize(async () => {
    const subs = await loadList<StoredSubscription>("subscriptions", SUBSCRIPTIONS_FILE);
    let sub = subs.find((s) => s.userId === userId);
    if (!sub) {
      sub = {
        id: `sub_${crypto.randomBytes(6).toString("hex")}`,
        userId,
        planTier,
        aiCreditsRemaining: limits.maxAiPerMonth,
        aiUsedThisMonth: 0,
        leadsThisMonth: 0,
        maxActiveDomains: limits.maxDomains,
        currentPeriodEnd: periodEnd,
        status: "active",
        updatedAt: new Date().toISOString(),
      };
      subs.push(sub);
    } else {
      sub.planTier = planTier;
      sub.aiCreditsRemaining = limits.maxAiPerMonth;
      sub.maxActiveDomains = limits.maxDomains;
      sub.currentPeriodEnd = periodEnd;
      sub.status = "active";
      sub.updatedAt = new Date().toISOString();
    }
    await writeJson(SUBSCRIPTIONS_FILE, subs);
    return sub!;
  });
}

export async function resetUserAiUsage(userId: string): Promise<StoredSubscription> {
  const current = await getUserSubscription(userId);
  const effective = resolveEffectivePlanTier(current);
  const maxAi = PLAN_LIMITS[effective]?.maxAiPerMonth ?? PLAN_LIMITS.free.maxAiPerMonth;
  const prisma = getPrisma();
  if (prisma) {
    const sub = await prisma.subscription.update({
      where: { userId },
      data: {
        aiUsedThisMonth: 0,
        aiCreditsRemaining: maxAi,
      },
    });
    return {
      id: sub.id,
      userId: sub.userId,
      planTier: (sub.planTier as PlanTier) || "free",
      aiCreditsRemaining: sub.aiCreditsRemaining,
      aiUsedThisMonth: sub.aiUsedThisMonth,
      leadsThisMonth: sub.leadsThisMonth,
      maxActiveDomains: sub.maxActiveDomains,
      currentPeriodEnd: sub.currentPeriodEnd?.toISOString(),
      status: (sub.status as StoredSubscription["status"]) || "active",
      updatedAt: sub.updatedAt.toISOString(),
      usagePeriodStart: sub.usagePeriodStart.toISOString(),
    };
  }
  return serialize(async () => {
    const subs = await loadList<StoredSubscription>("subscriptions", SUBSCRIPTIONS_FILE);
    const sub = subs.find((s) => s.userId === userId);
    if (sub) {
      sub.aiUsedThisMonth = 0;
      sub.aiCreditsRemaining = maxAi;
      sub.updatedAt = new Date().toISOString();
      await writeJson(SUBSCRIPTIONS_FILE, subs);
      return sub;
    }
    return { ...current, aiUsedThisMonth: 0, aiCreditsRemaining: maxAi };
  });
}

export async function incrementAiUsage(userId: string): Promise<void> {
  if (!userId) return;
  const prisma = getPrisma();
  if (prisma) {
    await prisma.subscription.updateMany({
      where: { userId, aiCreditsRemaining: { gt: 0 } },
      data: { aiUsedThisMonth: { increment: 1 }, aiCreditsRemaining: { decrement: 1 } },
    });
    return;
  }
  return serialize(async () => {
    const subs = await loadList<StoredSubscription>("subscriptions", SUBSCRIPTIONS_FILE);
    const sub = subs.find((s) => s.userId === userId);
    if (sub) {
      sub.aiUsedThisMonth += 1;
      sub.aiCreditsRemaining = Math.max(0, sub.aiCreditsRemaining - 1);
      sub.updatedAt = new Date().toISOString();
      await writeJson(SUBSCRIPTIONS_FILE, subs);
    }
  });
}

export async function reserveAiUsage(userId: string): Promise<boolean> {
  if (!userId) return false;
  // Bảo đảm reset chu kỳ tháng / hạ gói hết hạn trước khi kiểm tra trừ lượt
  await getUserSubscription(userId);
  const prisma = getPrisma();
  if (prisma) {
    const result = await prisma.subscription.updateMany({
      where: { userId, aiCreditsRemaining: { gt: 0 } },
      data: { aiUsedThisMonth: { increment: 1 }, aiCreditsRemaining: { decrement: 1 } },
    });
    return result.count === 1;
  }
  return serialize(async () => {
    const subs = await loadList<StoredSubscription>("subscriptions", SUBSCRIPTIONS_FILE);
    const sub = subs.find((s) => s.userId === userId);
    if (!sub || sub.aiCreditsRemaining <= 0) return false;
    sub.aiUsedThisMonth += 1;
    sub.aiCreditsRemaining = Math.max(0, sub.aiCreditsRemaining - 1);
    sub.updatedAt = new Date().toISOString();
    await writeJson(SUBSCRIPTIONS_FILE, subs);
    return true;
  });
}

export async function refundAiUsage(userId: string): Promise<void> {
  if (!userId) return;
  const prisma = getPrisma();
  if (prisma) {
    await prisma.subscription.updateMany({
      where: { userId },
      data: { aiUsedThisMonth: { decrement: 1 }, aiCreditsRemaining: { increment: 1 } },
    });
    return;
  }
  return serialize(async () => {
    const subs = await loadList<StoredSubscription>("subscriptions", SUBSCRIPTIONS_FILE);
    const sub = subs.find((s) => s.userId === userId);
    if (sub) {
      sub.aiUsedThisMonth = Math.max(0, sub.aiUsedThisMonth - 1);
      sub.aiCreditsRemaining += 1;
      sub.updatedAt = new Date().toISOString();
      await writeJson(SUBSCRIPTIONS_FILE, subs);
    }
  });
}

export async function incrementLeadUsage(userId: string): Promise<void> {
  if (!userId) return;
  const prisma = getPrisma();
  if (prisma) {
    await prisma.subscription.updateMany({
      where: { userId },
      data: { leadsThisMonth: { increment: 1 } },
    });
    return;
  }
  return serialize(async () => {
    const subs = await loadList<StoredSubscription>("subscriptions", SUBSCRIPTIONS_FILE);
    const sub = subs.find((s) => s.userId === userId);
    if (sub) {
      sub.leadsThisMonth += 1;
      sub.updatedAt = new Date().toISOString();
      await writeJson(SUBSCRIPTIONS_FILE, subs);
    }
  });
}

export async function createBillingOrder(userId: string, planTier: PlanTier, amount: number): Promise<StoredBillingOrder> {
  const orderCode = Number(`${Date.now()}`.slice(-8)) + Math.floor(Math.random() * 90 + 10);
  const prisma = getPrisma();
  if (prisma) {
    const created = await prisma.billingOrder.create({
      data: { orderCode, userId, planTier, amount, status: "pending" },
    });
    return {
      id: created.id,
      orderCode: created.orderCode,
      userId: created.userId,
      planTier: created.planTier as PlanTier,
      amount: created.amount,
      status: "pending",
      createdAt: created.createdAt.toISOString(),
    };
  }
  return serialize(async () => {
    const orders = await loadList<StoredBillingOrder>("orders", ORDERS_FILE);
    const order: StoredBillingOrder = {
      id: `ord_${crypto.randomBytes(5).toString("hex")}`,
      orderCode,
      userId,
      planTier,
      amount,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    orders.unshift(order);
    await writeJson(ORDERS_FILE, orders);
    return order;
  });
}

export async function getBillingOrderByCode(orderCode: number): Promise<StoredBillingOrder | null> {
  const prisma = getPrisma();
  if (prisma) {
    const r = await prisma.billingOrder.findUnique({ where: { orderCode } });
    if (!r) return null;
    return {
      id: r.id,
      orderCode: r.orderCode,
      userId: r.userId,
      planTier: r.planTier as PlanTier,
      amount: r.amount,
      status: r.status as StoredBillingOrder["status"],
      createdAt: r.createdAt.toISOString(),
      paidAt: r.paidAt?.toISOString(),
    };
  }
  const orders = await loadList<StoredBillingOrder>("orders", ORDERS_FILE);
  return orders.find((o) => o.orderCode === orderCode) || null;
}

export async function listBillingOrders(userId: string): Promise<StoredBillingOrder[]> {
  const prisma = getPrisma();
  if (prisma) {
    const rows = await prisma.billingOrder.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return rows.map((r) => ({
      id: r.id,
      orderCode: r.orderCode,
      userId: r.userId,
      planTier: r.planTier as PlanTier,
      amount: r.amount,
      status: r.status as StoredBillingOrder["status"],
      createdAt: r.createdAt.toISOString(),
      paidAt: r.paidAt?.toISOString(),
    }));
  }
  const orders = await loadList<StoredBillingOrder>("orders", ORDERS_FILE);
  return orders.filter((o) => o.userId === userId).slice(0, 20);
}

export async function markOrderPaid(orderCode: number): Promise<StoredBillingOrder | null> {
  const prisma = getPrisma();
  if (prisma) {
    // Atomic CAS: chỉ 1 request thắng chuyển từ pending -> paid để tránh cộng/nâng gói trùng
    const claimed = await prisma.billingOrder.updateMany({
      where: { orderCode, status: "pending" },
      data: { status: "paid", paidAt: new Date() },
    });
    const row = await prisma.billingOrder.findUnique({ where: { orderCode } });
    if (!row) return null;
    if (claimed.count === 1) {
      await updateUserPlan(row.userId, row.planTier as PlanTier);
    }
    return {
      id: row.id,
      orderCode: row.orderCode,
      userId: row.userId,
      planTier: row.planTier as PlanTier,
      amount: row.amount,
      status: row.status as StoredBillingOrder["status"],
      createdAt: row.createdAt.toISOString(),
      paidAt: row.paidAt?.toISOString(),
    };
  }
  let targetUserId: string | null = null;
  let targetTier: PlanTier | null = null;
  const result = await serialize(async () => {
    const orders = await loadList<StoredBillingOrder>("orders", ORDERS_FILE);
    const found = orders.find((o) => o.orderCode === orderCode);
    if (!found) return null;
    if (found.status !== "paid") {
      found.status = "paid";
      found.paidAt = new Date().toISOString();
      await writeJson(ORDERS_FILE, orders);
      targetUserId = found.userId;
      targetTier = found.planTier;
    }
    return found;
  });
  if (targetUserId && targetTier) {
    await updateUserPlan(targetUserId, targetTier);
  }
  return result;
}
