# FUADSI Winter native shells

The native shells use Capacitor and load the production FUADSI Winter web app. The existing AppDeploy API/auth/database remain the backend. Railway is not part of this architecture.

## Android
1. Install Node.js 20+, Android Studio, and a supported JDK.
2. Add the Android platform with `npx cap add android` (the generated Android project is intentionally not checked in as a binary build).
3. Add the Firebase Android app for package `edu.fuadsi.winter` and place its downloaded `google-services.json` in `android/app/`.
4. Configure Firebase Cloud Messaging and the Android notification channel.
5. Run `npm install`, `npm run build`, `npx cap sync android`, then `npx cap open android`.
6. Test notification permission and delivery on a physical Android device, including force-closed and reboot cases.

## iOS
1. Use macOS with Xcode and an Apple Developer account.
2. Add the iOS platform with `npx cap add ios`.
3. Register bundle ID `edu.fuadsi.winter` in Apple Developer, enable Push Notifications and Background Modes, and configure APNs credentials in the push provider.
4. Set the correct signing team and distribution provisioning profile. The committed entitlement is a development placeholder and must be set to production for App Store distribution.
5. Run `npm install`, `npm run build`, `npx cap sync ios`, then `npx cap open ios`.
6. Test on a physical iPhone. Simulator testing does not prove APNs delivery.

## Push delivery caveat
The web app already supports AppDeploy-managed web push. Native APNs/FCM delivery needs the matching Firebase/APNs provider credentials and an authenticated native-device registration path. Do not claim native push is production-ready until those credentials are configured and end-to-end tests pass. No secrets belong in this repository.
