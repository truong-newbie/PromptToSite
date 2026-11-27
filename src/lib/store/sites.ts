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

const SLUG_RE = /^[a-f0-9]{8}$/;
export const newSlug = () => crypto.randomBytes(4).toString("hex");

export function resolvePublishSlug(currentSlug: string | undefined, createNewUrl: boolean): { slug: string; updatedExisting: boolean } {
  if (!createNewUrl && currentSlug && SLUG_RE.test(currentSlug)) {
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

export async function deletePublished(slug: string, projectId?: string): Promise<void> {
  mem.published.delete(slug);
  await fs.unlink(path.join(SITES_DIR, `${slug}.json`)).catch(() => {});
  const prisma = getPrisma();
  if (prisma) {
    await prisma.publishedSite.deleteMany({
      where: { slug, ...(projectId ? { projectId } : {}) },
    });
  }
}

export async function getPublished(slug: string): Promise<PublishedSite | null> {
  if (!SLUG_RE.test(slug)) return null;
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

export async function getPublishedByCustomDomain(domain: string): Promise<PublishedSite | null> {
  const clean = domain.trim().toLowerCase().replace(/:\d+$/, "");
  const prisma = getPrisma();
  if (prisma) {
    const project = await prisma.project.findFirst({
      where: {
        customDomain: clean,
        domainStatus: { in: ["verified", "active"] },
        subdomain: { not: null },
      },
    });
    if (project?.subdomain) return getPublished(project.subdomain);
    return null;
  }
  const projects = await listProjects();
  const matched = projects.find(
    (p) =>
      p.customDomain?.toLowerCase() === clean &&
      (p.domainStatus === "verified" || p.domainStatus === "active") &&
      p.publishedSlug
  );
  if (matched?.publishedSlug) {
    return getPublished(matched.publishedSlug);
  }
  return null;
}
