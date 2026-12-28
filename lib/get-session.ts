import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { getIronSession, type IronSession } from "iron-session";
import { cookies } from "next/headers";
import { users } from "@shared/schema";
import { db } from "@/server/db";

type SessionData = {
  userId?: string;
  /** Fingerprint of the password in force at login, so changing it signs out every other device. */
  stamp?: string;
  /** A new account's password and handle, held here until its email is confirmed. */
  pending?: { userId: string; passwordHash: string; handle: string };
};

function sessionPassword(): string {
  const password = process.env.SESSION_PASSWORD ?? "";
  if (process.env.NODE_ENV !== "production") return password || "dev-only-32-char-secret-min-length!!";
  if (password.length < 32 || password.startsWith("replace_with")) {
    throw new Error("SESSION_PASSWORD must be set to a random value of at least 32 characters");
  }
  return password;
}

export async function getIronSessionAgora(): Promise<IronSession<SessionData>> {
  return getIronSession<SessionData>(await cookies(), {
    password: sessionPassword(),
    cookieName: "agora_session",
    ttl: 60 * 60 * 24 * 7,
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
  });
}

async function passwordStamp(userId: string): Promise<string | null> {
  const [user] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, userId));
  return user ? createHash("sha256").update(user.hash ?? "").digest("base64url").slice(0, 16) : null;
}

/** Call after any password change has been saved. */
export async function signIn(userId: string): Promise<void> {
  const session = await getIronSessionAgora();
  session.pending = undefined;
  session.userId = userId;
  session.stamp = (await passwordStamp(userId)) ?? undefined;
  await session.save();
}

export async function getOptionalUserId(): Promise<string | null> {
  const { userId, stamp } = await getIronSessionAgora();
  return userId && stamp && stamp === (await passwordStamp(userId)) ? userId : null;
}
