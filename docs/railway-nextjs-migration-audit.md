# Railway + Next.js Migration Audit

**Status:** Updated source and infrastructure audit, 2026-12-28  
**Target:** Railway only; Next.js App Router; Railway PostgreSQL  
**Data policy:** No legacy customer data is deleted, overwritten, or claimed as migrated without a verified export and reconciliation.

## Executive finding

The default branch still contains a Vite/React application with AppDeploy as its frontend SDK, API runtime, database abstraction, realtime layer, and notification provider. The dedicated Novara migration branch now contains a Next.js App Router foundation, server-only PostgreSQL pool, health endpoint, standalone output, initial security headers, and guarded SQL migration runner. Railway has a live Better Auth service and PostgreSQL service, but the web service has no public domain and its latest deployment failed. The Next.js branch has not yet passed CI or been deployed.

The existing Railway auth experiment is not a safe completed migration: its frontend and backend integration code still points at AppDeploy API/database resources, while the auth service has an AppDeploy origin and JWT audience hard-coded into its source. It must not be treated as a working end-to-end Railway backend.

## Verified repository and deployment facts

- Default branch: `main`.
- Current application entry: `src/main.tsx` -> `src/App.tsx`.
- Frontend: Vite + React + TypeScript + React Three Fiber.
- Backend: `backend/index.ts`, importing `@appdeploy/sdk`.
- Frontend: `src/App.tsx`, importing `@appdeploy/client`.
- Realtime: `backend/realtime-subscribers.ts` and `backend/realtime.ts`, also using AppDeploy SDKs.
- On the Novara migration branch, Capacitor no longer hard-codes the legacy hosted URL; it accepts `CAPACITOR_SERVER_URL` after a Railway domain is assigned.
- No verified lockfile has yet been committed to the migration branch; a CI workflow is configured to generate one and then run install, typecheck, lint, and production build.
- The earlier Railway foundation PR changes Node/Vite settings and documentation only. It does not remove the AppDeploy runtime or create a Next.js app. It should not be merged as a completed migration.
- Railway web service currently has no public domain and no configured service variables. Its latest deployment is failed.
- Railway auth service is live at its Railway service domain. Production auth still has hard-coded legacy origin/audience configuration.
- Railway PostgreSQL is PostgreSQL 18, with the Better Auth `user`, `session`, `account`, `jwks`, `verification`, and `winter_oauth_handoffs` tables. The read-only audit observed 2 users and 9 sessions. No application-domain tables have been migrated.
- Railway PostgreSQL point-in-time recovery is disabled and no automatic backup schedule is configured. Disk use was approximately 104 MB of a 500 MB volume at the time of audit. No database changes were made.

## Existing application behavior to preserve

The source currently implements these API capabilities:

| Route | Capability |
| --- | --- |
| GET /api/trees | Public tree discovery |
| GET /api/my-tree | Current user's tree |
| GET /api/trees/slug/:slug | Tree lookup by slug |
| POST /api/trees | Create a personal tree |
| PUT /api/trees/:id | Update owned tree and preferences |
| GET /api/trees/:id/gifts | Read gifts subject to tree privacy and gift-wall settings |
| POST /api/trees/:id/gifts | Send a gift to another user's eligible tree |
| GET /api/notifications | Read the current user's inbox |
| PUT /api/notifications/:id/read | Mark owned notification as read |
| GET /api/events | List events |
| POST /api/events | Create event |
| DELETE /api/events/:id | Creator-only event deletion |
| POST /api/reports | Submit a report |
| POST /api/subscriptions | Subscribe to own notification updates |
| POST /api/subscriptions/remove | Remove own notification subscription |
| GET /api/_healthcheck | Health check |

The UI also includes tree customization, public/unlisted/private visibility, gift acceptance and anonymity controls, gift-wall visibility, scheduled gift reveal, event creation, moderation reports, realtime notification behavior, and a 3D tree scene. These must be regression-tested during the migration rather than discarded during a framework rewrite.

## Defects and security concerns found in the current source

1. The gift-creation endpoint uses a fixed opening timestamp of 25 December 2026 and rejects gifts once that date passes. On 28 December 2026 this flow is already closed. The new design must make gift windows configurable per campaign or event and must not silently reuse expired dates.
2. Public tree discovery filters private trees, but privacy and gift visibility need explicit database-enforced ownership checks and tests. Route-level checks alone are not enough.
3. Several list operations read a fixed maximum page size and filter in application code. The PostgreSQL implementation must use indexed queries, explicit pagination, and bounded response sizes.
4. Existing realtime subscriptions store connection identifiers through the AppDeploy runtime. They must be replaced with a Railway-compatible realtime strategy; no AppDeploy SDK or connection lifecycle assumptions can remain.
5. The frontend stores Railway auth tokens in sessionStorage in the abandoned migration experiment. The Next.js implementation should prefer server-managed, secure, HttpOnly, SameSite cookies and avoid exposing bearer tokens to browser JavaScript.
6. The current Railway auth service has a legacy frontend origin and JWT audience hard-coded. Its PostgreSQL pool also sets `rejectUnauthorized: false`, disabling TLS certificate verification. Issuer, audience, trusted origins, CORS allowlist, and database TLS trust must be configured consistently and verified before cutover.
7. The existing auth experiment maps Railway identities to legacy user IDs by querying an AppDeploy table. That mapping cannot remain in the final architecture. A PostgreSQL identity mapping and a verified legacy export are required.
8. No verified export of legacy users, trees, gifts, notifications, events, reports, or other customer records has been provided in this repository audit. No data migration can be claimed yet.

