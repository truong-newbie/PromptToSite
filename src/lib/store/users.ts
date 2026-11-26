import crypto from "crypto";
import { getPrisma } from "../db";
import {
  MAGIC_LINKS_FILE,
  StoredMagicLinkToken,
  StoredUser,
  USERS_FILE,
  loadList,
  serialize,
  writeJson,
} from "./shared";

function mapPrismaUser(u: {
  id: string;
  email: string;
  fullName: string | null;
  passwordHash: string | null;
  googleId: string | null;
  avatarUrl: string | null;
  emailVerifiedAt: Date | null;
  role: string;
  createdAt: Date;
}): StoredUser {
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName || u.email.split("@")[0],
    passwordHash: u.passwordHash || undefined,
    googleId: u.googleId || undefined,
    avatarUrl: u.avatarUrl || undefined,
    emailVerifiedAt: u.emailVerifiedAt?.toISOString(),
    role: (u.role as "user" | "admin") || "user",
    createdAt: u.createdAt.toISOString(),
  };
}

export async function getOrCreateUser(email: string, fullName?: string): Promise<StoredUser> {
  const cleanEmail = email.trim().toLowerCase();
  const name = (fullName || cleanEmail.split("@")[0] || "Người dùng").trim();
  const prisma = getPrisma();
  if (prisma) {
    const u = await prisma.user.upsert({
      where: { email: cleanEmail },
      update: fullName ? { fullName: name } : {},
      create: { email: cleanEmail, fullName: name, role: "user" },
    });
    return mapPrismaUser(u);
  }
  return serialize(async () => {
    const users = await loadList<StoredUser>("users", USERS_FILE);
    let found = users.find((u) => u.email === cleanEmail);
    if (!found) {
      found = {
        id: `usr_${crypto.randomBytes(6).toString("hex")}`,
        email: cleanEmail,
        fullName: name,
        role: "user",
        createdAt: new Date().toISOString(),
      };
      users.push(found);
      await writeJson(USERS_FILE, users);
    } else if (fullName && found.fullName !== name) {
      found.fullName = name;
      await writeJson(USERS_FILE, users);
    }
    return found;
  });
}

export async function getUserById(userId: string): Promise<StoredUser | null> {
  if (!userId) return null;
  const prisma = getPrisma();
  if (prisma) {
    const u = await prisma.user.findUnique({ where: { id: userId } });
    return u ? mapPrismaUser(u) : null;
  }
  const users = await loadList<StoredUser>("users", USERS_FILE);
  return users.find((u) => u.id === userId) || null;
}

export async function getUserByEmail(email: string): Promise<StoredUser | null> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return null;
  const prisma = getPrisma();
  if (prisma) {
    const u = await prisma.user.findUnique({ where: { email: cleanEmail } });
    return u ? mapPrismaUser(u) : null;
  }
  const users = await loadList<StoredUser>("users", USERS_FILE);
  return users.find((u) => u.email === cleanEmail) || null;
}

export async function createUserWithPassword(input: {
  email: string;
  fullName?: string;
  passwordHash: string;
}): Promise<StoredUser> {
  const cleanEmail = input.email.trim().toLowerCase();
  const name = (input.fullName || cleanEmail.split("@")[0] || "Người dùng").trim();
  const prisma = getPrisma();
  if (prisma) {
    const u = await prisma.user.create({
      data: {
        email: cleanEmail,
        fullName: name,
        passwordHash: input.passwordHash,
        role: "user",
      },
    });
    return mapPrismaUser(u);
  }
  return serialize(async () => {
    const users = await loadList<StoredUser>("users", USERS_FILE);
    if (users.some((u) => u.email === cleanEmail)) {
      throw new Error("Email này đã được đăng ký.");
    }
    const created: StoredUser = {
      id: `usr_${crypto.randomBytes(6).toString("hex")}`,
      email: cleanEmail,
      fullName: name,
      passwordHash: input.passwordHash,
      role: "user",
      createdAt: new Date().toISOString(),
    };
    users.push(created);
    await writeJson(USERS_FILE, users);
    return created;
  });
}

