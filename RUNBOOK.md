# Sipp Runbook

## iOS Simulator

```sh
npx expo run:ios
```

For a fresh native tree, generate it first with `npx expo prebuild --platform ios`.

## Android preview APK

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
