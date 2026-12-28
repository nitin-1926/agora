import pg from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@shared/schema";

type DB = NodePgDatabase<typeof schema> & { $client: pg.Pool };

// Kept on globalThis so dev hot reloads reuse the pool instead of leaking one each time.
const cache = globalThis as unknown as { agoraDb?: DB };

function connect(): DB {
  if (cache.agoraDb) return cache.agoraDb;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL must be set");
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
  });
  // Hosted Postgres drops idle clients; without a listener that crashes the process.
  pool.on("error", (err) => console.error("Idle database client error:", err));
  return (cache.agoraDb = drizzle({ client: pool, schema }));
}

/** Connects on first use, so `next build` doesn't need a database. */
export const db = new Proxy({} as DB, {
  get(_target, prop) {
    const real = connect() as unknown as Record<string | symbol, unknown>;
    const value = real[prop];
    return typeof value === "function" ? value.bind(real) : value;
  },
});
