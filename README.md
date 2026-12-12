# Sipp

Sipp is an Expo and TypeScript hydration tracker. Phase 1 includes a working hydration dashboard, a synchronous MMKV-backed Zustand store, hydration math, and build configuration for Android and iOS.

## Requirements

- Node.js 20 or newer
- Android Studio and an Android SDK for local Android builds
- Xcode and CocoaPods for local iOS builds

## Install and run

```sh
npm install
npx expo install --check
npx expo prebuild
npx expo run:android
```

For a local iOS build, run `npx expo run:ios` on macOS after installing CocoaPods. Native modules require a development build; Expo Go does not include Sipp's complete native dependency set.

## Cloud builds

```sh
npx eas-cli build --profile development --platform android
npx eas-cli build --profile preview --platform android
npx eas-cli build --profile production --platform all
```

The development and preview Android profiles produce APKs. The production profile produces an Android App Bundle and an iOS App Store archive.

## Phase 1 verification

```sh
npx tsc --noEmit
npm test -- --runInBand
```

## Native configuration

`app.config.ts` defines Sipp's identifiers, icon, splash screen, and config plugins. `plugins/with-sipp-native.js` adds notification and alarm permissions to the generated Android manifest, enables ActivityKit live activities, and adds the `group.com.sipp.hydration` App Group entitlement. Run `npx expo prebuild` after changing native configuration so generated projects remain reproducible.
