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