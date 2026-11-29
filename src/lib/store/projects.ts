import crypto from "crypto";
import { IndustryType } from "../types";
import {
  BlockDocumentV2,
  INDUSTRY_PRESETS,
  TemplateBlockConfig,
  extractV1FromV2,
  isBlockDocumentV2,
  migrateConfigV1ToV2,
  normalizeBlockDocument,
  normalizeConfig,
} from "../blocks/template-engine";
import { isHarnessEnabled, renderHtmlViaHarness } from "../harness-client";
import { getPrisma } from "../db";
import {
  PROJECTS_FILE,
  SITE_FILE,
  SiteState,
  StoredProject,
  StoredVersion,
  VERSIONS_FILE,
  loadList,
  mem,
  readJson,
  serialize,
  writeJson,
} from "./shared";

function serializeProjectThemeConfig(
  config: TemplateBlockConfig,
  blockDoc?: BlockDocumentV2
): Record<string, any> {
  return {
    ...config,
    ...(blockDoc ? { _v2: blockDoc } : {}),
  };
}

function hydrateProjectConfigs(
  rawThemeConfig: unknown,
  industry: IndustryType
): { config: TemplateBlockConfig; blockDoc: BlockDocumentV2 } {
  const base = INDUSTRY_PRESETS[industry] || INDUSTRY_PRESETS.spa;
  const rawObj = (rawThemeConfig && typeof rawThemeConfig === "object" ? rawThemeConfig : {}) as Record<string, any>;
  if (isBlockDocumentV2(rawObj._v2)) {
    const blockDoc = normalizeBlockDocument(rawObj._v2, base, industry);
    return { config: extractV1FromV2(blockDoc, base), blockDoc };
  }
  if (isBlockDocumentV2(rawObj)) {
    const blockDoc = normalizeBlockDocument(rawObj, base, industry);
    return { config: extractV1FromV2(blockDoc, base), blockDoc };
  }
  const config = normalizeConfig(rawThemeConfig, base);
  const blockDoc = migrateConfigV1ToV2(config, industry);
  return { config, blockDoc };
}

