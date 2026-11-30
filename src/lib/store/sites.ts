import crypto from "crypto";
import path from "path";
import fs from "fs/promises";
import { getPrisma } from "../db";
import {
  PROJECTS_FILE,
  PublishedSite,
  SITES_DIR,
  StoredProject,
  loadList,
  mem,
  readJson,
  writeJson,
} from "./shared";
import { listProjects } from "./projects";
import { isValidPublishSlug, slugifyCustomSlug } from "../marketing";

export const newSlug = () => crypto.randomBytes(4).toString("hex");

export function resolvePublishSlug(
  currentSlug: string | undefined,
  createNewUrl: boolean,
  requestedCustomSlug?: string
): { slug: string; updatedExisting: boolean } {
  const cleanedCustom = requestedCustomSlug ? slugifyCustomSlug(requestedCustomSlug) : "";
  if (cleanedCustom) {
    if (!isValidPublishSlug(cleanedCustom)) {
      throw new Error("Đường dẫn tùy chỉnh không hợp lệ (3–48 ký tự chữ thường, số, dấu gạch ngang, không trùng đường dẫn hệ thống).");
    }
    return { slug: cleanedCustom, updatedExisting: currentSlug === cleanedCustom };
  }
  if (!createNewUrl && currentSlug && isValidPublishSlug(currentSlug)) {
    return { slug: currentSlug, updatedExisting: true };
  }
  return { slug: newSlug(), updatedExisting: false };
}

export async function savePublished(site: PublishedSite): Promise<void> {
  const prisma = getPrisma();
  if (prisma) {
    const existing = await prisma.publishedSite.findUnique({ where: { slug: site.slug } });
    if (existing && existing.projectId && existing.projectId !== site.projectId) {
      throw new Error("Liên kết xuất bản đã thuộc về dự án khác.");
    }
    await prisma.publishedSite.upsert({
      where: { slug: site.slug },
      update: { html: site.html, brandName: site.brandName, projectId: site.projectId || null },
      create: { slug: site.slug, html: site.html, brandName: site.brandName, projectId: site.projectId || null },
    });
    if (site.projectId) {
      await prisma.project.updateMany({
        where: { id: site.projectId },
        data: { isPublished: true, subdomain: site.slug, publishedHtmlUrl: `/s/${site.slug}` },
      });
    }
  }

  mem.published.set(site.slug, site);
  await writeJson(path.join(SITES_DIR, `${site.slug}.json`), site);
  if (site.projectId) {
    const projects = await loadList<StoredProject>("projects", PROJECTS_FILE);
    const p = projects.find((x) => x.id === site.projectId);
    if (p) {
      p.publishedSlug = site.slug;
      await writeJson(PROJECTS_FILE, projects);
    }
  }
}

export async function isSlugTakenByAnotherProject(slug: string, projectId?: string): Promise<boolean> {
  const prisma = getPrisma();
  if (prisma) {
    const existing = await prisma.publishedSite.findUnique({ where: { slug }, select: { projectId: true } });
    return Boolean(existing && existing.projectId && existing.projectId !== projectId);
  }
  const existingMem = mem.published.get(slug) || (await readJson<PublishedSite>(path.join(SITES_DIR, `${slug}.json`)));
  return Boolean(existingMem && existingMem.projectId && existingMem.projectId !== projectId);
}

