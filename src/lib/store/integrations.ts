import crypto from "crypto";
import { getPrisma } from "../db";
import { INTEGRATIONS_FILE, StoredIntegration, loadList, serialize, writeJson } from "./shared";

export async function getProjectIntegration(
  projectId: string,
  type: "telegram" | "email" | "webhook"
): Promise<StoredIntegration | null> {
  const prisma = getPrisma();
  if (prisma) {
    const r = await prisma.integration.findUnique({
      where: { projectId_type: { projectId, type } },
    });
    if (!r) return null;
    return {
      id: r.id,
      projectId: r.projectId,
      type: r.type as StoredIntegration["type"],
      config: (r.config as Record<string, any>) || {},
      isActive: r.isActive,
      updatedAt: r.updatedAt.toISOString(),
    };
  }
  const list = await loadList<StoredIntegration>("integrations", INTEGRATIONS_FILE);
  return list.find((i) => i.projectId === projectId && i.type === type) || null;
}

export async function getProjectIntegrations(projectId: string): Promise<StoredIntegration[]> {
  const prisma = getPrisma();
  if (prisma) {
    const rows = await prisma.integration.findMany({ where: { projectId } });
    return rows.map((r) => ({
      id: r.id,
      projectId: r.projectId,
      type: r.type as StoredIntegration["type"],
      config: (r.config as Record<string, any>) || {},
      isActive: r.isActive,
      updatedAt: r.updatedAt.toISOString(),
    }));
  }
  const list = await loadList<StoredIntegration>("integrations", INTEGRATIONS_FILE);
  return list.filter((i) => i.projectId === projectId);
}

export async function saveProjectIntegration(
  projectId: string,
  type: "telegram" | "email" | "webhook",
  config: Record<string, any>,
  isActive = true
): Promise<StoredIntegration> {
  const prisma = getPrisma();
  if (prisma) {
    const r = await prisma.integration.upsert({
      where: { projectId_type: { projectId, type } },
      update: { config, isActive },
      create: { projectId, type, config, isActive },
    });
    return {
      id: r.id,
      projectId: r.projectId,
      type: r.type as StoredIntegration["type"],
      config: (r.config as Record<string, any>) || {},
      isActive: r.isActive,
      updatedAt: r.updatedAt.toISOString(),
    };
  }
  return serialize(async () => {
    const list = await loadList<StoredIntegration>("integrations", INTEGRATIONS_FILE);
    let item = list.find((i) => i.projectId === projectId && i.type === type);
    if (!item) {
      item = {
        id: `int_${crypto.randomBytes(5).toString("hex")}`,
        projectId,
        type,
        config,
        isActive,
        updatedAt: new Date().toISOString(),
      };
      list.push(item);
    } else {
      item.config = config;
      item.isActive = isActive;
      item.updatedAt = new Date().toISOString();
    }
    await writeJson(INTEGRATIONS_FILE, list);
    return item;
  });
}
