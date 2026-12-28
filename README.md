# FUADSI Winter

A Christmas tree and gift-sharing experience for the FUADSI community.

## Live app
https://fuadsi-winter-2tpoa1.v2.appdeploy.ai/

## Product features
- Individual student-owned 3D Christmas trees with saved personalisation.
- Procedural evergreen tree model, ornaments, lights, star topper, gifts and exploded-layer inspection.
- Campus tree discovery and student/tree search.
- Gift messages with a server-enforced reveal schedule.
- Durable in-app notifications, realtime inbox updates and opt-in web push for linked legacy accounts.
- Tree visibility: public, unlisted and private.
- Gift controls: accept/disable gifts, hide sender names, show/hide the gift wall.
- Student-submitted tree reports saved for moderation review.
- Campus event listing and community event creation/removal by the event creator.
- Personal activity history and private student notes.
- Responsive interface and reduced mobile 3D rendering load.

## Architecture
- Railway hosts the Better Auth student identity service and a dedicated PostgreSQL database for authentication records only.
- Student email/password registration and sign-in are handled by Railway. Google OAuth is wired into the service and becomes available when the Google OAuth client credentials are configured.
- AppDeploy remains the application API and application database for trees, gifts, events, notes, reports and notifications.
- The AppDeploy backend verifies Railway-issued JWTs through the auth service's JWKS endpoint. It does not trust browser-supplied user IDs.
- Existing AppDeploy accounts can be linked once to a Railway account using the same email and an authenticated legacy session. This preserves existing tree and gift ownership; accounts are not matched by email alone.
- New students do not need an AppDeploy account. The AppDeploy login flow is retained only for optional recovery/linking of old account data.
- New Railway accounts use the durable in-app notification inbox with periodic refresh. AppDeploy realtime and push remain available to users who link an existing AppDeploy identity.

The hosted frontend remains at the AppDeploy app URL while authentication is served by Railway. No Supabase project is used by FUADSI Winter.

## Authentication configuration
The Railway service is named `winter-auth`. Its deployable function source is tracked at `railway/winter-auth/index.ts`. Configure these variables on that service to enable Google sign-in:
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`

Google's authorised redirect URI must be:
`https://winter-auth-production.up.railway.app/api/auth/callback/google`

Email verification and password-reset email delivery require an email provider to be configured before those flows can be enabled. Email/password registration currently works without sending verification mail.

## Native mobile shells
Capacitor scaffolding is included for Android (Kotlin) and iOS (Swift). The native shells load the current hosted frontend and keep AppDeploy as the application backend.

Native push is not production-ready until Firebase Cloud Messaging credentials for Android and APNs credentials for iOS are configured, a native token registration path is connected to the delivery provider, and physical-device background/terminated-state tests pass. Do not commit `google-services.json`, APNs keys, signing certificates or secrets.

See [native/README.md](native/README.md) for setup steps.

## Release checks still required
- Complete a live two-account registration/sign-in/switch test.
- Configure Google OAuth credentials and verify the Google callback flow.
- Configure an email delivery provider before enabling verification and password-reset mail.
- Exercise public, unlisted and private tree access with separate student accounts.
- Verify gift permissions, anonymous sender display and hidden gift-wall behavior.
- Test event creation and creator-only removal across accounts.
- Test push delivery on Android and iOS physical devices with the required credentials.
- Generate signed Android and iOS release builds and test app lifecycle behavior.
a new feature is coming about speak to your future self you ask your future self a question and the app reminds you the following year which is  2028 you see those questions and you answer yourself whether you have fulfilled your goals 
