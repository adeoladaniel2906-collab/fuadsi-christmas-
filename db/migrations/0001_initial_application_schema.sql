-- 0001_initial_application_schema.sql
-- Draft only. Review against the live Better Auth schema and take a verified backup
-- before applying to any persistent environment. This migration is additive.
-- App tables never store passwords or Better Auth session secrets.
-- PostgreSQL 18 provides gen_random_uuid() natively; no extension is required.

CREATE TABLE IF NOT EXISTS app_profiles (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 80),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS identity_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  legacy_provider text NOT NULL,
  legacy_user_id text NOT NULL,
  linked_at timestamptz NOT NULL DEFAULT now(),
  migration_batch_id uuid,
  UNIQUE (legacy_provider, legacy_user_id),
  UNIQUE (user_id, legacy_provider)
);

CREATE TABLE IF NOT EXISTS trees (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  owner_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  owner_name_snapshot text NOT NULL CHECK (char_length(owner_name_snapshot) BETWEEN 1 AND 80),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 24),
  customization jsonb NOT NULL DEFAULT '{}'::jsonb,
  visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'unlisted', 'private')),
  allow_gifts boolean NOT NULL DEFAULT true,
  anonymous_gifts boolean NOT NULL DEFAULT false,
  show_gift_wall boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trees_owner_created_idx ON trees(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS trees_public_created_idx ON trees(created_at DESC) WHERE visibility = 'public';

CREATE TABLE IF NOT EXISTS gifts (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  tree_id text NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  sender_id text NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  sender_name_snapshot text NOT NULL CHECK (char_length(sender_name_snapshot) BETWEEN 1 AND 80),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 400),
  reveal_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gifts_tree_created_idx ON gifts(tree_id, created_at DESC);
CREATE INDEX IF NOT EXISTS gifts_reveal_idx ON gifts(reveal_at);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (char_length(type) BETWEEN 1 AND 80),
  resource_type text,
  resource_id text,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  href text,
  read_at timestamptz,
  idempotency_key text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_recipient_created_idx ON notifications(recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_unread_idx ON notifications(recipient_id, created_at DESC) WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by text NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 70),
  starts_at timestamptz NOT NULL,
  venue text NOT NULL CHECK (char_length(venue) BETWEEN 1 AND 90),
  details text NOT NULL DEFAULT '' CHECK (char_length(details) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS events_starts_at_idx ON events(starts_at);

CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tree_id text NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
  reporter_id text NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 80),
  details text NOT NULL DEFAULT '' CHECK (char_length(details) <= 500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'resolved', 'dismissed')),
  reviewed_by text REFERENCES "user"(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reports_status_created_idx ON reports(status, created_at DESC);

CREATE TABLE IF NOT EXISTS notification_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('web_push', 'android_push', 'ios_push', 'email')),
  endpoint_or_token text NOT NULL,
  key_material jsonb,
  enabled boolean NOT NULL DEFAULT true,
  last_success_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (channel, endpoint_or_token)
);
CREATE INDEX IF NOT EXISTS notification_subscriptions_user_idx ON notification_subscriptions(user_id) WHERE enabled = true;

CREATE TABLE IF NOT EXISTS future_self_capsules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  payload_ciphertext bytea NOT NULL,
  encryption_key_version integer NOT NULL CHECK (encryption_key_version > 0),
  opens_at timestamptz NOT NULL,
  opened_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (opened_at IS NULL OR opened_at >= opens_at),
  UNIQUE (id, owner_id)
);
CREATE INDEX IF NOT EXISTS future_self_due_idx ON future_self_capsules(opens_at) WHERE opened_at IS NULL;
CREATE INDEX IF NOT EXISTS future_self_owner_idx ON future_self_capsules(owner_id, opens_at DESC);

CREATE TABLE IF NOT EXISTS future_self_prompts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capsule_id uuid NOT NULL,
  owner_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  prompt_type text NOT NULL CHECK (prompt_type IN ('question', 'goal')),
  prompt_ciphertext bytea NOT NULL,
  encryption_key_version integer NOT NULL CHECK (encryption_key_version > 0),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, capsule_id, owner_id),
  FOREIGN KEY (capsule_id, owner_id)
    REFERENCES future_self_capsules(id, owner_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS future_self_prompts_order_idx
  ON future_self_prompts(capsule_id, sort_order);

CREATE TABLE IF NOT EXISTS future_self_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  capsule_id uuid NOT NULL,
  prompt_id uuid NOT NULL,
  owner_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  answer_ciphertext bytea NOT NULL,
  encryption_key_version integer NOT NULL CHECK (encryption_key_version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (prompt_id, owner_id, revision),
  FOREIGN KEY (prompt_id, capsule_id, owner_id)
    REFERENCES future_self_prompts(id, capsule_id, owner_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS future_self_answers_capsule_idx
  ON future_self_answers(capsule_id, created_at DESC);

CREATE TABLE IF NOT EXISTS reminder_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  capsule_id uuid NOT NULL,
  channel text NOT NULL CHECK (channel IN ('in_app', 'email', 'web_push', 'android_push', 'ios_push')),
  scheduled_for timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'cancelled')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  next_attempt_at timestamptz,
  last_error_code text,
  provider_message_id text,
  idempotency_key text NOT NULL UNIQUE,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (capsule_id, owner_id)
    REFERENCES future_self_capsules(id, owner_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS reminder_due_idx ON reminder_deliveries(next_attempt_at, scheduled_for) WHERE status IN ('pending', 'failed');
CREATE INDEX IF NOT EXISTS reminder_owner_idx ON reminder_deliveries(owner_id, scheduled_for DESC);

-- Keep app data access server-only. The application DB role must not be exposed to
-- browsers or mobile bundles. Authorization is checked in the server data-access
-- layer for every read and write; add transaction-scoped RLS policies before any
-- future direct-client database access is permitted.