function mapPrismaProject(r: {
  id: string;
  userId: string | null;
  name: string;
  industry: string;
  themeConfig: unknown;
  version: number;
  source: string;
  customDomain: string | null;
  domainVerifyCode: string | null;
  domainStatus: string;
  subdomain: string | null;
  createdAt: Date;
  updatedAt: Date;
}): StoredProject {
  const industry = (r.industry as IndustryType) || "spa";
  const { config, blockDoc } = hydrateProjectConfigs(r.themeConfig, industry);
  return {
    id: r.id,
    projectId: r.id,
    userId: r.userId || "demo",
    name: r.name,
    industry,
    config,
    blockDoc,
    version: r.version,
    source: (r.source as SiteState["source"]) || "studio",
    customDomain: r.customDomain || undefined,
    domainVerifyCode: r.domainVerifyCode || undefined,
    domainStatus: (r.domainStatus as SiteState["domainStatus"]) || "pending",
    publishedSlug: r.subdomain || undefined,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export async function listProjects(userId?: string): Promise<StoredProject[]> {
  const prisma = getPrisma();
  if (prisma) {
    const rows = await prisma.project.findMany({
      where: userId ? { userId } : undefined,
      orderBy: { updatedAt: "desc" },
    });
    return rows.map(mapPrismaProject);
  }

  const projects = await loadList<StoredProject>("projects", PROJECTS_FILE);
  if (projects.length === 0 && !userId) {
    const legacy = await readJson<SiteState>(SITE_FILE);
    const defaultCfg = legacy?.config || INDUSTRY_PRESETS.spa;
    const defaultInd = legacy?.industry || "spa";
    const defaultDoc = legacy?.blockDoc || migrateConfigV1ToV2(defaultCfg, defaultInd);
    const initial: StoredProject = {
      id: "proj_default",
      projectId: "proj_default",
      userId: "usr_demo",
      name: defaultCfg.brandName || "Viện Thẩm Mỹ Ban Mai",
      industry: defaultInd,
      config: defaultCfg,
      blockDoc: defaultDoc,
      version: legacy?.version || 1,
      source: legacy?.source || "studio",
      createdAt: legacy?.updatedAt || new Date().toISOString(),
      updatedAt: legacy?.updatedAt || new Date().toISOString(),
    };
    projects.push(initial);
    await writeJson(PROJECTS_FILE, projects);
  }
  const hydrated = projects.map((p) => {
    if (p.blockDoc && isBlockDocumentV2(p.blockDoc)) return p;
    return { ...p, blockDoc: migrateConfigV1ToV2(p.config, p.industry || "spa") };
  });
  if (!userId) return hydrated;
  return hydrated.filter((p) => p.userId === userId);
}

export async function getProjectById(projectId: string, userId?: string): Promise<StoredProject | null> {
  const prisma = getPrisma();
  if (prisma) {
    const r = await prisma.project.findUnique({ where: { id: projectId } });
    if (!r) return null;
    if (userId && r.userId !== userId) return null;
    return mapPrismaProject(r);
  }
  const all = await loadList<StoredProject>("projects", PROJECTS_FILE);
  const p = all.find((x) => x.id === projectId);
  if (!p) return null;
  if (userId && p.userId !== userId) return null;
  if (!p.blockDoc || !isBlockDocumentV2(p.blockDoc)) {
    return { ...p, blockDoc: migrateConfigV1ToV2(p.config, p.industry || "spa") };
  }
  return p;
}

export async function ensureDefaultProject(userId: string): Promise<StoredProject> {
  const existing = await listProjects(userId);
  if (existing.length > 0) return existing[0];
  return createProject({
    userId,
    name: INDUSTRY_PRESETS.spa.brandName,
    industry: "spa",
    config: INDUSTRY_PRESETS.spa,
  });
}

export async function createProject(input: {
  userId: string;
  name: string;
  industry: IndustryType;
  config?: TemplateBlockConfig;
  blockDoc?: BlockDocumentV2;
}): Promise<StoredProject> {
  const baseCfg = INDUSTRY_PRESETS[input.industry || "spa"] || INDUSTRY_PRESETS.spa;
  const blockDoc = input.blockDoc
    ? normalizeBlockDocument(input.blockDoc, baseCfg, input.industry)
    : migrateConfigV1ToV2(
        input.config || {
          ...baseCfg,
          brandName: input.name.trim() || baseCfg.brandName,
        },
        input.industry
      );
  const cfg = input.config || extractV1FromV2(blockDoc, baseCfg);
  const now = new Date().toISOString();
  const prisma = getPrisma();
  if (prisma) {
    const created = await prisma.project.create({
      data: {
        userId: input.userId,
        name: input.name.trim() || cfg.brandName,
        industry: input.industry,
        themeConfig: serializeProjectThemeConfig(cfg, blockDoc),
        version: 1,
        source: "studio",
        domainVerifyCode: `p2s-verify-${crypto.randomBytes(6).toString("hex")}`,
      },
    });
    const proj = mapPrismaProject(created);
    await recordProjectVersion(proj, "Khởi tạo dự án");
    return proj;
  }

  const createdProj = await serialize(async () => {
    const projects = await loadList<StoredProject>("projects", PROJECTS_FILE);
    const id = `proj_${crypto.randomBytes(5).toString("hex")}`;
    const proj: StoredProject = {
      id,
      projectId: id,
      userId: input.userId,
      name: input.name.trim() || cfg.brandName,
      industry: input.industry,
      config: cfg,
      blockDoc,
      version: 1,
      source: "studio",
      domainVerifyCode: `p2s-verify-${crypto.randomBytes(6).toString("hex")}`,
      domainStatus: "pending",
      createdAt: now,
      updatedAt: now,
    };
    projects.unshift(proj);
    await writeJson(PROJECTS_FILE, projects);
    return proj;
  });
  await recordProjectVersion(createdProj, "Khởi tạo dự án");
  return createdProj;
}

export async function duplicateProject(sourceId: string, userId: string): Promise<StoredProject | null> {
  const source = await getProjectById(sourceId, userId);
  if (!source) return null;
  const clonedDoc: BlockDocumentV2 = JSON.parse(JSON.stringify(source.blockDoc || migrateConfigV1ToV2(source.config, source.industry)));
  if (clonedDoc.marketing) {
    delete clonedDoc.marketing.customSlug;
  }
  const clonedCfg: TemplateBlockConfig = JSON.parse(JSON.stringify(source.config));
  return createProject({
    userId,
    name: `${source.name} (Bản sao)`.slice(0, 80),
    industry: source.industry,
    config: clonedCfg,
    blockDoc: clonedDoc,
  });
}

export async function renameProject(projectId: string, name: string, userId?: string): Promise<StoredProject | null> {
  const cleanName = name.trim().slice(0, 80);
  if (!cleanName) return null;
  const prisma = getPrisma();
  if (prisma) {
    const cur = await getProjectById(projectId, userId);
    if (!cur) return null;
    const nextCfg = { ...cur.config, brandName: cleanName };
    const updated = await prisma.project.update({
      where: { id: projectId },
      data: { name: cleanName, themeConfig: nextCfg as unknown as Record<string, any> },
    });
    return { ...cur, name: updated.name, config: nextCfg, updatedAt: updated.updatedAt.toISOString() };
  }
  return serialize(async () => {
    const projects = await loadList<StoredProject>("projects", PROJECTS_FILE);
    const idx = projects.findIndex((p) => p.id === projectId && (!userId || p.userId === userId));
    if (idx === -1) return null;
    projects[idx].name = cleanName;
    projects[idx].config = { ...projects[idx].config, brandName: cleanName };
    projects[idx].updatedAt = new Date().toISOString();
    await writeJson(PROJECTS_FILE, projects);
    return projects[idx];
  });
}

export async function deleteProject(projectId: string, userId?: string): Promise<boolean> {
  const prisma = getPrisma();
  if (prisma) {
    const cur = await getProjectById(projectId, userId);
    if (!cur) return false;
    await prisma.project.delete({ where: { id: projectId } });
    return true;
  }
  return serialize(async () => {
    const projects = await loadList<StoredProject>("projects", PROJECTS_FILE);
    const idx = projects.findIndex((p) => p.id === projectId && (!userId || p.userId === userId));
    if (idx === -1) return false;
    projects.splice(idx, 1);
    await writeJson(PROJECTS_FILE, projects);
    return true;
  });
}

async function recordProjectVersion(project: StoredProject, promptHistory?: string): Promise<void> {
  const doc = project.blockDoc || migrateConfigV1ToV2(project.config, project.industry);
  const html = isHarnessEnabled()
    ? await renderHtmlViaHarness(project.userId || "system", doc, { disablePixels: true }).catch(() => "")
    : "";
  const snapshotJson = serializeProjectThemeConfig(project.config, doc);
  const now = new Date();
  const prisma = getPrisma();
  if (prisma) {
    const latest = await prisma.projectVersion.findFirst({
      where: { projectId: project.id },
      orderBy: { versionNumber: "desc" },
    });
    if (
      latest &&
      latest.source === project.source &&
      now.getTime() - latest.createdAt.getTime() < 10_000 &&
      !promptHistory
    ) {
      await prisma.projectVersion.update({
        where: { id: latest.id },
        data: {
          configSnapshot: snapshotJson,
          htmlSnapshot: html,
          createdAt: now,
        },
      });
      return;
    }
    const nextVer = (latest?.versionNumber ?? 0) + 1;
    await prisma.projectVersion.create({
      data: {
        projectId: project.id,
        versionNumber: nextVer,
        source: project.source,
        promptHistory: promptHistory || null,
        configSnapshot: snapshotJson,
        htmlSnapshot: html,
      },
    });
    const all = await prisma.projectVersion.findMany({
      where: { projectId: project.id },
      orderBy: { versionNumber: "desc" },
      skip: 50,
      select: { id: true },
    });
    if (all.length > 0) {
      await prisma.projectVersion.deleteMany({ where: { id: { in: all.map((a) => a.id) } } });
    }
    return;
  }

  await serialize(async () => {
    const versions = await loadList<StoredVersion>("versions", VERSIONS_FILE);
    const projVers = versions.filter((v) => v.projectId === project.id).sort((a, b) => b.versionNumber - a.versionNumber);
    const latest = projVers[0];
    if (
      latest &&
      latest.source === project.source &&
      now.getTime() - new Date(latest.createdAt).getTime() < 10_000 &&
      !promptHistory
    ) {
      latest.configSnapshot = project.config;
      latest.blockDocSnapshot = doc;
      latest.htmlSnapshot = html;
      latest.createdAt = now.toISOString();
      await writeJson(VERSIONS_FILE, versions);
      return;
    }
    const nextVer = (latest?.versionNumber ?? 0) + 1;
    versions.unshift({
      id: `ver_${crypto.randomBytes(5).toString("hex")}`,
      projectId: project.id,
      versionNumber: nextVer,
      source: project.source,
      promptHistory,
      configSnapshot: project.config,
      blockDocSnapshot: doc,
      htmlSnapshot: html,
      createdAt: now.toISOString(),
    });
    let count = 0;
    const trimmed = versions.filter((v) => {
      if (v.projectId !== project.id) return true;
      count += 1;
      return count <= 50;
    });
    mem.versions = trimmed;
    await writeJson(VERSIONS_FILE, trimmed);
  });
}

export async function listProjectVersions(projectId: string, userId?: string): Promise<StoredVersion[]> {
  if (userId) {
    const proj = await getProjectById(projectId, userId);
    if (!proj) return [];
  }
  const prisma = getPrisma();
  if (prisma) {
    const rows = await prisma.projectVersion.findMany({
      where: { projectId },
      orderBy: { versionNumber: "desc" },
      take: 50,
    });
    return rows.map((r) => {
      const { config, blockDoc } = hydrateProjectConfigs(r.configSnapshot, "spa");
      return {
        id: r.id,
        projectId: r.projectId,
        versionNumber: r.versionNumber,
        source: (r.source as StoredVersion["source"]) || "studio",
        promptHistory: r.promptHistory || undefined,
        configSnapshot: config,
        blockDocSnapshot: blockDoc,
        htmlSnapshot: r.htmlSnapshot,
        createdAt: r.createdAt.toISOString(),
      };
    });
  }
  const versions = await loadList<StoredVersion>("versions", VERSIONS_FILE);
  return versions.filter((v) => v.projectId === projectId).sort((a, b) => b.versionNumber - a.versionNumber);
}

export async function restoreProjectVersion(projectId: string, versionId: string, userId?: string): Promise<SiteState | null> {
  const proj = await getProjectById(projectId, userId);
  if (!proj) return null;
  const versions = await listProjectVersions(projectId);
  const target = versions.find((v) => v.id === versionId);
  if (!target) return null;
  return setSite(target.configSnapshot, proj.industry, "studio", {
    projectId,
    userId,
    promptHistory: `Khôi phục phiên bản #${target.versionNumber}`,
    blockDoc: target.blockDocSnapshot,
  });
}

export async function getSite(projectId?: string, userId?: string): Promise<SiteState | null> {
  if (projectId) {
    const proj = await getProjectById(projectId, userId);
    if (proj) return proj;
    if (userId) return null;
  }
  const projects = await listProjects(userId);
  if (projects.length > 0) return projects[0];
  if (!userId) {
    if (mem.site) return mem.site;
    mem.site = await readJson<SiteState>(SITE_FILE);
    return mem.site;
  }
  return null;
}

export async function setSite(
  config: TemplateBlockConfig,
  industry: IndustryType,
  source: SiteState["source"],
  opts?: { projectId?: string; userId?: string; promptHistory?: string; blockDoc?: BlockDocumentV2 }
): Promise<SiteState> {
  const baseCfg = INDUSTRY_PRESETS[industry] || INDUSTRY_PRESETS.spa;
  const nextDoc = opts?.blockDoc
    ? normalizeBlockDocument(opts.blockDoc, baseCfg, industry)
    : migrateConfigV1ToV2(config, industry);
  const nextCfg = opts?.blockDoc ? extractV1FromV2(nextDoc, baseCfg) : config;

  const prisma = getPrisma();
  if (prisma) {
    let target = opts?.projectId ? await getProjectById(opts.projectId, opts.userId) : (await listProjects(opts?.userId))[0];
    if (!target) {
      target = await createProject({
        userId: opts?.userId || "usr_demo",
        name: nextCfg.brandName || "Dự án mới",
        industry,
        config: nextCfg,
        blockDoc: nextDoc,
      });
    }
    const nextVersion = (target.version || 0) + 1;
    const updated = await prisma.project.update({
      where: { id: target.id },
      data: {
        name: nextCfg.brandName || target.name,
        industry,
        themeConfig: serializeProjectThemeConfig(nextCfg, nextDoc),
        version: nextVersion,
        source,
      },
    });
    const proj: StoredProject = {
      ...target,
      name: updated.name,
      industry,
      config: nextCfg,
      blockDoc: nextDoc,
      version: nextVersion,
      source,
      updatedAt: updated.updatedAt.toISOString(),
    };
    await recordProjectVersion(proj, opts?.promptHistory);
    return proj;
  }

  let savedProj: StoredProject | null = null;
  let needCreate = false;
  await serialize(async () => {
    const projects = await loadList<StoredProject>("projects", PROJECTS_FILE);
    const idx = opts?.projectId
      ? projects.findIndex((p) => p.id === opts.projectId && (!opts.userId || p.userId === opts.userId))
      : opts?.userId
      ? projects.findIndex((p) => p.userId === opts.userId)
      : 0;
    if (idx === -1 || projects.length === 0) {
      needCreate = true;
      return;
    }
    const prev = projects[idx];
    const next: StoredProject = {
      ...prev,
      name: nextCfg.brandName || prev.name,
      config: nextCfg,
      blockDoc: nextDoc,
      industry,
      source,
      version: (prev.version ?? 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    projects[idx] = next;
    mem.site = next;
    await writeJson(PROJECTS_FILE, projects);
    await writeJson(SITE_FILE, next);
    savedProj = next;
  });

  if (needCreate || !savedProj) {
    const created = await createProject({
      userId: opts?.userId || "usr_demo",
      name: nextCfg.brandName || "Dự án mới",
      industry,
      config: nextCfg,
      blockDoc: nextDoc,
    });
    mem.site = created;
    await writeJson(SITE_FILE, created);
    return created;
  }
  await recordProjectVersion(savedProj, opts?.promptHistory);
  return savedProj;
}

export async function findCustomDomainOwner(
  domain: string,
  excludeProjectId?: string
): Promise<{ projectId: string; name: string; userId: string | null; ownerEmail?: string | null } | null> {
  const clean = domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!clean) return null;
  const prisma = getPrisma();
  if (prisma) {
    const existing = await prisma.project.findFirst({
      where: {
        customDomain: clean,
        ...(excludeProjectId ? { id: { not: excludeProjectId } } : {}),
      },
      select: { id: true, name: true, userId: true, user: { select: { email: true } } },
    });
    if (!existing) return null;
    return {
      projectId: existing.id,
      name: existing.name,
      userId: existing.userId,
      ownerEmail: existing.user?.email || null,
    };
  }
  const projects = await loadList<StoredProject>("projects", PROJECTS_FILE);
  const hit = projects.find((p) => p.customDomain?.toLowerCase() === clean && p.id !== excludeProjectId);
  if (!hit) return null;
  return { projectId: hit.id, name: hit.name, userId: hit.userId };
}

export async function isCustomDomainTaken(domain: string, excludeProjectId?: string): Promise<boolean> {
  return Boolean(await findCustomDomainOwner(domain, excludeProjectId));
}

export async function updateProjectCustomDomain(
  projectId: string,
  customDomain: string,
  domainStatus: "pending" | "verified" | "active",
  userId?: string
): Promise<StoredProject | null> {
  const clean = customDomain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const prisma = getPrisma();
  if (prisma) {
    const cur = await getProjectById(projectId, userId);
    if (!cur) return null;
    await prisma.project.update({
      where: { id: projectId },
      data: { customDomain: clean || null, domainStatus },
    });
    return { ...cur, customDomain: clean || undefined, domainStatus };
  }
  return serialize(async () => {
    const projects = await loadList<StoredProject>("projects", PROJECTS_FILE);
    const p = projects.find((x) => x.id === projectId && (!userId || x.userId === userId));
    if (!p) return null;
    p.customDomain = clean || undefined;
    p.domainStatus = domainStatus;
    p.updatedAt = new Date().toISOString();
    await writeJson(PROJECTS_FILE, projects);
    return p;
  });
}
