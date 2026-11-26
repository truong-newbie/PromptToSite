import crypto from "crypto";
import { ApiTokenItem } from "../types";
import { getPrisma } from "../db";
import { StoredToken, TOKENS_FILE, loadList, serialize, writeJson } from "./shared";

export function hashApiToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export async function listApiTokens(userId: string): Promise<ApiTokenItem[]> {
  const prisma = getPrisma();
  if (prisma) {
    const rows = await prisma.apiToken.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      tokenHint: r.tokenHint,
      lastUsedAt: r.lastUsedAt?.toISOString() || null,
      createdAt: r.createdAt.toISOString(),
      revokedAt: r.revokedAt?.toISOString() || null,
    }));
  }
  const tokens = await loadList<StoredToken>("tokens", TOKENS_FILE);
  return tokens
    .filter((t) => t.userId === userId)
    .map(({ tokenHash: _h, userId: _u, ...rest }) => rest);
}

export async function createApiToken(userId: string, name: string): Promise<{ token: string; item: ApiTokenItem }> {
  const raw = `p2s_${crypto.randomBytes(16).toString("hex")}`;
  const tokenHash = hashApiToken(raw);
  const tokenHint = `${raw.slice(0, 8)}…${raw.slice(-4)}`;
  const cleanName = name.trim().slice(0, 60) || "Claude Desktop Token";

  const prisma = getPrisma();
  if (prisma) {
    const created = await prisma.apiToken.create({
      data: { userId, name: cleanName, tokenHash, tokenHint },
    });
    return {
      token: raw,
      item: {
        id: created.id,
        name: created.name,
        tokenHint: created.tokenHint,
        lastUsedAt: null,
        createdAt: created.createdAt.toISOString(),
        revokedAt: null,
      },
    };
  }
  return serialize(async () => {
    const tokens = await loadList<StoredToken>("tokens", TOKENS_FILE);
    const item: StoredToken = {
      id: `tok_${crypto.randomBytes(5).toString("hex")}`,
      userId,
      name: cleanName,
      tokenHash,
      tokenHint,
      lastUsedAt: null,
      createdAt: new Date().toISOString(),
      revokedAt: null,
    };
    tokens.unshift(item);
    await writeJson(TOKENS_FILE, tokens);
    const { tokenHash: _h, userId: _u, ...pub } = item;
    return { token: raw, item: pub };
  });
}

export async function revokeApiToken(tokenId: string, userId: string): Promise<boolean> {
  const now = new Date();
  const prisma = getPrisma();
  if (prisma) {
    const res = await prisma.apiToken.updateMany({
      where: { id: tokenId, userId },
      data: { revokedAt: now },
    });
    return res.count > 0;
  }
  return serialize(async () => {
    const tokens = await loadList<StoredToken>("tokens", TOKENS_FILE);
    const found = tokens.find((t) => t.id === tokenId && t.userId === userId);
    if (!found) return false;
    found.revokedAt = now.toISOString();
    await writeJson(TOKENS_FILE, tokens);
    return true;
  });
}

export async function verifyApiToken(rawToken: string): Promise<{ userId: string; tokenId: string } | null> {
  if (!rawToken || !rawToken.startsWith("p2s_")) return null;
  const tokenHash = hashApiToken(rawToken.trim());
  const prisma = getPrisma();
  if (prisma) {
    const found = await prisma.apiToken.findUnique({ where: { tokenHash } });
    if (!found || found.revokedAt) return null;
    await prisma.apiToken.update({ where: { id: found.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
    return { userId: found.userId, tokenId: found.id };
  }
  const tokens = await loadList<StoredToken>("tokens", TOKENS_FILE);
  const found = tokens.find((t) => t.tokenHash === tokenHash && !t.revokedAt);
  if (!found) return null;
  found.lastUsedAt = new Date().toISOString();
  await writeJson(TOKENS_FILE, tokens).catch(() => undefined);
  return { userId: found.userId, tokenId: found.id };
}
