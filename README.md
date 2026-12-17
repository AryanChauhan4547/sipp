<div align="center">

**Official Sipp repository** · [Aryan Chauhan](https://github.com/AryanChauhan4547) maintains [AryanChauhan4547/sipp](https://github.com/AryanChauhan4547/sipp).
Verify the owner and repository before installing a [release](https://github.com/AryanChauhan4547/sipp/releases). A fork is an independent copy and does not establish endorsement by the maintainer.


# Sipp

### [Preview Sipp on the web](https://aryanchauhan4547.github.io/sipp/) · iPhone, Android and desktop

[Features](#features) · [Architecture](#architecture) · [Run locally](#run-locally) · [Verification](#verification) · [Roadmap and limits](#roadmap-and-known-limits)

</div>

Sipp helps a person record drinks, follow a daily hydration goal, and review recent intake. The app combines a Skia liquid dashboard with motion, local storage, history views, reminder preferences, and an Expo native build configuration.

### Sipp 2.0 on iPhone

Tap a scheduled hydration reminder to record **250 ml of water**. Dismissing it, receiving it or tapping a test alert leaves intake unchanged. If you tap by mistake, remove the entry in Insights → Logs.

On supported iPhones, hold the Dynamic Island to see your progress and use **+250 ml**. With a Personal Team build this action opens Sipp to save the drink. The Lock Screen also shows the Live Activity. Enable notifications and sound in iOS Settings, then use Smart Reset Reminders → Test on lock screen in Sipp.

For a personal installation, connect your iPhone to a Mac with Xcode and a development certificate. After installing dependencies, run `npm run ios:personal`. Renew the build when its provisioning profile expires. Keep backups of your data before changing signing teams or uninstalling.

[Android test builds](https://github.com/AryanChauhan4547/sipp/actions/workflows/android-test-apk.yml) · [Web preview](https://aryanchauhan4547.github.io/sipp/) · [Privacy](PRIVACY.md)

## Install the web app

Open Sipp in Safari and use Share → Add to Home Screen, or use Install app in Chrome. Launch once online to cache the app. Use JSON export and restore to transfer your data between browsers or devices. Smart web reminders require the app to be open. Calendar downloads create independent fixed alerts. Native widgets and Live Activities require a native build.

Run `npm run build:pwa` to generate the GitHub Pages deployment under `dist` for the `/sipp/` base path. The Pages workflow publishes this directory with the privacy and support pages.

## Features

### Hydration tracking

- Set a daily intake goal and record timestamped drinks.
- Track actual millilitres for water, milk, electrolyte drinks, tea, coffee and soft drinks. Nutrient estimates scale with the amount logged. See [serving references](docs/support.html).
- Select a quick amount or hold the water button to pour.
- Review the timeline in Insights, expand a drink for details and remove incorrect entries.
- Grow Pip’s garden with daily progress and follow weekly and monthly plants.
- Export and restore Sipp data with a JSON backup.
- Calculate goal progress and streaks from locally stored history.

### Liquid motion and interaction

- Dual-layer Skia wave visualization follows daily goal progress.
- Gyroscope input adds a subtle liquid tilt on supported hardware; the UI falls back when a sensor is unavailable.
- Reanimated motion drives the display and rolling intake counters.
- Bubbles and goal-completion effects add feedback to water logging and progress.
- Haptic feedback accompanies supported interactions.

### History and preferences

- View seven-day and 30-day intake summaries, averages, and streak information.
- Choose a daily goal, reminder interval, quiet hours, auto-pause preference, and light or OLED-dark theme.
- Persist local hydration data and preferences with MMKV through a typed Zustand store.

## Technology and structure

- Expo and React Native with TypeScript
- Expo Router
- React Native Skia for liquid graphics and charts
- Reanimated and Gesture Handler
- Expo Sensors and Haptics
- MMKV-backed Zustand persistence
- Local reminders, ActivityKit and WidgetKit

The application uses Expo's prebuild workflow. Native projects are generated from app.config.ts and config plugins; keep native configuration changes in those sources so prebuild remains reproducible.

## Requirements

- Node.js compatible with the Expo SDK declared in package.json
- npm
- Android Studio and Android SDK for local Android builds
- Xcode and CocoaPods for local iOS builds on macOS
- A development build for native modules; Expo Go does not include the complete native dependency set

## Run locally

~~~bash
git clone https://github.com/AryanChauhan4547/sipp.git
cd sipp
npm ci
npx expo install --check
npx expo prebuild
~~~

Run on an available platform:

~~~bash
npx expo run:android
npx expo run:ios
~~~

On iOS, the second command requires macOS with Xcode installed and configured. A simulator or device is needed for interaction testing. Do not edit generated native projects as the only source of a configuration change; update app.config.ts or the relevant config plugin and regenerate.

## Verification

The repository provides these checks:

~~~bash
npx tsc --noEmit
npm test
npx expo export --platform ios
~~~

Run each check against the current revision and report its actual output. Static type checks, prebuild, and JavaScript bundle export do not verify native sensor behavior, notification delivery, or a clean runtime on a physical device. A simulator/device smoke test is still required for release readiness.

## Build profiles

The EAS configuration defines development and preview Android APK profiles, plus production Android App Bundle and iOS store build targets. For example:

~~~bash
npx eas-cli build --profile development --platform android
npx eas-cli build --profile preview --platform android
npx eas-cli build --profile production --platform all
~~~

A successful cloud build also depends on EAS account access and Android/iOS signing credentials. Review the current eas.json before requesting a build.

## Roadmap and known limits

- Alerts follow system permissions, sound settings and Focus. Test delivery on the target device.
- Personal Team builds lack shared App Group storage. The standalone widget provides a quick link while the Live Activity receives updates from Sipp.
- HealthKit and Health Connect are future integrations, not implemented health sync.
- Simulator/device interaction testing remains necessary for gyroscope fallback, haptics, navigation, persistence, and native startup.
- Intake calculations are wellness tracking aids and should not be treated as medical advice.

## Contributing

Focused fixes, accessibility improvements, documentation, and device verification are welcome.

1. Reproduce the issue on a named platform and build type.
2. Keep data calculations and time-zone behavior covered with tests.
3. Preserve Expo config-plugin and prebuild reproducibility.
4. Avoid logging sensitive user health or routine data.
5. In pull requests, list the platform, commands, and device/simulator checks actually run.

---

<div align="center">

Built with care for everyday hydration habits.

</div>
