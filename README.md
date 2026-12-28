# FUADSI Winter

A Christmas tree and gift-sharing experience for the FUADSI community.

## Hosting and backend direction

**Railway is the sole target platform for application hosting and backend deployment.** The production architecture is being migrated to Railway services:

- `winter-web`: Vite/React frontend, served by a Node.js production process.
- `winter-auth`: authentication service.
- `Postgres`: persistent application database.
- Railway private networking and service-to-service environment references for backend connections.

AppDeploy is not an approved hosting, authentication, API, database, or deployment dependency for the target architecture. Do not deploy new work to AppDeploy or add AppDeploy SDKs.

> **Migration status:** the Railway services exist, but the repository's current application source still contains legacy `@appdeploy/client` and `@appdeploy/sdk` imports. The web service has not yet completed a successful Railway build, and the existing application records have not been verified as migrated. Therefore this repository must not be described as fully migrated or production-ready on Railway until those blockers are resolved and end-to-end checks pass.

## Product features

- Individual student-owned 3D Christmas trees with saved personalisation.
- Procedural evergreen tree model, ornaments, lights, star topper, gifts and exploded-layer inspection.
- Campus tree discovery and student/tree search.
- Gift messages with a server-enforced reveal schedule.
- Durable in-app notifications, realtime inbox updates and opt-in web push (delivery provider migration and verification required).
- Tree visibility: public, unlisted and private.
- Gift controls: accept/disable gifts, hide sender names, show/hide the gift wall.
- Student-submitted tree reports saved for moderation review.
- Campus event listing and community event creation/removal by the event creator.
- Responsive interface and reduced mobile 3D rendering load.
- **Speak to your future self:** planned scheduled question-and-goal capsules, private until their chosen opening date, with durable reminders and reflection after opening. Do not mark this feature complete until its Railway implementation and delivery tests pass.

## Local development

Requirements: Node.js 22.12 or newer and npm.

```bash
npm ci
npm run build
npm run dev
```

The production web service must bind to `0.0.0.0` and Railway's injected `PORT`. Configure secrets only in Railway service variables; never commit `.env` files or credentials.

## Railway deployment

The Railway project uses the `production` environment and the services `winter-web`, `winter-auth`, and `Postgres`.

Before enabling production traffic:

1. Remove all legacy AppDeploy imports and replace authentication, API, realtime, notification and persistence calls with the Railway services.
2. Add and review versioned PostgreSQL migrations. Back up the database before applying migrations.
3. Migrate legacy user identities and application records only from a verified export. Do not reset, overwrite, or silently discard existing accounts, trees, gifts, messages, events or notification records.
4. Keep database credentials, auth secrets, signing keys and provider credentials in Railway variables. Never expose server secrets through `VITE_*` variables or browser bundles.
5. Enforce authentication and ownership checks on every private read and write. Validate and bound all input, use parameterized SQL, rate-limit sensitive endpoints, and avoid leaking internal errors.
6. Run unit, integration, authorization/RLS, migration, build and end-to-end tests before promoting a deployment.
7. Verify sign-up, existing-user sign-in, password reset, session expiry/revocation, cross-account access denial, gift reveal timing, tree privacy, event ownership and notification behavior on the deployed Railway URL.
8. Generate a Railway public domain only after the service starts and passes its health check.

## Security and data protection

- Server-side secrets only; never commit tokens, passwords, private keys, Firebase configuration secrets or database URLs.
- Least-privilege database roles and explicit ownership predicates for every user-scoped operation.
- Parameterized queries, schema validation, payload-size limits and safe error responses.
- Secure, HTTP-only, same-site cookies where cookie sessions are used; validate origin/CSRF protections for state-changing requests.
- Password reset tokens must be single-use, short-lived and stored safely.
- Restrict CORS to approved origins; use HTTPS in production.
- Audit dependencies and Git history for exposed credentials. Rotate any credential that was ever committed.
- Back up PostgreSQL before schema or data changes and test restoration.
- Never claim an email, web push or native push was delivered unless the provider confirms it. Keep in-app reminders as the durable fallback.

## Native mobile shells

Capacitor scaffolding is included for Android and iOS. Native builds and push delivery are not production-ready until the Railway web/API integration, device registration, FCM/APNs credentials and physical-device lifecycle tests are complete.

See [native/README.md](native/README.md) for setup steps.

## Release gates

A release is blocked if any of the following is true:

- The Railway production build fails or health checks fail.
- Any AppDeploy dependency remains in the application runtime.
- Existing accounts or application data are unaccounted for.
- Cross-user authorization tests fail.
- Secrets appear in client bundles, logs or Git history.
- Migrations have not been backed up, reviewed and tested.
- Critical signup, sign-in, reset, tree, gift, event or notification flows fail.
