# Sipp

Sipp is a native Expo and TypeScript hydration tracker. It pairs a fluid hydration dashboard with daily history, drink logging, and personal reminder preferences.

## Current features

- True OLED dark and crisp light themes
- Animated Skia water waves, gyroscope tilt, bubbles, and goal celebration
- Quick and custom drink logging with hydration multipliers and haptics
- Rolling intake, goal, and percentage counters
- Seven- and 30-day history charts, streaks, daily averages, and swipe-to-delete logs
- Daily goal, reminder interval, quiet hours, auto-pause preference, and theme controls
- MMKV-backed Zustand storage

Reminder preferences are stored in the app. OS notification scheduling and delivery still need to be connected before reminders can be treated as active notifications.

## Requirements

- Node.js version compatible with the Expo SDK in `package.json`
- Xcode and CocoaPods for local iOS builds
- Android Studio and an Android SDK for local Android builds

Sipp includes native modules for storage, Skia, sensors, and motion. Use a development build; Expo Go does not include the full native dependency set.

## Install and run

```sh
npm ci
npx expo install --check
npx expo prebuild
```

Then launch the app on an available simulator or device:

```sh
npx expo run:ios
# or
npx expo run:android
```

## Verification

```sh
npx tsc --noEmit
npx expo export --platform ios
```

Run native builds on a machine with the required platform toolchain. The current UI revision has passed TypeScript, Expo prebuild, and iOS bundle export checks; a simulator/device runtime check is still pending.

## Cloud builds

```sh
npx eas-cli build --profile development --platform android
npx eas-cli build --profile preview --platform android
npx eas-cli build --profile production --platform all
```

The EAS profiles are configured for Android APKs in development and preview, plus an Android App Bundle and iOS store build in production. EAS signing credentials and account access are required to produce installable store artifacts.

## Native configuration

`app.config.ts` and the config plugins define Sipp's identifiers, icons, splash screen, Android notification/alarm permissions, iOS App Group, and Live Activity target. Generated `ios/` and `android/` projects are produced by `npx expo prebuild`; edit the Expo configuration or plugins so native changes remain reproducible.