## Target architecture

- **Next.js App Router** on Railway for the web application, server-rendered pages, route handlers, and server actions where appropriate.
- **Railway PostgreSQL** as the sole application database.
- **Railway-hosted Better Auth** as the identity provider, with a same-site cookie/session integration where feasible.
- **Drizzle ORM** for typed server-side queries, with a guarded SQL migration runner. The runner requires `ALLOW_SCHEMA_MIGRATIONS=true`, verifies the Better Auth user ID column, uses an advisory lock, checks migration checksums, and wraps each migration in a transaction. No migration has been run.
- **PostgreSQL constraints and indexes** for ownership, unique slugs, user identity links, and notification idempotency.
- **Railway worker/cron service** for scheduled capsule opening, reminders, and retryable email/push delivery.
- **Realtime** implemented using a Railway-compatible mechanism (for example, PostgreSQL-backed polling/SSE initially, or a dedicated WebSocket service). It must not depend on AppDeploy websockets.
- **Capacitor** remains a later packaging target; its server URL and app identifiers are updated only after the new web domain is stable.

## Proposed PostgreSQL domain model

Initial schema design to be reviewed and migrated in additive stages:

- `app_profiles`: canonical app profile keyed to Better Auth user ID; Better Auth remains the source of credentials and email identity.
- `identity_links`: explicit legacy-to-new identity mapping with unique constraints and audit metadata; populated only from verified migration input.
- `trees`: owner FK, slug unique, title, customization JSONB, visibility, gift settings, timestamps.
- `gifts`: tree FK, sender FK, message, display-name policy, reveal timestamp, timestamps.
- `notifications`: recipient FK, related resource, type, read timestamp, idempotency key.
- `events`: creator FK, title, start timestamp, venue, details.
- `reports`: reporter FK, tree FK, reason, details, moderation status and audit timestamps.
- `notification_subscriptions`: user FK, endpoint/device token, channel, enabled state, timestamps; credentials/tokens protected and access-controlled.
- `future_self_capsules`: owner FK, encrypted/private payload, scheduled opening timestamp, state and timestamps.
- `future_self_prompts`: multiple encrypted questions/goals per capsule, ordered and owner-bound.
- `future_self_answers`: encrypted answer revisions tied to the same owner and prompt.
- `reminder_deliveries`: owner/capsule FK, channel, scheduled time, attempt count, status, provider response metadata with secrets excluded, and idempotency key.

The exact schema and encryption approach must be implemented as versioned SQL migrations and reviewed before applying to production. Never store passwords in app tables; Better Auth owns credentials and sessions.

## Migration sequence and release gates

1. Freeze risky changes to the legacy AppDeploy integration and keep current production data untouched.
2. Complete and verify the Next.js App Router foundation on a dedicated branch, including Node version, strict TypeScript, lint/typecheck/build scripts, and a committed reproducible package lock.
3. Add server-only PostgreSQL access, typed schema, initial migrations, and health checks. No production migration until backup/restore is verified.
4. Replace auth integration with server-verified Better Auth sessions/JWTs. Validate issuer, audience, expiry, signing key rotation, trusted origins, CSRF, cookie flags, and account lifecycle.
5. Port each API capability with ownership/visibility checks, schema validation, rate limits, and integration tests.
6. Replace AppDeploy realtime and notifications with Railway-owned infrastructure and durable inbox records.
7. Build and verify a data-export/import pipeline from a user-provided, approved export. Reconcile row counts, identity mapping, foreign keys, and sampled records before cutover.
8. Rebuild Future Self as a private, scheduled, durable workflow with in-app reminders first; email and push remain gated on provider setup and delivery tests.
9. Run unit, integration, migration, authorization, and end-to-end tests using multiple isolated users.
10. Deploy to a Railway preview/staging domain, verify registration/login/password reset and all core flows, then switch production routing. Keep a rollback path and preserve the legacy data source until reconciliation and user acceptance are complete.

## Explicit non-goals for this migration stage

- Do not choose or publish the final product name yet. Keep the current internal project identifier until the brand and domains are checked.
- Do not delete legacy AppDeploy data or attempt to access AppDeploy to recover it.
- Do not rotate or change production auth issuer/audience until the new frontend is ready to consume and verify the new configuration.
- Do not merge the Vite-only foundation PR as if it completed the requested Next.js migration.
- Do not announce public customer readiness until signup, login, account recovery, data isolation, and core user journeys pass in production.

## Immediate next implementation slice

Finish CI verification for the Next.js foundation on this branch, then validate the PostgreSQL schema and implement the server-side auth boundary. Keep the existing Vite application available as a reference during the port; remove AppDeploy dependencies from the final runtime only after equivalent Railway routes and tests are in place.
