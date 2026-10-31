import { createHash } from "node:crypto";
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