import { createCipheriv, createHash, randomBytes } from "node:crypto";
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