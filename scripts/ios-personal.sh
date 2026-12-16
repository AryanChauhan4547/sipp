#!/bin/bash
# Run from the repository root. Release embeds JS so the phone can leave the Mac.
set -eu
cd "$(dirname "$0")/.."
export SIPP_PERSONAL_TEAM=1
export ENTERPRISE_REPOSITORY="${ENTERPRISE_REPOSITORY:-https://maven-central.storage-download.googleapis.com/maven2}"
if ! security find-identity -v -p codesigning | grep -q '"Apple Development:'; then
  echo 'Add an Apple Development certificate under Xcode > Settings > Accounts > Manage Certificates.' >&2
  exit 1
fi
if [ ! -f ios/Sipp.xcodeproj/project.pbxproj ]; then
  npx expo prebuild --platform ios --no-install
fi
for entitlement in ios/Sipp/Sipp.entitlements ios/.targets/AquaFlowLiveActivity/generated.entitlements; do
  if [ -f "$entitlement" ] && plutil -p "$entitlement" | grep -Eq 'application-groups|time-sensitive'; then
    echo 'This native project uses paid capabilities. Generate a fresh Personal Team project in a separate checkout.' >&2
    exit 1
  fi
done
if [ ! -d ios/Sipp.xcworkspace ] || ! cmp -s ios/Podfile.lock ios/Pods/Manifest.lock; then
  (cd ios && pod install)
fi
exec npx expo run:ios --configuration Release --device "$@"
