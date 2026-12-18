#!/usr/bin/env bash
# This script controls only the one emulator it starts on a disposable CI runner.
set -euo pipefail

apk=${1:?APK path is required}
: "${EXPECTED_API:?Android API integer is required}" "${IMAGE:?Android system image is required}"
: "${RUNNER_TEMP:?Runner temporary directory is required}" "${ANDROID_HOME:?Android SDK is required}"
package=com.sipp.hydration
serial=emulator-5554
export ANDROID_AVD_HOME="$RUNNER_TEMP/sipp-avd"
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
mkdir -p "$ANDROID_AVD_HOME"
sha256sum --check "$apk.sha256"
sudo chmod a+rw /dev/kvm
sdkmanager --install emulator platform-tools "$IMAGE"
printf 'no\n' | avdmanager create avd -n sipp -p "$ANDROID_AVD_HOME/sipp.avd" -k "$IMAGE"
test -f "$ANDROID_AVD_HOME/sipp.avd/config.ini"
# Some command-line tools still write the pointer under ~/.android/avd even
# with ANDROID_AVD_HOME set. Give this emulator an explicit job-local pointer.
target=${IMAGE#*;}
target=${target%%;*}
printf 'avd.ini.encoding=UTF-8\npath=%s/sipp.avd\ntarget=%s\n' "$ANDROID_AVD_HOME" "$target" \
  > "$ANDROID_AVD_HOME/sipp.ini"
timeout 15 emulator -list-avds | grep -Fx sipp
emulator -avd sipp -port 5554 -no-window -no-audio -no-snapshot -no-boot-anim -gpu swiftshader \
  > "$RUNNER_TEMP/sipp-emulator.log" 2>&1 &
emulator_pid=$!

device() { timeout 20 adb -s "$serial" "$@"; }
cleanup() {
  status=$?
  trap - EXIT
  if [ "$status" -ne 0 ]; then
    tail -40 "$RUNNER_TEMP/sipp-emulator.log" || true
    device logcat -b crash -d || true
    device logcat -d -s ReactNativeJS:E AndroidRuntime:E || true
  fi
  device emu kill >/dev/null 2>&1 || kill "$emulator_pid" 2>/dev/null || true
  exit "$status"
}
trap cleanup EXIT

timeout 180 adb -s "$serial" wait-for-device
timeout 240 bash -c 'until timeout 10 adb -s "$1" shell getprop sys.boot_completed |
  tr -d "\r" | grep -qx 1; do sleep 3; done' _ "$serial"
test "$(device shell getprop ro.build.version.sdk | tr -d '\r')" = "$EXPECTED_API"
test "$(device shell getprop ro.product.cpu.abi | tr -d '\r')" = x86_64
device shell input keyevent KEYCODE_WAKEUP
device shell wm dismiss-keyguard

# Pin installation to the emulator's ABI, rather than Android's native bridge.
timeout 120 adb -s "$serial" install --abi x86_64 "$apk"
installed=$(device shell dumpsys package "$package")
grep -Eq '^[[:space:]]*primaryCpuAbi=x86_64([[:space:]]|$)' <<< "$installed"
device logcat -c

verify_today() {
  launch=$(device shell am start -W -n "$package/.MainActivity")
  printf '%s\n' "$launch"
  grep -Eq '^Status: ok[[:space:]]*$' <<< "$launch"
  for attempt in {1..16}; do
    if device shell uiautomator dump /sdcard/sipp-ui.xml >/dev/null 2>&1 &&
       device shell cat /sdcard/sipp-ui.xml > "$RUNNER_TEMP/sipp-ui.xml"; then
      if grep -q 'package="com.android.permissioncontroller"\|package="com.google.android.permissioncontroller"' "$RUNNER_TEMP/sipp-ui.xml"; then
        device shell input keyevent KEYCODE_BACK
      elif grep -q 'package="com.sipp.hydration"' "$RUNNER_TEMP/sipp-ui.xml" &&
           grep -qiE '(text|content-desc)="today"' "$RUNNER_TEMP/sipp-ui.xml"; then
        device shell pidof "$package" >/dev/null
        printf 'Sipp Today UI confirmed on Android API %s / x86_64\n' "$EXPECTED_API"
        return 0
      fi
    fi
    sleep 2
  done
  printf 'Sipp Today UI did not appear on API %s.\n' "$EXPECTED_API" >&2
  return 1
}

verify_today
device shell am force-stop "$package"
device shell pm grant "$package" android.permission.POST_NOTIFICATIONS
verify_today
# Catch native crashes even if a later Android auto-restart showed a healthy UI.
crashes=$(device logcat -b crash -d)
if grep -Fq "Process: $package," <<< "$crashes"; then
  printf '%s\n' "$crashes" >&2
  exit 1
fi
