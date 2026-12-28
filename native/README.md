# FUADSI Winter native shells

The Android and iOS shells use Capacitor to load the FUADSI Winter web application. Railway is the sole target hosting and backend platform. The native shells must use the Railway-hosted application and API; do not add AppDeploy dependencies or endpoints.

## Android

1. Install Node.js 22.12+, Android Studio and a supported JDK.
2. Add the Android platform with `npx cap add android` if the generated project is not present.
3. Register the Android application in Firebase and configure Firebase Cloud Messaging.
4. Keep `google-services.json` out of Git if it contains project credentials; provide it only in the appropriate local/build environment.
5. Run `npm install`, `npm run build`, `npx cap sync android`, then `npx cap open android`.
6. Test notification permission, delivery, app resume, force-closed behavior and reboot behavior on a physical Android device.

## iOS

1. Use macOS with Xcode and an Apple Developer account.
2. Add the iOS platform with `npx cap add ios` if the generated project is not present.
3. Register the bundle identifier in Apple Developer, enable Push Notifications and Background Modes, and configure APNs credentials in the delivery provider.
4. Set the correct signing team and distribution provisioning profile.
5. Run `npm install`, `npm run build`, `npx cap sync ios`, then `npx cap open ios`.
6. Test on a physical iPhone. Simulator testing does not prove APNs delivery.

## Push delivery status

Native APNs/FCM delivery is not production-ready until provider credentials, authenticated device-token registration, server-side delivery, retry handling and physical-device background/terminated-state tests pass. Web push and native push are separate delivery paths. Do not commit APNs keys, signing certificates, Firebase service-account files or other secrets.

## Railway deployment

The web application is built and hosted on Railway. Configure the public Railway URL through the app's approved runtime configuration; never embed private API keys or database credentials in the mobile bundle. Verify the deployed API origin and authentication redirect allowlist before producing signed builds.
