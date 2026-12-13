# Sipp Runbook

## iOS Simulator

```sh
npx expo run:ios
```

For a fresh native tree, generate it first with `npx expo prebuild --platform ios`.

## Android preview APK

For device testing without an Expo account, each non-documentation push to `main` builds a debug-signed APK and attaches it to a private prerelease in the Sipp repository. Open **Releases**, select the newest `android-test-*` prerelease, and download `Sipp-Android-<run>.apk`. On the phone, open the downloaded APK and allow installation for the browser or file manager when Android asks. This build is for sideload testing, not a Play Store release.

To build the same test APK locally when the Android SDK is installed:

```sh
npm ci
npx expo prebuild --platform android --clean --no-install
cd android && ./gradlew --no-daemon :app:assembleRelease
```

The APK is written to `android/app/build/outputs/apk/release/app-release.apk`.

An EAS preview build remains available when Expo sign-in is set up:

```sh
npx eas-cli@latest build -p android --profile preview
npx eas-cli@latest build:download -p android
```

The download command prompts you to select the completed Android build; choose the preview build to save its APK locally.

## Store builds

```sh
npx eas-cli@latest build -p android --profile production
npx eas-cli@latest build -p ios --profile production
```

The production profile produces an Android `.aab` and iOS `.ipa`. Run `npx eas-cli@latest login` and `npx eas-cli@latest build:configure` once before the first cloud build. iOS signing also needs the Apple Developer Team ID set as `ios.appleTeamId` in `app.config.ts` and valid EAS signing credentials.