export async function upsertGoogleUser(input: {
  googleId: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
}): Promise<StoredUser> {
  const cleanEmail = input.email.trim().toLowerCase();
  const name = (input.fullName || cleanEmail.split("@")[0] || "Người dùng Google").trim();
  const now = new Date();
  const prisma = getPrisma();
  if (prisma) {
    const byGoogle = await prisma.user.findUnique({ where: { googleId: input.googleId } });
    if (byGoogle) {
      const updated = await prisma.user.update({
        where: { id: byGoogle.id },
        data: {
          fullName: name,
          avatarUrl: input.avatarUrl || byGoogle.avatarUrl,
          emailVerifiedAt: byGoogle.emailVerifiedAt || now,
        },
      });
      return mapPrismaUser(updated);
    }
    const u = await prisma.user.upsert({
      where: { email: cleanEmail },
      update: {
        googleId: input.googleId,
        fullName: name,
        avatarUrl: input.avatarUrl || undefined,
        emailVerifiedAt: now,
      },
      create: {
        email: cleanEmail,
        fullName: name,
        googleId: input.googleId,
        avatarUrl: input.avatarUrl || null,
        emailVerifiedAt: now,
        role: "user",
      },
    });
    return mapPrismaUser(u);
  }

  return serialize(async () => {
    const users = await loadList<StoredUser>("users", USERS_FILE);
    let found = users.find((u) => u.googleId === input.googleId || u.email === cleanEmail);
    if (!found) {
      found = {
        id: `usr_${crypto.randomBytes(6).toString("hex")}`,
        email: cleanEmail,
        fullName: name,
        googleId: input.googleId,
        avatarUrl: input.avatarUrl,
        emailVerifiedAt: now.toISOString(),
        role: "user",
        createdAt: now.toISOString(),
      };
      users.push(found);
    } else {
      found.googleId = input.googleId;
      found.fullName = name;
      if (input.avatarUrl) found.avatarUrl = input.avatarUrl;
      found.emailVerifiedAt = found.emailVerifiedAt || now.toISOString();
    }
    await writeJson(USERS_FILE, users);
    return found;
  });
}

export async function createMagicLinkToken(email: string, ttlMinutes = 15): Promise<string> {
  const cleanEmail = email.trim().toLowerCase();
  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);
  const prisma = getPrisma();
  if (prisma) {
    await prisma.magicLinkToken.create({
      data: { email: cleanEmail, tokenHash, expiresAt },
    });
    return rawToken;
  }
  await serialize(async () => {
    const list = await loadList<StoredMagicLinkToken>("magicLinks", MAGIC_LINKS_FILE);
    list.unshift({
      id: `ml_${crypto.randomBytes(5).toString("hex")}`,
      email: cleanEmail,
      tokenHash,
      expiresAt: expiresAt.toISOString(),
      createdAt: new Date().toISOString(),
    });
    if (list.length > 200) list.splice(200);
    await writeJson(MAGIC_LINKS_FILE, list);
  });
  return rawToken;
}

export async function consumeMagicLinkToken(rawToken: string): Promise<StoredUser | null> {
  const clean = rawToken.trim();
  if (!clean) return null;
  const tokenHash = crypto.createHash("sha256").update(clean).digest("hex");
  const now = new Date();
  const prisma = getPrisma();
  if (prisma) {
    const rec = await prisma.magicLinkToken.findUnique({ where: { tokenHash } });
    if (!rec || rec.usedAt || rec.expiresAt.getTime() < now.getTime()) return null;
    const claimed = await prisma.magicLinkToken.updateMany({
      where: { id: rec.id, usedAt: null },
      data: { usedAt: now },
    });
    if (claimed.count === 0) return null;
    const u = await prisma.user.upsert({
      where: { email: rec.email },
      update: { emailVerifiedAt: now },
      create: {
        email: rec.email,
        fullName: rec.email.split("@")[0] || "Người dùng",
        emailVerifiedAt: now,
        role: "user",
      },
    });
    return mapPrismaUser(u);
  }

  let matchedEmail: string | null = null;
  await serialize(async () => {
    const list = await loadList<StoredMagicLinkToken>("magicLinks", MAGIC_LINKS_FILE);
    const rec = list.find((t) => t.tokenHash === tokenHash);
    if (!rec || rec.usedAt || new Date(rec.expiresAt).getTime() < now.getTime()) return;
    rec.usedAt = now.toISOString();
    matchedEmail = rec.email;
    await writeJson(MAGIC_LINKS_FILE, list);
  });
  if (!matchedEmail) return null;
  const user = await getOrCreateUser(matchedEmail);
  await serialize(async () => {
    const users = await loadList<StoredUser>("users", USERS_FILE);
    const target = users.find((u) => u.id === user.id);
    if (target && !target.emailVerifiedAt) {
      target.emailVerifiedAt = now.toISOString();
      await writeJson(USERS_FILE, users);
    }
  });
  return user;
}
