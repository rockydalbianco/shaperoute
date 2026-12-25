#!/usr/bin/env bash
# Photos of the app's first page in Expo Go, on a GitHub Mac (trial).
#   simulator_photos.sh boot     install Expo Go on a device and prepare it
#   simulator_photos.sh photos   start Metro, open the app, take the photos
set -euo pipefail

DEVICE="iPhone 17"
RUNTIME="iOS-27-0"
SDK="57.0.0"
GO="host.exp.Exponent"
PORT=8081
OUT="$PWD/out/simulator-photos"
STATE="${RUNNER_TEMP:?only on a GitHub runner}/simulator-photos"
mkdir -p "$OUT" "$STATE"

say() { echo "[$(date +%H:%M:%S)] $*" | tee -a "$OUT/times.txt"; }

boot() {
  xcrun simctl list devices available -j > "$STATE/devices.json"
  udid=$(jq -r --arg r "$RUNTIME" --arg d "$DEVICE" \
    '[.devices | to_entries[] | select(.key | endswith($r)) | .value[] | select(.name == $d)][0].udid // empty' \
    "$STATE/devices.json")
  [ -n "$udid" ] || { echo "No $DEVICE with $RUNTIME"; xcrun simctl list devices available; exit 1; }
  echo "$udid" > "$STATE/udid"

  say "boot 1 starts"
  xcrun simctl boot "$udid"
  url=$(curl -fsSL --retry 3 https://api.expo.dev/v2/versions/latest |
    jq -r --arg s "$SDK" '.data.sdkVersions[$s].iosClientUrl')
  mkdir -p "$STATE/ExpoGo.app"
  curl -fsSL --retry 3 "$url" | tar -xz -C "$STATE/ExpoGo.app"
  app="$STATE/ExpoGo.app"
  # The archive holds either the bundle's contents or the bundle itself.
  [ -f "$app/Info.plist" ] || app=$(find "$app" -maxdepth 2 -name '*.app' -type d | head -1)
  xcrun simctl bootstatus "$udid"
  say "boot 1 done"
  xcrun simctl install "$udid" "$app"
  say "Expo Go installed"
  # No «Open in Expo Go?» dialog, no location alert.
  xcrun simctl spawn "$udid" defaults write com.apple.launchservices.schemeapproval \
    "com.apple.CoreSimulator.CoreSimulatorBridge-->exp" "$GO"
  xcrun simctl privacy "$udid" grant location-always "$GO"
  data=$(xcrun simctl get_app_container "$udid" "$GO" data)
  # Written while booted, the onboarding values would be overwritten.
  xcrun simctl shutdown "$udid"
  prefs="$data/Library/Preferences/$GO.plist"
  mkdir -p "$(dirname "$prefs")"
  [ -f "$prefs" ] || plutil -create binary1 "$prefs"
  for key in EXDevMenuIsOnboardingFinished ExpoGoOnboardingFinished; do
    plutil -replace "$key" -bool true "$prefs"
  done
  say "boot 2 starts"
  xcrun simctl boot "$udid"
  xcrun simctl bootstatus "$udid"
  xcrun simctl location "$udid" set 46.0679,11.1211
  say "boot 2 done, Expo Go ready"
}

photos() {
  udid=$(cat "$STATE/udid")
  export CI=1 EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1
  export EXPO_PUBLIC_API_URL=http://127.0.0.1:9
  say "Metro starts"
  # Without --localhost: that one listened on ::1 only, not on 127.0.0.1.
  (cd apps/mobile && exec npx expo start --port "$PORT") \
    > "$OUT/metro.log" 2>&1 < /dev/null &
  metro=$!
  trap 'kill "$metro" 2>/dev/null || true' EXIT
  up=""
  for _ in $(seq 60); do
    curl -fs -m 5 "http://127.0.0.1:$PORT/status" > /dev/null && { up=1; break; }
    kill -0 "$metro" || { cat "$OUT/metro.log"; exit 1; }
    sleep 2
  done
  if [ -z "$up" ]; then
    lsof -nP -iTCP -sTCP:LISTEN | grep -i node || true
    cat "$OUT/metro.log"
    exit 1
  fi
  say "Metro answers"
  # The first bundle is the slow part: made here, before the app asks for it.
  bundle=$(curl -fsS -H 'expo-platform: ios' -H 'accept: application/expo+json,application/json' \
    "http://127.0.0.1:$PORT/" | jq -r '.launchAsset.url')
  curl -fsS --max-time 600 -o "$STATE/bundle.js" "$bundle"
  say "bundle ready: $(wc -c < "$STATE/bundle.js") bytes"

  xcrun simctl openurl "$udid" "exp://127.0.0.1:$PORT"
  say "app opened"
  for n in 1 2 3 4 5 6; do
    sleep 15
    xcrun simctl io "$udid" screenshot "$OUT/photo-$n.png"
    say "photo $n, load $(sysctl -n vm.loadavg)"
  done
  tail -30 "$OUT/metro.log"
}

case "${1:-}" in
  boot) boot ;;
  photos) photos ;;
  *) echo "usage: $0 boot|photos" >&2; exit 2 ;;
esac
