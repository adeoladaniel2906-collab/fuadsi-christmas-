# FUADSI Winter native shells

The Android and iOS shells use Capacitor and load the FUADSI Winter frontend hosted on Railway. Railway is the target backend deployment platform; do not configure AppDeploy endpoints or SDKs.

## Android

1. Install Node.js 22.12+, Android Studio and a supported JDK.
2. Add the Android platform with `npx cap add android` if the generated project is not present.
3. Register the Android app with Firebase Cloud Messaging and configure its credentials outside Git.
4. Run `npm ci`, `npm run build`, `npx cap sync android`, then `npx cap open android`.
5. Test permissions, token registration, foreground/background delivery, force-stop behavior and reboot behavior on a physical device.

## iOS

1. Use macOS with Xcode and an Apple Developer account.
2. Add the iOS platform with `npx cap add ios` if the generated project is not present.
3. Register the bundle ID, enable Push Notifications and Background Modes, and configure APNs credentials in the delivery provider.
4. Run `npm ci`, `npm run build`, `npx cap sync ios`, then `npx cap open ios`.
5. Test on a physical iPhone. Simulator testing does not prove APNs delivery.

## Security and readiness

- Never commit `google-services.json`, APNs keys, signing certificates, provisioning profiles or provider secrets.
- Keep Railway API credentials server-side. Do not embed database credentials or private auth keys in the native bundle.
- Native push is not production-ready until an authenticated device-registration endpoint, provider configuration and physical-device delivery tests pass.
- In-app reminders must remain durable if push delivery is unavailable.
- Do not report delivery success without provider confirmation.
