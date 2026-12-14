# Sipp release runbook

Use the repository root and the committed npm lockfile. Native projects are generated. Save any local native changes before clean prebuild.

## Verification

```sh
npm ci
npx tsc --noEmit
npm test
npm run lint
npx expo-doctor
npx expo prebuild --clean
```

Full iOS installation needs macOS, full Xcode with a simulator runtime and CocoaPods. For generation only use `npx expo prebuild --clean --no-install`.

## iOS and Dynamic Island

```sh
xcrun simctl list devices available
npx expo run:ios --device
```

Select an iPhone simulator with Dynamic Island and iOS 17 or later, such as iPhone 15 Pro. For the default simulator run `npx expo run:ios`. Use a native build with the widget extension embedded.

1. Complete onboarding, allow notifications and enable Live Activities. Log a glass below goal. Background Sipp and inspect the compact and expanded Island and Lock Screen. Minimal presentation is system controlled.
2. Add small and medium Sipp widgets. Check light and dark appearances. Tap +250 ml, reopen Sipp twice and verify exactly one new water entry per tap.
3. Apply each boost and verify that the goal rises by 500 and 400 ml. Reach the goal and check that the activity ends while the widget retains the final total. Check rollover after midnight.
4. Verify quiet hours, denied notification access and time-sensitive delivery on a physical phone. The iOS scheduler queues up to 48 alerts and refills on sync or interactive logging. Open Sipp to replenish an exhausted queue.

## EAS setup

```sh
npx eas-cli@latest login
npx eas-cli@latest whoami
npx eas-cli@latest init
npx eas-cli@latest project:info
```

Link the existing aryan4547s-team/sipp project. Before signing iOS, set APPLE_TEAM_ID to your real developer team ID. Register group.com.sipp.hydration on both com.sipp.hydration and com.sipp.hydration.liveactivity, enable Time Sensitive Notifications on the app and refresh provisioning profiles. Confirm both archived bundles contain PrivacyInfo.xcprivacy.

## Standalone Android preview

```sh
npx eas-cli@latest build -p android --profile preview
```

Open the completed build link on Android and install the APK. No Metro server is required. Alternatively download the APK as Sipp.apk and use USB debugging:

```sh
adb install -r Sipp.apk
```

Check progress, +250 ml, Snooze 15m, optional alarm access and quiet hours with the screen locked.

## Android widget smoke test

For a local ARM64 test phone or emulator with JDK 17 and Android SDK installed, use the standalone release variant. The generated project uses the test signing key. Keep an exported JSON backup before switching between builds signed with different keys.

```sh
npx expo prebuild --clean --platform android
(cd android && NODE_ENV=production ./gradlew -PreactNativeArchitectures=arm64-v8a :app:assembleDebug :app:assembleRelease)
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

1. Open Sipp, enable notifications and reminders, then place Hero Tracker, Quick-Add, Hydro Ring and Drink Reminder on the launcher.
2. Leave Sipp in the background. Select Electrolytes on Hero and tap 250 ml. Expect 300 ml of net hydration on the widgets and a 250 ml Electrolytes log in Sipp. The Home button stays Water.
3. Tap Quick-Add 200 ml, toggle Log Now to 500 ml, then log once. All gauges should update without opening Sipp. Snooze 1h should move the next alert past quiet hours if needed.
4. Open Custom and choose a drink. Use the My Vessels tab to save a new capacity, then swipe the Today water dial to select it. Reopen Sipp twice to check for duplicates. Check goal pause, midnight rollover and each widget after reboot.

## Store builds

```sh
npx eas-cli@latest build -p android --profile production
npx eas-cli@latest build -p ios --profile production
```

Download the signed AAB and IPA from their build pages. Before submission publish docs/ and verify the privacy and support links in src/config/links.ts. Check store disclosures against the archived SDKs.
