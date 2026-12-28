import pg from "pg";

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 1,
  connectionTimeoutMillis: 5_000,
  application_name: "novara-migration-test-setup",
});

try {
  await pool.query('CREATE TABLE public."user" (id text PRIMARY KEY)');
  await pool.query(
    'INSERT INTO public."user" (id) VALUES ($1), ($2)',
    ["migration-test-user-a", "migration-test-user-b"],
  );
  console.log("Ephemeral Better Auth user table prepared.");
} finally {
  await pool.end();
}
