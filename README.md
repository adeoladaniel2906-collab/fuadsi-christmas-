# FUADSI Winter

FUADSI Winter is a Christmas tree and gift-sharing experience for the FUADSI community.

## Hosting and backend direction

**Railway is the sole hosting and backend deployment platform for this project.** The intended production architecture is:

- **Railway** for the web application, API services, scheduled jobs and deployment.
- **Railway PostgreSQL** for durable application data.
- **Railway-hosted authentication service** for identity and sessions.
- **GitHub** for source control, review and deployment-triggering commits.

AppDeploy is a legacy platform and must not be used for new development, hosting, authentication, storage or notifications.

> **Migration status:** The repository is being migrated. The current frontend and backend source still contain legacy AppDeploy imports and API calls, so this README does not claim that the Railway migration is complete or that the current web service is production-ready. Railway's web build has not yet passed. Do not direct users to a production URL until the migration and release checks below pass.

> **Authentication blocker:** The Railway-hosted Better Auth service also still contains a hard-coded legacy AppDeploy frontend origin and JWT audience. Those values must be replaced with the verified Railway application origin and audience as part of the auth cutover. They have deliberately not been changed in production because doing so before the frontend is ready would break the current sign-in flow.

## Product features

- Individual student-owned 3D Christmas trees with saved personalisation.
- Procedural evergreen tree model, ornaments, lights, star topper, gifts and exploded-layer inspection.
- Campus tree discovery and student/tree search.
- Gift messages with a server-enforced reveal schedule.
- Durable in-app notifications and realtime inbox updates.
- Tree visibility: public, unlisted and private.
- Gift controls: accept/disable gifts, hide sender names, show/hide the gift wall.
- Student-submitted tree reports for moderation review.
- Campus event listing and creator-controlled event removal.
- Responsive interface and reduced mobile 3D rendering load.
- Planned: **Speak to your future self**, with private scheduled prompts and goal reflection. This feature must not be considered shipped until its Railway implementation and reminder delivery have been tested.

## Local development

Requirements: Node.js 22.12 or newer and npm.

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```

Railway should use the Node version pinned in `.nvmrc`, run `npm ci` when a lockfile is present (otherwise `npm install`), run `npm run build`, and start the preview server on Railway's `PORT`.

## Security requirements

- Keep database credentials, auth secrets, signing keys, push credentials and provider API keys in Railway variables or an approved secret manager. Never commit secrets or expose them through `VITE_*` variables.
- Enforce authentication and ownership checks on the server for every private or mutating operation. A hidden UI control is not authorization.
- Validate request bodies, identifiers, dates, lengths and allowed enum values on the server.
- Use parameterized database operations and least-privilege database credentials.
- Use secure, HTTP-only, same-site session cookies and verify issuer, audience, expiry and origin for auth handoffs.
- Apply rate limits to authentication, reports, gifts and other abuse-prone endpoints.
- Keep migrations versioned, reviewable and reversible where possible. Back up production PostgreSQL before schema or data changes.
- Do not log passwords, session tokens, reset tokens, private messages or secret values.
- Run dependency and secret scans; never commit Firebase, APNs, signing or database credentials.
- Test cross-user isolation, private-tree access, gift permissions, event ownership and notification ownership before release.

## Migration and release gates

1. Remove all AppDeploy SDK imports, environment variables, API calls and platform-specific build assumptions from the frontend and backend.
2. Implement the Railway API and PostgreSQL schema with reviewed migrations and explicit ownership constraints.
3. Connect the frontend to the Railway authentication service and test signup, sign-in, sign-out, session refresh and password reset.
4. Establish a verified export and migration path for existing users and application records before switching production traffic. Do not assume legacy data has migrated.
5. Implement scheduled jobs and durable in-app reminders for Speak to your future self. Email and push delivery require configured providers and verified delivery tests.
6. Run production builds, unit/integration tests, database policy tests, security checks and end-to-end tests.
7. Deploy to Railway, verify health checks and public routing, then test with separate user accounts before announcing availability.

## Existing data preservation

The Railway PostgreSQL instance must not be treated as a copy of the legacy application's data. Existing accounts, trees, gifts, messages, events and notifications require a verified export and migration. Never delete or overwrite the source data as part of routine deployment. If no export is available, the migration must clearly report that those records have not been transferred.

## Native mobile shells

Capacitor scaffolding is provided for Android and iOS. Native push notifications are not production-ready until Firebase Cloud Messaging and APNs credentials, authenticated device-token registration, and physical-device background/terminated-state tests are complete.

See [native/README.md](native/README.md) for setup steps.

## Project status

Railway is the target and sole deployment platform. The web service, auth integration, database schema, legacy-data migration, scheduled jobs and end-to-end release checks remain gated on the migration work above. Do not describe the project as fully migrated until those gates pass.
