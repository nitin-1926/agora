import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import type { ProviderId } from "@shared/providers";
import { userApiKeys } from "@shared/schema";
import type { SavedKey } from "@shared/types";
import { db } from "./db";
import { HttpError } from "./http";

const IV_BYTES = 12;
const TAG_BYTES = 16;

function secret(): Buffer {
  const value = process.env.API_KEY_SECRET;
  if (!value || value.length < 32) {
    console.error("API_KEY_SECRET must be set to at least 32 random characters");
    throw new HttpError(503, "This server can't store API keys yet");
  }
  return createHash("sha256").update(value).digest();
}

/** AES-256-GCM. `owner` is authenticated, so a sealed key copied to another account won't open. */
export function seal(text: string, owner: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", secret(), iv).setAAD(Buffer.from(owner));
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

/** Throws when the secret, the owner or the sealed text doesn't match. */
export function unseal(sealed: string, owner: string): string {
  const raw = Buffer.from(sealed, "base64");
  const decipher = createDecipheriv("aes-256-gcm", secret(), raw.subarray(0, IV_BYTES), { authTagLength: TAG_BYTES })
    .setAAD(Buffer.from(owner))
    .setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString("utf8");
}

const ownerOf = (userId: string, provider: ProviderId) => `${userId}:${provider}`;
const mine = (userId: string, provider: ProviderId) =>
  and(eq(userApiKeys.userId, userId), eq(userApiKeys.provider, provider));

export async function listKeys(userId: string): Promise<SavedKey[]> {
  const rows = await db
    .select({ provider: userApiKeys.provider, lastFour: userApiKeys.lastFour, updatedAt: userApiKeys.updatedAt })
    .from(userApiKeys)
    .where(eq(userApiKeys.userId, userId))
    .orderBy(asc(userApiKeys.provider));
  return rows as SavedKey[];
}

export async function saveKey(userId: string, provider: ProviderId, key: string): Promise<void> {
  const row = { sealedKey: seal(key, ownerOf(userId, provider)), lastFour: key.slice(-4), updatedAt: new Date() };
  await db
    .insert(userApiKeys)
    .values({ userId, provider, ...row })
    .onConflictDoUpdate({ target: [userApiKeys.userId, userApiKeys.provider], set: row });
}

export async function removeKey(userId: string, provider: ProviderId): Promise<void> {
  await db.delete(userApiKeys).where(mine(userId, provider));
}

/** Null when there is no key, or it was sealed with a secret this server no longer has. */
export async function readKey(userId: string, provider: ProviderId): Promise<string | null> {
  const [row] = await db.select().from(userApiKeys).where(mine(userId, provider));
  if (!row) return null;
  try {
    return unseal(row.sealedKey, ownerOf(userId, provider));
  } catch (err) {
    if (err instanceof HttpError) throw err;
    console.error(`A saved ${provider} key couldn't be decrypted. Has API_KEY_SECRET changed?`);
    return null;
  }
}
