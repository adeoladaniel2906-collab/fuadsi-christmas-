import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;
const root = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = join(root, "..", "db", "migrations");
const lockId = 8_573_120_026;

if (process.env.ALLOW_SCHEMA_MIGRATIONS !== "true") {
  throw new Error(
    "Schema changes are disabled. Set ALLOW_SCHEMA_MIGRATIONS=true only during an approved, backed-up migration window.",
  );
}
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required.");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 1,
  connectionTimeoutMillis: 5_000,
  application_name: "novara-schema-migrator",
});
const client = await pool.connect();

try {
  await client.query("SELECT pg_advisory_lock($1)", [lockId]);

  const authId = await client.query(
    `SELECT data_type
       FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'user'
        AND column_name = 'id'`,
  );
  if (authId.rowCount !== 1 || authId.rows[0].data_type !== "text") {
    throw new Error(
      'Expected Better Auth public."user".id to exist with PostgreSQL type text. No migration was applied.',
    );
  }

  await client.query(`
    CREATE TABLE IF NOT EXISTS public.novara_schema_migrations (
      id text PRIMARY KEY,
      checksum text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const files = (await readdir(migrationsDirectory))
    .filter((file) => /^\\d{4}_[a-z0-9_-]+\\.sql$/i.test(file))
    .sort();

  for (const file of files) {
    const sql = await readFile(join(migrationsDirectory, file), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    const existing = await client.query(
      "SELECT checksum FROM public.novara_schema_migrations WHERE id = $1",
      [file],
    );

    if (existing.rowCount) {
      if (existing.rows[0].checksum !== checksum) {
        throw new Error(`Applied migration ${file} was modified. Create a new forward migration instead.`);
      }
      console.log(`Already applied: ${file}`);
      continue;
    }

    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query(
        "INSERT INTO public.novara_schema_migrations (id, checksum) VALUES ($1, $2)",
        [file, checksum],
      );
      await client.query("COMMIT");
      console.log(`Applied: ${file}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
} finally {
  try {
    await client.query("SELECT pg_advisory_unlock($1)", [lockId]);
  } finally {
    client.release();
    await pool.end();
  }
}
