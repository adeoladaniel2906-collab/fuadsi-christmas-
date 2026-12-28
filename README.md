# Novara

Novara is a general-audience digital product built around shared experiences, meaningful moments, and personal milestones.

## Product direction

The planned product scope includes personal 3D experiences, shared gifts and messages, discovery, events, notifications, and **Speak to your future self**. These features are being ported and are not all shipped yet. Novara is the chosen product brand. Final visual identity and logo are intentionally pending the design direction supplied by the product owner.

## Target architecture

- Next.js App Router and TypeScript.
- Railway as the hosting and application platform.
- Railway PostgreSQL as the application database.
- Railway-hosted Better Auth for account identity and sessions.
- Server-side authorization and database access.
- Railway worker/cron for scheduled reminders and future-self capsule opening.
- Capacitor Android/iOS shells after the hosted application is stable.

## Current migration status

The repository still contains the original Vite/React application and AppDeploy-dependent backend as a reference during the port. The dedicated Novara migration branch now contains the Next.js foundation and initial account screens. The legacy reference code has not yet been removed.

The new foundation currently includes:
- Next.js App Router entry point and Novara metadata.
- Node.js 22.13+ runtime requirement.
- Standalone Railway deployment output.
- Server-only PostgreSQL pool and a database health endpoint.
- Basic security response headers.
- Same-origin Better Auth proxy to a private Railway auth service.
- Server-side JWT verification using RS256 JWKS, issuer, audience and expiry checks; browser access to the token endpoint is blocked.
- Sign-up, sign-in, account, password-reset and optional Google sign-in screens wired to the auth proxy. Password recovery and Google sign-in remain disabled until provider credentials and callback settings are verified.
- An environment-variable template and Railway deployment configuration.

**This is not yet a production-ready public release.** Registration, sign-in, account, and password recovery screens exist, but live authentication cutover and end-to-end tests remain incomplete. Password recovery is gated until a verified Resend sender is configured; Google sign-in is gated until OAuth credentials and callback registration are verified. Email verification is not yet enabled. Authorization for the full product, data migration, the feature port, and production deployment verification remain incomplete.

## Customer data preservation

No legacy customer records have been deleted or overwritten. No customer data has been declared migrated. A verified export and reconciliation process is required before identity linking or production cutover. The existing Railway Better Auth records must also be preserved.

## Local development

Requirements: Node.js 22.13+ and npm.

```bash
cp .env.example .env.local
npm ci
npm run dev
```

The app starts on port 3000. Set `DATABASE_URL` and `DATABASE_CA_CERT` locally to use `/api/health`; the database client requires certificate-verified TLS.

## Railway deployment

See [RAILWAY.md](./RAILWAY.md). Configure `DATABASE_URL` using a Railway service reference. Never expose database or auth secrets through `NEXT_PUBLIC_*` variables.

Do not point a public domain at this application until the account flows, password recovery, database TLS, backups, migrations, security tests, feature parity, and customer-data reconciliation have passed. The Railway source and build configuration are staged for a private foundation deployment; no public domain has been assigned.

## Existing feature inventory

The original application contains personal 3D trees and customization, tree discovery and privacy settings, gift sending and scheduled reveal, notifications, event creation, moderation reports, and mobile shell scaffolding. These are being ported with equivalent or stronger ownership and privacy controls. The previous fixed gift opening date is being replaced with configurable campaign/event timing.
