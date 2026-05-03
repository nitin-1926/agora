import { z } from "zod";
const HOUR = 3600;
const SLOW_DOWN = "Too many attempts. Wait a few minutes and try again.";

const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);
// bcrypt ignores everything past 72 bytes, so longer passwords would be silently cut.
const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .refine((p) => new TextEncoder().encode(p).length <= 72, "Use at most 72 characters");