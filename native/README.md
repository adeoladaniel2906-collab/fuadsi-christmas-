# Novara native shells

The Android and iOS Capacitor projects retain their existing application identifier for upgrade compatibility. The visible product name is Novara. Do not change the bundle/application ID until existing installed-user migration and store-transfer implications have been reviewed.

## Hosted runtime

Novara uses Next.js server features and cannot be deployed as a static Capacitor export. Native builds must load the deployed Railway web application using `CAPACITOR_SERVER_URL`.

Before syncing either platform:
1. Deploy and verify the Next.js application on Railway.
2. Assign and verify the intended Novara public domain.
3. Set `CAPACITOR_SERVER_URL` to that HTTPS domain in the local build environment.
4. Run `npm run build` and `npx cap sync android` or `npx cap sync ios`.
5. Confirm the built shell loads the new Novara domain and does not reference the retired hosted frontend.

Without `CAPACITOR_SERVER_URL`, the native shells are not release-ready. Do not point them back to the retired AppDeploy URL.

## Android

1. Install Node.js 22.12+, Android Studio, and a supported JDK.
2. Keep package ID `edu.fuadsi.winter` for now to preserve existing installation identity.
3. Configure Firebase Cloud Messaging and the Android notification channel only after the Railway device-registration and delivery APIs are implemented.
4. Never commit `google-services.json`, signing keys, or service credentials.
5. Test notification delivery on a physical Android device, including background, force-closed, and reboot scenarios.

## iOS

1. Use macOS with Xcode and an Apple Developer account.
2. Keep the existing bundle ID until upgrade compatibility and App Store implications are reviewed.
3. Configure APNs credentials and authenticated native-device registration only after the Railway notification delivery service is implemented.
4. Set the correct signing team and distribution provisioning profile.
5. Test on a physical iPhone. Simulator testing does not prove APNs delivery.

## Push delivery status

Native APNs/FCM delivery is not production-ready. It requires provider credentials, authenticated device registration, a durable delivery worker, retries, and physical-device tests. Do not claim push is operational until end-to-end delivery succeeds.
