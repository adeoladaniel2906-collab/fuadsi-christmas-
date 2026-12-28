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
  const caCert = process.env.DATABASE_CA_CERT?.replace(/\\n/g, "\n");
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }
  if (!caCert) {
    throw new Error("DATABASE_CA_CERT is required for verified PostgreSQL TLS.");
  }

  const databaseUrl = new URL(connectionString);
  // Avoid libpq SSL query parameters overriding the explicit, verified TLS config.
  for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey"]) {
    databaseUrl.searchParams.delete(key);
  }

  const pool = new Pool({
    connectionString: databaseUrl.toString(),
    ssl: { ca: caCert, rejectUnauthorized: true },
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: "novara-web",
  });

  globalForDb.novaraPool = pool;
  return pool;
}

export function getDb() {
  return drizzle(getPool());
}
