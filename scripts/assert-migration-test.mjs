import pg from "pg";

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 1,
  connectionTimeoutMillis: 5_000,
  application_name: "novara-migration-schema-test",
});

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function expectForeignKeyFailure(work) {
  try {
    await work();
  } catch (error) {
    if (error?.code === "23503") return;
    throw error;
  }
  throw new Error("Expected an ownership foreign-key violation.");
}

try {
  const required = [
    "app_profiles", "identity_links", "trees", "gifts", "notifications",
    "events", "reports", "notification_subscriptions", "future_self_capsules",
    "future_self_prompts", "future_self_answers", "reminder_deliveries",
    "novara_schema_migrations",
  ];
  const tables = await pool.query(
    `SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = ANY($1::text[])`,
    [required],
  );
  const present = new Set(tables.rows.map((row) => row.table_name));
  const missing = required.filter((table) => !present.has(table));
  assert(missing.length === 0, `Missing migration tables: ${missing.join(", ")}`);

  const capsuleColumns = await pool.query(
    `SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'future_self_capsules'`,
  );
  const capsuleColumnNames = new Set(capsuleColumns.rows.map((row) => row.column_name));
  assert(capsuleColumnNames.has("title_ciphertext"), "Future Self title must be encrypted.");
  assert(capsuleColumnNames.has("payload_ciphertext"), "Future Self payload must be encrypted.");
  assert(!capsuleColumnNames.has("title"), "Plaintext Future Self title column must not exist.");

  const subscriptionColumns = await pool.query(
    `SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'notification_subscriptions'`,
  );
  const subscriptionColumnNames = new Set(subscriptionColumns.rows.map((row) => row.column_name));
  assert(subscriptionColumnNames.has("endpoint_ciphertext"), "Subscription endpoint must be encrypted.");
  assert(subscriptionColumnNames.has("key_material_ciphertext"), "Push key material must be encrypted.");
  assert(!subscriptionColumnNames.has("endpoint_or_token"), "Plaintext subscription endpoint must not exist.");

  const capsule = await pool.query(
    `INSERT INTO future_self_capsules
       (owner_id, title_ciphertext, payload_ciphertext, encryption_key_version, opens_at)
     VALUES ($1, $2, $3, 1, now() + interval '1 day')
     RETURNING id`,
    ["migration-test-user-a", Buffer.from("encrypted-title"), Buffer.from("encrypted-payload")],
  );
  const prompt = await pool.query(
    `INSERT INTO future_self_prompts
       (capsule_id, owner_id, prompt_type, position, prompt_ciphertext, encryption_key_version)
     VALUES ($1, $2, 'question', 0, $3, 1)
     RETURNING id`,
    [capsule.rows[0].id, "migration-test-user-a", Buffer.from("encrypted-question")],
  );
  await pool.query(
    `INSERT INTO future_self_answers
       (prompt_id, capsule_id, owner_id, answer_ciphertext, encryption_key_version)
     VALUES ($1, $2, $3, $4, 1)`,
    [prompt.rows[0].id, capsule.rows[0].id, "migration-test-user-a", Buffer.from("encrypted-answer")],
  );
  await pool.query(
    `INSERT INTO reminder_deliveries
       (owner_id, capsule_id, channel, scheduled_for, idempotency_key)
     VALUES ($1, $2, 'in_app', now(), $3)`,
    ["migration-test-user-a", capsule.rows[0].id, "migration-test-reminder-a"],
  );

  await expectForeignKeyFailure(() =>
    pool.query(
      `INSERT INTO future_self_prompts
         (capsule_id, owner_id, prompt_type, position, prompt_ciphertext, encryption_key_version)
       VALUES ($1, $2, 'goal', 1, $3, 1)`,
      [capsule.rows[0].id, "migration-test-user-b", Buffer.from("wrong-owner")],
    ),
  );
  await expectForeignKeyFailure(() =>
    pool.query(
      `INSERT INTO reminder_deliveries
         (owner_id, capsule_id, channel, scheduled_for, idempotency_key)
       VALUES ($1, $2, 'in_app', now(), $3)`,
      ["migration-test-user-b", capsule.rows[0].id, "migration-test-reminder-b"],
    ),
  );

  await pool.query(
    `INSERT INTO notification_subscriptions
       (user_id, channel, endpoint_hash, endpoint_ciphertext, key_material_ciphertext, encryption_key_version)
     VALUES ($1, 'web_push', $2, $3, $4, 1)`,
    ["migration-test-user-a", "test-endpoint-hash", Buffer.from("encrypted-endpoint"), Buffer.from("encrypted-keys")],
  );

  console.log("PostgreSQL schema, encrypted fields, and Future Self ownership constraints passed.");
} finally {
  await pool.end();
}
