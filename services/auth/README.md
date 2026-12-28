# Novara Better Auth service

This source is the repository-managed version of the existing Railway Bun/Better Auth function. It is **not deployed automatically by this commit**. Production auth remains unchanged until the Next.js client, JWT verification and domain are ready for a coordinated cutover.

## Required Railway variables

- `BETTER_AUTH_URL`: canonical HTTPS Novara web origin. It must exactly equal `APP_ORIGIN`; this is the JWT issuer and OAuth callback origin.
- `BETTER_AUTH_SECRET`: existing Better Auth secret. Preserve it during source migration so existing account/session continuity is not accidentally broken.
- `DATABASE_URL`: Railway private Postgres connection reference.
- `AUTH_SERVICE_URL`: private Railway service URL, e.g. `http://winter-auth.railway.internal:3000`. Production must use the `.railway.internal` host over Railway's encrypted private network.
- `DATABASE_CA_CERT`: the public PEM root CA from the Railway SSL Postgres volume. The service verifies the database certificate and hostname; it does not disable certificate validation.
- `APP_ORIGIN`: exact HTTPS origin of the Novara web application, with no path or trailing slash.
- `AUTH_JWT_ISSUER`: must exactly equal `BETTER_AUTH_URL`.
- `AUTH_JWT_AUDIENCE`: stable API audience shared with the Next.js server verifier (planned value: `novara-api`).
- Optional Google OAuth variables: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
- Password recovery delivery: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`. Keep the web build flag `NEXT_PUBLIC_PASSWORD_RESET_ENABLED=false` until the sender domain is verified and reset delivery is tested.
- Public web build flags: `NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED` is true only after Google credentials and callback registration are verified.

## Security requirements

- Keep the existing `BETTER_AUTH_SECRET` and JWKS private signing material. Never print them or put them in Git.
- Keep the current auth database and all user/session rows. Do not run Better Auth migrations or alter its schema during the web foundation rollout.
- Keep `winter_oauth_handoffs` during the transition; it is an internal compatibility table and must not be dropped until the new auth handoff flow has been tested and old handoffs have expired.
- The one-time OAuth handoff code is short-lived and single-use. Do not return long-lived session credentials in redirect URLs.
- Only the exact `APP_ORIGIN` is trusted for browser CORS and Better Auth origins. The browser uses `/api/auth/*` on the Novara origin; Next.js forwards these requests privately to the auth service. This avoids third-party-cookie failures and keeps the auth service off the browser-facing request path. The Next.js server also fetches the token endpoint and JWKS directly over the private Railway network.
- The database TLS connection requires a trusted CA and `rejectUnauthorized: true`. Railway's private WireGuard network is not a reason to disable certificate validation. Session cookies are HttpOnly, Secure and SameSite=Lax; the OAuth callback is a top-level GET through the same Novara origin.
- The Better Auth JWT plugin does not emit `set-auth-jwt`; the browser-facing proxy strips both `set-auth-jwt` and `set-auth-token` headers and blocks `/api/auth/token`, including encoded path variants. The token endpoint is called only by the Next.js server over the private network.
- Password reset requests use generic responses to avoid account enumeration. The Resend sender must be verified and delivery tested before enabling the recovery UI. Current email verification is disabled for initial integration testing; verified-email enforcement must be enabled before public customer launch.
- JWT validation in the Next.js server must check signature, `iss`, `aud`, expiry and accepted algorithms. Never trust decoded JWT claims without signature verification. The bearer plugin is intentionally not enabled.

## Cutover gate

Do not update the live Railway function until:
1. Novara has a stable HTTPS domain.
2. The Next.js server verifier is implemented and tests pass against this issuer, audience and JWKS endpoint.
3. Registration, password login, Google OAuth (if enabled), sign-out, session expiry and account recovery are tested end-to-end.
4. The Railway Postgres CA has been retrieved and fingerprint-verified against the database boot logs.
5. The existing `BETTER_AUTH_SECRET`, JWKS and database rows are preserved.
6. A rollback path to the currently live auth function is documented.

No auth deployment, secret rotation, origin change or production database migration is included in this repository change.
