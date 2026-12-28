import "server-only";

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

type DatabasePool = Pool;
const globalForDb = globalThis as typeof globalThis & {
  novaraPool?: DatabasePool;
};

export function getPool(): Pool {
  if (globalForDb.novaraPool) return globalForDb.novaraPool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: "novara-web",
  });

  if (process.env.NODE_ENV !== "production") {
    globalForDb.novaraPool = pool;
  }

  return pool;
}

export function getDb() {
  return drizzle(getPool());
}
