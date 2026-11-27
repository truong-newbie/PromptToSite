import crypto from "crypto";
import { LeadAttribution, LeadPaymentInfo, LeadStatus, LeadSubmission } from "../types";

function extractPayment(data: unknown): LeadPaymentInfo | undefined {
  if (!data || typeof data !== "object") return undefined;
  const raw = (data as Record<string, any>).payment;
  if (!raw || typeof raw !== "object" || typeof raw.token !== "string" || !raw.token.trim()) return undefined;
  const amount = Number(raw.amount);
  if (!Number.isFinite(amount) || amount <= 0) return undefined;
  return {
    token: raw.token.trim(),
    amount: Math.round(amount),
    memo: String(raw.memo || "").slice(0, 60),
    status: raw.status === "paid" ? "paid" : "pending",
    provider: "vietqr_static",
    createdAt: String(raw.createdAt || ""),
    ...(typeof raw.paidAt === "string" && raw.paidAt ? { paidAt: raw.paidAt } : {}),
  };
}

function extractLeadExtras(data: unknown): { email?: string; staffNote?: string; followUpAt?: string; payment?: LeadPaymentInfo } {
  if (!data || typeof data !== "object") return {};
  const d = data as Record<string, any>;
  const payment = extractPayment(data);
  return {
    ...(typeof d.email === "string" && d.email.trim() ? { email: d.email.trim().slice(0, 120) } : {}),
    ...(typeof d.staffNote === "string" && d.staffNote.trim() ? { staffNote: d.staffNote.trim().slice(0, 500) } : {}),
    ...(typeof d.followUpAt === "string" && d.followUpAt.trim() ? { followUpAt: d.followUpAt.trim().slice(0, 40) } : {}),
    ...(payment ? { payment } : {}),
  };
}

function extractAttribution(data: unknown): LeadAttribution | undefined {
  if (!data || typeof data !== "object") return undefined;
  const raw = (data as Record<string, any>).attribution;
  if (!raw || typeof raw !== "object") return undefined;
  const pick = (k: keyof LeadAttribution, max = 100) =>
    typeof raw[k] === "string" && raw[k].trim() ? raw[k].trim().slice(0, max) : undefined;
  const out: LeadAttribution = {
    ...(pick("utmSource") ? { utmSource: pick("utmSource") } : {}),
    ...(pick("utmMedium") ? { utmMedium: pick("utmMedium") } : {}),
    ...(pick("utmCampaign") ? { utmCampaign: pick("utmCampaign") } : {}),
    ...(pick("utmContent") ? { utmContent: pick("utmContent") } : {}),
    ...(pick("utmTerm") ? { utmTerm: pick("utmTerm") } : {}),
    ...(pick("referrer", 200) ? { referrer: pick("referrer", 200) } : {}),
    ...(pick("selectedPackage") ? { selectedPackage: pick("selectedPackage") } : {}),
    ...(raw.abVariant === "A" || raw.abVariant === "B" ? { abVariant: raw.abVariant } : {}),
  };
  return Object.keys(out).length > 0 ? out : undefined;
}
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
      ...extractLeadExtras(r.data),
      attribution: extractAttribution(r.data),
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
          data: {
            fullName: input.fullName,
            phone: input.phone,
            note: input.note ?? null,
            ...(input.email ? { email: input.email } : {}),
            ...(input.staffNote ? { staffNote: input.staffNote } : {}),
            ...(input.followUpAt ? { followUpAt: input.followUpAt } : {}),
            ...(input.attribution ? { attribution: { ...input.attribution } as Record<string, string> } : {}),
          },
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
        ...extractLeadExtras(created.data),
        attribution: extractAttribution(created.data),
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
      ...(input.email ? { email: input.email } : {}),
      note: input.note,
      ...(input.staffNote ? { staffNote: input.staffNote } : {}),
      ...(input.followUpAt ? { followUpAt: input.followUpAt } : {}),
      status: input.status || "new",
      consentAt: input.consentAt || now.toISOString(),
      submittedAt,
      createdAt: now.toISOString(),
      monthlySeq: maxSeq + 1,
      ...(input.attribution ? { attribution: input.attribution } : {}),
    };
    leads.unshift(lead);
    mem.leads = leads;
    await writeJson(LEADS_FILE, leads);
    return lead;
  });
}

export async function updateLeadStatus(leadId: string, status: LeadStatus, userId?: string): Promise<LeadSubmission | null> {
  return updateLeadDetails(leadId, { status }, userId);
}

