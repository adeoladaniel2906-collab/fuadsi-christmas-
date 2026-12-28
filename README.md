# Novara

Novara is the next-generation product replacing the former FUADSI Winter experience. It is being rebuilt as a general-audience product, not a school-only application.

## Product direction

The initial experience includes personal 3D trees, shared gifts and messages, discovery, events, notifications, and the planned **Speak to your future self** feature. The long-term brand is Novara. Final visual identity and logo are intentionally pending the design direction supplied by the product owner.

## Target architecture

- Next.js App Router and TypeScript.
- Railway as the hosting and application platform.
- Railway PostgreSQL as the application database.
- Railway-hosted Better Auth for account identity and sessions.
- Server-side authorization and database access.
- Railway worker/cron for scheduled reminders and future-self capsule opening.
- Capacitor Android/iOS shells after the hosted application is stable.

## Current migration status

The repository still contains the original Vite/React application and AppDeploy-dependent backend as a reference during the port. The new Next.js foundation is being introduced on a separate migration branch.

The new foundation currently includes:
- Next.js App Router entry point and Novara metadata.
- Node.js 22.12+ runtime requirement.
- Standalone Railway deployment output.
- Server-only PostgreSQL pool and a database health endpoint.
- Basic security response headers.
- An environment-variable template and Railway deployment notes.

**This is not yet a production-ready public release.** Registration, login, password recovery, authorization, data migration, the full feature port, and production deployment verification remain incomplete.

## Customer data preservation

No legacy customer records have been deleted or overwritten. No customer data has been declared migrated. A verified export and reconciliation process is required before identity linking or production cutover. The existing Railway Better Auth records must also be preserved.

## Local development

Requirements: Node.js 22.12+ and npm.

```bash
cp .env.example .env.local
npm install
npm run dev
```

The app starts on port 3000. The `/api/health` endpoint reports whether the web process can connect to PostgreSQL.

## Railway deployment

See [RAILWAY.md](./RAILWAY.md). Configure `DATABASE_URL` using a Railway service reference. Never expose database or auth secrets through `NEXT_PUBLIC_*` variables.

Do not point the public domain at this application until the dependency lockfile, build checks, database migrations, account flows, security tests, and customer-data reconciliation have passed.

## Existing feature inventory

The original application contains personal 3D trees and customization, tree discovery and privacy settings, gift sending and scheduled reveal, notifications, event creation, moderation reports, and mobile shell scaffolding. These are being ported with equivalent or stronger ownership and privacy controls. The previous fixed gift opening date is being replaced with configurable campaign/event timing.
