import "server-only";

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;

type DatabasePool = Pool & { __novaraPool?: true };
const globalForDb = globalThis as typeof globalThis & {
  novaraPool?: DatabasePool;
};

function createPool() {
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: "novara-web",
    ssl: process.env.NODE_ENV === "production"
      ? { rejectUnauthorized: true }
      : undefined,
  }) as DatabasePool;
}

export const pool = globalForDb.novaraPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalForDb.novaraPool = pool;
}

export const db = drizzle(pool);
