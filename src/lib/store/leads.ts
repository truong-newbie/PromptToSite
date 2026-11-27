import crypto from "crypto";
import { LeadStatus, LeadSubmission } from "../types";
import { getPrisma } from "../db";
import {
  LEADS_FILE,
  PROJECTS_FILE,
  StoredProject,
  getVietnamMonthKey,
  getVietnamMonthStartUtc,
  loadList,
  mem,
  readJson,
  serialize,
  writeJson,
} from "./shared";

export async function getLeads(opts?: { projectId?: string; userId?: string }): Promise<LeadSubmission[]> {
  const prisma = getPrisma();
  if (prisma) {
    const where: Record<string, any> = {};
    if (opts?.projectId && opts.projectId !== "all") {
      where.projectId = opts.projectId;
    }
    if (opts?.userId) {
      where.project = { userId: opts.userId };
    }
    const rows = await prisma.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      id: r.id,
      projectId: r.projectId || undefined,
      projectName: r.projectName || undefined,
      siteSlug: r.siteSlug || undefined,
      fullName: r.fullName,
      phone: r.phone,
      note: r.note || undefined,
      status: (r.status as LeadStatus) || "new",
      consentAt: r.consentAt?.toISOString(),
      submittedAt: r.submittedAt,
      createdAt: r.createdAt.toISOString(),
      monthlySeq: r.monthlySeq,
    }));
  }

  if (!mem.leads) {
    const stored = await readJson<LeadSubmission[]>(LEADS_FILE);
    mem.leads = Array.isArray(stored) ? stored : [];
  }
  let list = mem.leads;
  if (opts?.userId) {
    const projects = await loadList<StoredProject>("projects", PROJECTS_FILE);
    const allowedIds = new Set(projects.filter((p) => p.userId === opts.userId).map((p) => p.id));
    list = list.filter((l) => l.projectId && allowedIds.has(l.projectId));
  }
  if (opts?.projectId && opts.projectId !== "all") {
    list = list.filter((l) => l.projectId === opts.projectId);
  }
  return list;
}