export async function deletePublished(slug: string, projectId?: string): Promise<boolean> {
  if (!isValidPublishSlug(slug)) return false;
  const existedInMem = mem.published.delete(slug);
  let existedOnDisk = false;
  try {
    await fs.unlink(path.join(SITES_DIR, `${slug}.json`));
    existedOnDisk = true;
  } catch {}

  const prisma = getPrisma();
  if (prisma) {
    const existing = await prisma.publishedSite.findUnique({
      where: { slug },
      select: { projectId: true },
    });
    const deleted = await prisma.publishedSite.deleteMany({
      where: { slug, ...(projectId ? { projectId } : {}) },
    });
    const targetProjectId = projectId || existing?.projectId || undefined;
    await prisma.project.updateMany({
      where: {
        OR: [{ subdomain: slug }, ...(targetProjectId ? [{ id: targetProjectId }] : [])],
      },
      data: { isPublished: false, publishedHtmlUrl: null },
    });
    return deleted.count > 0 || existedInMem || existedOnDisk;
  }

  const projects = await loadList<StoredProject>("projects", PROJECTS_FILE);
  let dirty = false;
  for (const p of projects) {
    if (p.publishedSlug === slug && (!projectId || p.id === projectId)) {
      delete p.publishedSlug;
      dirty = true;
    }
  }
  if (dirty) await writeJson(PROJECTS_FILE, projects);
  return existedInMem || existedOnDisk || dirty;
}

export async function getPublished(slug: string): Promise<PublishedSite | null> {
  if (!isValidPublishSlug(slug)) return null;
  const prisma = getPrisma();
  if (prisma) {
    const r = await prisma.publishedSite.findUnique({ where: { slug } });
    if (r) {
      const pub: PublishedSite = {
        slug: r.slug,
        projectId: r.projectId || undefined,
        html: r.html,
        brandName: r.brandName,
        createdAt: r.createdAt.toISOString(),
      };
      mem.published.set(slug, pub);
      return pub;
    }
    return null;
  }
  const cached = mem.published.get(slug);
  if (cached) return cached;
  const stored = await readJson<PublishedSite>(path.join(SITES_DIR, `${slug}.json`));
  if (stored) mem.published.set(slug, stored);
  return stored;
}

export async function inspectCustomDomainServe(domain: string): Promise<
  | { ok: true; site: PublishedSite }
  | { ok: false; reason: "no_db_on_prod" | "domain_not_attached" | "domain_not_verified" | "not_published"; domainStatus?: string }
> {
  const clean = domain.trim().toLowerCase().replace(/:\d+$/, "");
  const noWww = clean.replace(/^www\./, "");
  const candidates = clean === noWww ? [clean] : [clean, noWww];
  const prisma = getPrisma();
  if (prisma) {
    const project = await prisma.project.findFirst({
      where: { customDomain: { in: candidates } },
    });
    if (!project) return { ok: false, reason: "domain_not_attached" };
    if (project.domainStatus !== "verified" && project.domainStatus !== "active") {
      return { ok: false, reason: "domain_not_verified", domainStatus: project.domainStatus };
    }
    if (project.subdomain) {
      const site = await getPublished(project.subdomain);
      if (site) return { ok: true, site };
    }
    const fallback = await prisma.publishedSite.findFirst({
      where: { projectId: project.id },
      orderBy: { updatedAt: "desc" },
    });
    if (fallback) {
      return {
        ok: true,
        site: {
          slug: fallback.slug,
          projectId: fallback.projectId || undefined,
          html: fallback.html,
          brandName: fallback.brandName,
          createdAt: fallback.createdAt.toISOString(),
        },
      };
    }
    return { ok: false, reason: "not_published", domainStatus: project.domainStatus };
  }

  if (process.env.VERCEL === "1") {
    return { ok: false, reason: "no_db_on_prod" };
  }

  const projects = await listProjects();
  const project = projects.find((p) => p.customDomain && candidates.includes(p.customDomain.toLowerCase()));
  if (!project) return { ok: false, reason: "domain_not_attached" };
  if (project.domainStatus !== "verified" && project.domainStatus !== "active") {
    return { ok: false, reason: "domain_not_verified", domainStatus: project.domainStatus };
  }
  if (project.publishedSlug) {
    const site = await getPublished(project.publishedSlug);
    if (site) return { ok: true, site };
  }
  return { ok: false, reason: "not_published", domainStatus: project.domainStatus };
}

export async function getPublishedByCustomDomain(domain: string): Promise<PublishedSite | null> {
  const res = await inspectCustomDomainServe(domain);
  return res.ok ? res.site : null;
}