export async function updateLeadDetails(
  leadId: string,
  patch: {
    status?: LeadStatus;
    staffNote?: string | null;
    followUpAt?: string | null;
    payment?: LeadPaymentInfo | null;
  },
  userId?: string
): Promise<LeadSubmission | null> {
  const prisma = getPrisma();
  if (prisma) {
    try {
      const existing = await prisma.lead.findFirst({
        where: userId ? { id: leadId, project: { userId } } : { id: leadId },
      });
      if (!existing) return null;
      const prevData = existing.data && typeof existing.data === "object" ? { ...(existing.data as Record<string, any>) } : {};
      if (patch.staffNote !== undefined) {
        if (patch.staffNote) prevData.staffNote = patch.staffNote;
        else delete prevData.staffNote;
      }
      if (patch.followUpAt !== undefined) {
        if (patch.followUpAt) prevData.followUpAt = patch.followUpAt;
        else delete prevData.followUpAt;
      }
      if (patch.payment !== undefined) {
        if (patch.payment) prevData.payment = patch.payment;
        else delete prevData.payment;
      }
      const r = await prisma.lead.update({
        where: { id: leadId },
        data: {
          ...(patch.status ? { status: patch.status } : {}),
          data: prevData,
        },
      });
      return {
        id: r.id,
        projectId: r.projectId || undefined,
        projectName: r.projectName || undefined,
        siteSlug: r.siteSlug || undefined,
        fullName: r.fullName,
        phone: r.phone,
        note: r.note || undefined,
        status: r.status as LeadStatus,
        consentAt: r.consentAt?.toISOString(),
        submittedAt: r.submittedAt,
        createdAt: r.createdAt.toISOString(),
        monthlySeq: r.monthlySeq,
        ...extractLeadExtras(r.data),
        attribution: extractAttribution(r.data),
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
    if (patch.status) found.status = patch.status;
    if (patch.staffNote !== undefined) found.staffNote = patch.staffNote || undefined;
    if (patch.followUpAt !== undefined) found.followUpAt = patch.followUpAt || undefined;
    if (patch.payment !== undefined) found.payment = patch.payment || undefined;
    await writeJson(LEADS_FILE, leads);
    return found;
  });
}

export interface PublicLeadPaymentView {
  token: string;
  brandName: string;
  customerDisplayName: string;
  amount: number;
  memo: string;
  status: "pending" | "paid";
  paidAt?: string;
  bankId: string;
  accountNo: string;
  accountName: string;
}

export async function getLeadPaymentByToken(token: string): Promise<PublicLeadPaymentView | null> {
  const clean = token.trim();
  if (!/^[a-f0-9]{16,64}$/i.test(clean)) return null;

  const prisma = getPrisma();
  if (prisma) {
    const rows = await prisma.lead.findMany({
      where: { data: { path: ["payment", "token"], equals: clean } },
      take: 1,
      include: { project: { select: { id: true, name: true, integrations: { where: { type: "vietqr" } } } } },
    });
    const r = rows[0];
    if (!r) return null;
    const payment = extractPayment(r.data);
    if (!payment) return null;
    const vq = r.project?.integrations?.[0]?.config as Record<string, any> | undefined;
    const bankId = String(vq?.bankId || "").trim();
    const accountNo = String(vq?.accountNo || "").trim();
    const accountName = String(vq?.accountName || "").trim();
    if (!bankId || !accountNo) return null;
    const firstName = r.fullName.trim().split(/\s+/).slice(-2).join(" ");
    return {
      token: payment.token,
      brandName: r.projectName || r.project?.name || "PromptToSite",
      customerDisplayName: firstName || "Quý khách",
      amount: payment.amount,
      memo: payment.memo,
      status: payment.status,
      paidAt: payment.paidAt,
      bankId,
      accountNo,
      accountName,
    };
  }

  const leads = await getLeads();
  const found = leads.find((l) => l.payment?.token === clean);
  if (!found || !found.payment || !found.projectId) return null;
  const { getProjectIntegration } = await import("./integrations");
  const vq = await getProjectIntegration(found.projectId, "vietqr");
  const bankId = String(vq?.config?.bankId || "").trim();
  const accountNo = String(vq?.config?.accountNo || "").trim();
  const accountName = String(vq?.config?.accountName || "").trim();
  if (!bankId || !accountNo) return null;
  const firstName = found.fullName.trim().split(/\s+/).slice(-2).join(" ");
  return {
    token: found.payment.token,
    brandName: found.projectName || "PromptToSite",
    customerDisplayName: firstName || "Quý khách",
    amount: found.payment.amount,
    memo: found.payment.memo,
    status: found.payment.status,
    paidAt: found.payment.paidAt,
    bankId,
    accountNo,
    accountName,
  };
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