export function addLead(
  input: Omit<LeadSubmission, "id" | "submittedAt"> & { ipAddress?: string; userAgent?: string }
): Promise<LeadSubmission> {
  return serialize(async () => {
    const submittedAt = new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
    const prisma = getPrisma();
    if (prisma) {
      const now = new Date();
      const monthStart = getVietnamMonthStartUtc(now);
      let monthlySeq = 1;
      let ownerUserId: string | undefined;
      if (input.projectId) {
        const project = await prisma.project.findUnique({ where: { id: input.projectId }, select: { userId: true } });
        ownerUserId = project?.userId || undefined;
      }
      const seqWhere = ownerUserId
        ? { project: { userId: ownerUserId }, createdAt: { gte: monthStart } }
        : { projectId: input.projectId || "__none__", createdAt: { gte: monthStart } };
      const [existingCount, maxAgg] = await Promise.all([
        prisma.lead.count({ where: seqWhere }),
        prisma.lead.aggregate({ where: seqWhere, _max: { monthlySeq: true } }),
      ]);
      monthlySeq = Math.max(existingCount, maxAgg._max.monthlySeq || 0) + 1;
      const created = await prisma.lead.create({
        data: {
          projectId: input.projectId || null,
          projectName: input.projectName || null,
          siteSlug: input.siteSlug || null,
          fullName: input.fullName,
          phone: input.phone,
          note: input.note || null,
          status: input.status || "new",
          consentAt: input.consentAt ? new Date(input.consentAt) : new Date(),
          ipAddress: input.ipAddress || null,
          userAgent: input.userAgent || null,
          submittedAt,
          monthlySeq,
          data: { fullName: input.fullName, phone: input.phone, note: input.note },
        },
      });
      return {
        id: created.id,
        projectId: created.projectId || undefined,
        projectName: created.projectName || undefined,
        siteSlug: created.siteSlug || undefined,
        fullName: created.fullName,
        phone: created.phone,
        note: created.note || undefined,
        status: (created.status as LeadStatus) || "new",
        consentAt: created.consentAt?.toISOString(),
        submittedAt: created.submittedAt,
        createdAt: created.createdAt.toISOString(),
        monthlySeq: created.monthlySeq,
      };
    }

    const leads = await getLeads();
    const projects = await loadList<StoredProject>("projects", PROJECTS_FILE);
    const ownerProject = input.projectId ? projects.find((p) => p.id === input.projectId) : undefined;
    const allowedProjectIds = ownerProject?.userId
      ? new Set(projects.filter((p) => p.userId === ownerProject.userId).map((p) => p.id))
      : new Set(input.projectId ? [input.projectId] : []);
    const now = new Date();
    const currentMonth = getVietnamMonthKey(now);
    const sameMonthOwnerLeads = leads.filter((l) => {
      if (allowedProjectIds.size > 0 && (!l.projectId || !allowedProjectIds.has(l.projectId))) return false;
      const created = l.createdAt ? new Date(l.createdAt) : new Date(0);
      return getVietnamMonthKey(created) === currentMonth;
    });
    const maxSeq = sameMonthOwnerLeads.reduce((m, l) => Math.max(m, l.monthlySeq || 0), sameMonthOwnerLeads.length);
    const lead: LeadSubmission = {
      id: `lead_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      projectId: input.projectId,
      projectName: input.projectName,
      siteSlug: input.siteSlug,
      fullName: input.fullName,
      phone: input.phone,
      note: input.note,
      status: input.status || "new",
      consentAt: input.consentAt || now.toISOString(),
      submittedAt,
      createdAt: now.toISOString(),
      monthlySeq: maxSeq + 1,
    };
    leads.unshift(lead);
    mem.leads = leads;
    await writeJson(LEADS_FILE, leads);
    return lead;
  });
}

export async function updateLeadStatus(leadId: string, status: LeadStatus, userId?: string): Promise<LeadSubmission | null> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      if (userId) {
        const existing = await prisma.lead.findFirst({
          where: { id: leadId, project: { userId } },
        });
        if (!existing) return null;
      }
      const r = await prisma.lead.update({ where: { id: leadId }, data: { status } });
      return {
        id: r.id,
        projectId: r.projectId || undefined,
        projectName: r.projectName || undefined,
        fullName: r.fullName,
        phone: r.phone,
        note: r.note || undefined,
        status: r.status as LeadStatus,
        consentAt: r.consentAt?.toISOString(),
        submittedAt: r.submittedAt,
      };
    } catch {
      return null;
    }
  }
  return serialize(async () => {
    const leads = await getLeads();
    const found = leads.find((l) => l.id === leadId);
    if (!found) return null;
    if (userId) {
      const projects = await loadList<StoredProject>("projects", PROJECTS_FILE);
      const owns = found.projectId && projects.some((p) => p.id === found.projectId && p.userId === userId);
      if (!owns) return null;
    }
    found.status = status;
    await writeJson(LEADS_FILE, leads);
    return found;
  });
}

export async function deleteLeadById(leadId: string, userId?: string): Promise<boolean> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      if (userId) {
        const existing = await prisma.lead.findFirst({
          where: { id: leadId, project: { userId } },
        });
        if (!existing) return false;
      }
      await prisma.lead.delete({ where: { id: leadId } });
      return true;
    } catch {
      return false;
    }
  }
  return serialize(async () => {
    const leads = await getLeads();
    const idx = leads.findIndex((l) => l.id === leadId);
    if (idx === -1) return false;
    if (userId) {
      const target = leads[idx];
      const projects = await loadList<StoredProject>("projects", PROJECTS_FILE);
      const owns = target.projectId && projects.some((p) => p.id === target.projectId && p.userId === userId);
      if (!owns) return false;
    }
    leads.splice(idx, 1);
    mem.leads = leads;
    await writeJson(LEADS_FILE, leads);
    return true;
  });
}
