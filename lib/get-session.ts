type SessionData = {
  userId?: string;
  /** Fingerprint of the password in force at login, so changing it signs out every other device. */
  stamp?: string;
  /** A new account's password and handle, held here until its email is confirmed. */
  pending?: { userId: string; passwordHash: string; handle: string };
};