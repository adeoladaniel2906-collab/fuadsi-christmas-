# Novara on Railway

## Deployment target

- Web service: `novara-web`
- Framework: Next.js App Router
- Runtime: Node.js 22.13+
- Builder: Railpack
- Build: `npm ci && npm run build`
- Start: `npm run start`
- Output: Next.js standalone server, with static assets copied into `.next/standalone`
- Initial preview health check: `/`
- After database TLS is configured: `/api/health`

The service source and build configuration are staged against `chore/nextjs-railway-migration`. They have not been deployed. No public domain has been assigned.

## Web service environment

Set these as Railway variables, not in Git:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Railway PostgreSQL connection reference |
| `DATABASE_CA_CERT` | Verified PEM CA certificate for PostgreSQL TLS |
| `APP_ORIGIN` | Exact public Novara HTTPS origin, no trailing slash |
| `BETTER_AUTH_URL` | Must exactly equal `APP_ORIGIN`; canonical Better Auth base URL and JWT issuer |
| `AUTH_SERVICE_URL` | Private Railway URL for the auth service, e.g. `http://winter-auth.railway.internal:3000` |
| `AUTH_JWKS_URL` | Private JWKS endpoint, normally `AUTH_SERVICE_URL + /api/auth/jwks` |
| `AUTH_JWT_ISSUER` | Must exactly equal `BETTER_AUTH_URL` |
| `AUTH_JWT_AUDIENCE` | Must match the Better Auth JWT plugin; planned value `novara-api` |
| `NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED` | Keep `false` until Google credentials and callback are verified |
| `NEXT_PUBLIC_PASSWORD_RESET_ENABLED` | Keep `false` until Resend delivery is verified |

The web database pool requires `DATABASE_CA_CERT` and uses `rejectUnauthorized: true`. Do not replace it with `rejectUnauthorized: false`, and do not guess or copy a certificate from an unrelated service. Retrieve the CA from the actual Railway PostgreSQL SSL service and verify its fingerprint before configuring it.

## Auth service environment and cutover

The existing Railway Better Auth service remains live and unchanged. Its current source still contains the legacy frontend origin and JWT audience, and its current database pool disables certificate verification. The repository-managed replacement source is not deployed.

When the Novara web origin is stable, update the auth service and web variables together:

- `APP_ORIGIN` = exact Novara web origin.
- `BETTER_AUTH_URL` = same exact Novara web origin.
- `AUTH_JWT_ISSUER` = same exact Novara web origin.
- `AUTH_JWT_AUDIENCE` = `novara-api`.
- `AUTH_SERVICE_URL` = private Railway service URL.
- Preserve the existing `BETTER_AUTH_SECRET`, JWKS keys, PostgreSQL rows, and session/account records.
- Set `DATABASE_CA_CERT` to the verified Postgres CA.
- Google sign-in additionally requires configured `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and the registered callback URL `APP_ORIGIN/api/auth/callback/google`.
- Password recovery requires a verified transactional email sender, `RESEND_API_KEY`, and `RESEND_FROM_EMAIL`. Do not enable `NEXT_PUBLIC_PASSWORD_RESET_ENABLED` until delivery is configured and tested.

The Next.js app proxies browser auth requests through the Novara origin to the auth service over Railway private networking. The JWT token endpoint is blocked from browser requests. The Next.js server fetches tokens and JWKS privately, then verifies RS256 signature, issuer, audience and expiry. Session cookies are Secure, HttpOnly and SameSite=Lax. The browser must never receive a session JWT or opaque bearer token.

The new auth source performs a read-only check of the existing Better Auth schema at startup. It does not automatically run Better Auth migrations. Do not change the live auth origin/audience before the new frontend and callback flow are ready.

## PostgreSQL and migration gates

- Do not run migrations from the web start command.
- The migration runner requires an explicit `ALLOW_SCHEMA_MIGRATIONS=true` gate.
- The runner verifies the Better Auth user ID type, obtains an advisory lock, checks migration checksums, and applies each migration transactionally.
- The application schema in `db/migrations` is a draft and has not been applied.
- Normal deployments must not set `ALLOW_SCHEMA_MIGRATIONS=true`.
- Railway PostgreSQL currently has Better Auth user/session data. Preserve all existing rows.
- Point-in-time recovery is currently disabled and no automatic backup schedule is configured. Enable and verify backups/restore before applying production schema changes or importing customer data.
- No verified legacy customer-data export has been supplied. Do not claim existing trees, gifts, messages, events or notifications have migrated.

## Current release status

- CI on the migration branch has passed: full npm audit, Capacitor CLI check, TypeScript, migration-runner syntax, ESLint and Next.js production build.
- Sign-up, sign-in and account screens exist but have not been tested against the live Railway auth service.
- Password recovery, email verification and Google OAuth still require provider configuration and end-to-end tests.
- The original Vite/AppDeploy implementation remains as a migration reference until equivalent feature routes and tests are complete.
- The service source/build configuration is staged. No deployment has been accepted, no public domain is assigned, and no production database or auth settings have been changed.

Do not announce Novara as open to customers until account lifecycle, data isolation, recovery, backup/restore, migration reconciliation, full feature parity, and production monitoring pass.
