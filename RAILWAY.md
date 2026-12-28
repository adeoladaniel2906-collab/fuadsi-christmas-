# Novara on Railway

## Runtime

- Framework: Next.js App Router
- Runtime: Node.js 22.12.0 or newer
- Build: `npm run build`
- Start: `npm run start`
- Health check: `/api/health`
- Output: standalone

## Required environment

Set `DATABASE_URL` from the Railway PostgreSQL service reference. Keep it server-side; never prefix it with `NEXT_PUBLIC_`.

The auth integration is not enabled by this foundation. Before enabling registration or login, configure and verify:
- `BETTER_AUTH_URL`
- `BETTER_AUTH_SECRET`
- `APP_ORIGIN`
- `AUTH_JWKS_URL`
- `AUTH_JWT_ISSUER`
- `AUTH_JWT_AUDIENCE`

Issuer and audience values must exactly match the Better Auth JWT plugin configuration. Do not deploy guessed values.

## Deployment gate

Do not point the public domain at this application until:
1. A reproducible dependency lockfile is committed.
2. The Next.js build, lint and typecheck pass in CI.
3. PostgreSQL migrations are reviewed and applied through a controlled release.
4. Auth issuer/audience, cookies, CSRF, trusted origins and account recovery are tested.
5. The legacy customer data export is reconciled or a documented no-data cutover is approved.

No production database migration is run by the web startup command.
