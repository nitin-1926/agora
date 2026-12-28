import bcrypt from "bcryptjs";
import { z } from "zod";
import { getIronSessionAgora, signIn } from "@/lib/get-session";
import { claimHandle, confirmUser, createUser, getUserByEmail, issueCode, redeemCode } from "../auth-users";
import { HttpError, clientIp, handle, json, parseBody } from "../http";
import { enforceLimit } from "../rate-limit";
import { getViewer } from "../viewer";
import { handleSchema } from "./helpers";

const QUARTER_HOUR = 900;
const HOUR = 3600;
const SLOW_DOWN = "Too many attempts. Wait a few minutes and try again.";

const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);
// bcrypt ignores everything past 72 bytes, so longer passwords would be silently cut.
const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .refine((p) => new TextEncoder().encode(p).length <= 72, "Use at most 72 characters");
const code = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code");

async function emailCode(user: Parameters<typeof issueCode>[0]) {
  try {
    await issueCode(user);
  } catch (err) {
    console.error("Could not send code:", err);
    throw new HttpError(502, "We couldn't send the email. Try again in a moment.");
  }
}

/**
 * The chosen password waits in this browser's encrypted session until the emailed code
 * is entered. Storing it on the account straight away would let anyone set a password
 * for an address they don't own and have the real owner confirm it.
 */
export const apiRegister = (req: Request, body: unknown) =>
  handle("Failed to create account", async () => {
    const data = parseBody(z.object({ email, password, handle: handleSchema }), body);
    await enforceLimit(`register:${clientIp(req)}`, 10, HOUR, SLOW_DOWN);
    await enforceLimit(`code:${data.email}`, 6, HOUR, SLOW_DOWN);

    let user = await getUserByEmail(data.email);
    if (user?.emailVerified) throw new HttpError(409, "This email already has an account. Log in instead.");
    if (!user) {
      const created = await createUser(data.email, data.handle);
      if (!created) throw new HttpError(409, "That handle is taken");
      user = created;
    }
    const session = await getIronSessionAgora();
    session.pending = { userId: user.id, passwordHash: await bcrypt.hash(data.password, 10), handle: data.handle };
    await session.save();
    await emailCode(user);
    return json({ ok: true });
  });

export const apiVerifyEmail = (req: Request, body: unknown) =>
  handle("Failed to verify", async () => {
    const data = parseBody(z.object({ email, code }), body);
    await enforceLimit(`verify:${clientIp(req)}`, 40, QUARTER_HOUR, SLOW_DOWN);
    const user = await redeemCode(data.email, data.code);
    if (!user) throw new HttpError(400, "That code is wrong or has expired");
    const { pending } = await getIronSessionAgora();
    const mine = pending?.userId === user.id;
    await confirmUser(user.id, mine ? pending.passwordHash : undefined);
    // An earlier, unconfirmed attempt (maybe by someone else) may have left another handle.
    if (mine && pending.handle !== user.handle) await claimHandle(user.id, pending.handle);
    await signIn(user.id);
    // Confirmed on another device: signed in, but still without a password.
    return json({ ok: true, needsPassword: !mine && !user.passwordHash });
  });

/** Answers the same way whether or not the address has an account. */
export const apiSendCode = (req: Request, body: unknown) =>
  handle("Failed to send code", async () => {
    const data = parseBody(z.object({ email }), body);
    await enforceLimit(`send:${clientIp(req)}`, 20, HOUR, SLOW_DOWN);
    await enforceLimit(`code:${data.email}`, 6, HOUR, SLOW_DOWN);
    const user = await getUserByEmail(data.email);
    if (user) await emailCode(user);
    return json({ ok: true });
  });

export const apiResetPassword = (req: Request, body: unknown) =>
  handle("Failed to reset password", async () => {
    const data = parseBody(z.object({ email, code, password }), body);
    await enforceLimit(`verify:${clientIp(req)}`, 40, QUARTER_HOUR, SLOW_DOWN);
    const user = await redeemCode(data.email, data.code);
    if (!user) throw new HttpError(400, "That code is wrong or has expired");
    await confirmUser(user.id, await bcrypt.hash(data.password, 10));
    await signIn(user.id);
    return json({ ok: true });
  });

export const apiLogin = (req: Request, body: unknown) =>
  handle("Failed to log in", async () => {
    const data = parseBody(z.object({ email, password: z.string().min(1).max(200) }), body);
    await enforceLimit(`login:${clientIp(req)}`, 40, QUARTER_HOUR, SLOW_DOWN);
    await enforceLimit(`login:${clientIp(req)}:${data.email}`, 10, QUARTER_HOUR, SLOW_DOWN);
    // Not tied to the address, which some hosts let a client fake. Resetting the password still works.
    await enforceLimit(`login:${data.email}`, 50, QUARTER_HOUR, SLOW_DOWN);
    const user = await getUserByEmail(data.email);
    if (user && !user.emailVerified) {
      throw new HttpError(403, "Confirm your email first", { unverified: true });
    }
    if (!user?.passwordHash || !(await bcrypt.compare(data.password, user.passwordHash))) {
      throw new HttpError(401, "Wrong email or password");
    }
    await signIn(user.id);
    return json({ ok: true });
  });

export const apiLogout = () =>
  handle("Failed to log out", async () => {
    const session = await getIronSessionAgora();
    session.destroy();
    return json({ ok: true });
  });

export const apiAuthUser = () =>
  handle("Failed to load your account", async () => {
    const viewer = await getViewer();
    if (!viewer) throw new HttpError(401, "Log in to continue");
    return json(viewer);
  });
