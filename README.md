# FUADSI Winter

A Christmas tree and gift-sharing experience for the FUADSI community.

## Live app
https://fuadsi-winter-2tpoa1.v2.appdeploy.ai/

## Product features
- Individual student-owned 3D Christmas trees with saved personalisation.
- Procedural evergreen tree model, ornaments, lights, star topper, gifts and exploded-layer inspection.
- Campus tree discovery and student/tree search.
- Gift messages with a server-enforced reveal schedule.
- Durable in-app notifications, realtime inbox updates and opt-in web push.
- Tree visibility: public, unlisted and private.
- Gift controls: accept/disable gifts, hide sender names, show/hide the gift wall.
- Student-submitted tree reports saved for moderation review.
- Campus event listing and community event creation/removal by the event creator.
- Responsive interface and reduced mobile 3D rendering load.

## Architecture
AppDeploy remains the managed authentication, API and database provider. Railway is not used as the backend. The user-facing brand is FUADSI Winter; infrastructure names are not part of the product UI.

## Native mobile shells
Capacitor scaffolding is included for Android (Kotlin) and iOS (Swift). The native shells load the current hosted frontend and keep AppDeploy as the backend.

Native push is **not production-ready** until Firebase Cloud Messaging credentials for Android and APNs credentials for iOS are configured, a native token registration path is connected to the delivery provider, and physical-device background/terminated-state tests pass. Do not commit `google-services.json`, APNs keys, signing certificates or secrets.

See [native/README.md](native/README.md) for setup steps.

## Release checks still required
- Exercise public, unlisted and private tree access with separate student accounts.
- Verify gift permissions, anonymous sender display and hidden gift-wall behavior.
- Test event creation and creator-only removal across accounts.
- Test push delivery on Android and iOS physical devices with the required credentials.
- Generate signed Android and iOS release builds and test app lifecycle behavior.
a new feature is coming about speak to your future self you ask your future self a question and the app reminds you the following year which is  2028 you see those questions and you answer yourself whether you have fulfilled your goals 
