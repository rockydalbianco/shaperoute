#!/usr/bin/env bash
# Photos of the app's first page in Expo Go, on a GitHub Mac (trial).
#   simulator_photos.sh boot     install Expo Go on a device and prepare it
#   simulator_photos.sh fetch    download Expo Go (kept in the cache)
#   simulator_photos.sh bundle   make the app's code, with the simulator off
#   simulator_photos.sh photos   serve it, open the app, take the photos
set -euo pipefail

DEVICE="iPhone 17"
RUNTIME="${SIMULATOR_RUNTIME:-iOS-27-0}"
SDK="57.0.0"
GO="host.exp.Exponent"
PORT=8081
OUT="$PWD/out/simulator-photos"
STATE="${RUNNER_TEMP:?only on a GitHub runner}/simulator-photos"
GO_ARCHIVE="$PWD/.expo-go/expo-go.tar.gz"
mkdir -p "$OUT" "$STATE"

say() {
  echo "[$(date +%H:%M:%S)] $* | load $(sysctl -n vm.loadavg) swap $(sysctl -n vm.swapusage | cut -d' ' -f4-7)" |
    tee -a "$OUT/times.txt"
}

# A command that may hang gets a limit in seconds.
cap() { perl -e 'alarm shift; exec @ARGV or die "$!"' "$@"; }

fetch() {
  [ -f "$GO_ARCHIVE" ] && return
  url=$(curl -fsSL --retry 5 --retry-all-errors https://api.expo.dev/v2/versions/latest |
    jq -r --arg s "$SDK" '.data.sdkVersions[$s].iosClientUrl')
  mkdir -p "$(dirname "$GO_ARCHIVE")"
  # Whole or not at all: a download cut short never gets the final name.
  curl -fsSL --retry 5 --retry-all-errors -o "$GO_ARCHIVE.part" "$url"
  tar -tzf "$GO_ARCHIVE.part" > /dev/null
  mv "$GO_ARCHIVE.part" "$GO_ARCHIVE"
  say "Expo Go downloaded"
}

boot() {
  xcrun simctl list devices available -j > "$STATE/devices.json"
  udid=$(jq -r --arg r "$RUNTIME" --arg d "$DEVICE" \
    '[.devices | to_entries[] | select(.key | contains($r)) | .value[] | select(.name == $d)][0].udid // empty' \
    "$STATE/devices.json")
  [ -n "$udid" ] || { echo "No $DEVICE with $RUNTIME"; xcrun simctl list devices available; exit 1; }
  echo "$udid" > "$STATE/udid"

  say "boot 1 starts"
  xcrun simctl boot "$udid"
  mkdir -p "$STATE/ExpoGo.app"
  tar -xzf "$GO_ARCHIVE" -C "$STATE/ExpoGo.app"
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

shot() {
  if cap 60 xcrun simctl io "$udid" screenshot "$OUT/$1.png"; then
    say "photo $1"
  else
    say "photo $1 FAILED"
    return 1
  fi
}

# Right after a boot the device is busy and may not answer: asked again.
open_app() {
  for _ in 1 2 3 4 5; do
    cap 60 xcrun simctl openurl "$udid" "exp://127.0.0.1:$PORT" && return
    say "the device did not open the address, again"
    sleep 10
  done
  return 1
}

reopen() {
  cap 30 xcrun simctl terminate "$udid" "$GO" || true
  open_app
  say "opened for $1"
  sleep 30
  shot "$1" || { sleep 15; shot "$1"; }
}

bundle() {
  export CI=1 EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1
  export EXPO_PUBLIC_API_URL=http://127.0.0.1:9
  say "bundle starts, memory $(sysctl -n hw.memsize), cores $(sysctl -n hw.ncpu)"
  cd apps/mobile
  npx expo export --platform ios --no-bytecode --output-dir "$STATE/dist"
  npx expo config --json --type public > "$STATE/config.json"
  cd ../..
  say "bundle ready"
}

photos() {
  udid=$(cat "$STATE/udid")
  node tools/simulator_serve.mjs "$STATE/dist" "$STATE/config.json" "$PORT" \
    > "$OUT/server.log" 2>&1 < /dev/null &
  server=$!
  trap 'kill "$server" 2>/dev/null || true' EXIT
  curl -fsS --retry 10 --retry-connrefused -o /dev/null "http://127.0.0.1:$PORT/" ||
    { cat "$OUT/server.log"; exit 1; }

  # The app's own folder, made before it first opens: the welcome tour is
  # already seen, and each look is a file the app reads when it opens.
  data=$(xcrun simctl get_app_container "$udid" "$GO" data)
  docs="$data/Documents/ExponentExperienceData/@anonymous/shaperoute"
  mkdir -p "$docs"
  echo '{"seen":true}' > "$docs/tour-seen.json"

  reopen normal
  echo '{"tone":"light","dark":0,"light":4}' > "$docs/tone.json"
  reopen light
  rm "$docs/tone.json"
  echo '{"language":"de"}' > "$docs/language.json"
  reopen german
  rm "$docs/language.json"
  xcrun simctl ui "$udid" content_size accessibility-extra-large
  reopen large-text
  tail -30 "$OUT/server.log"
}

case "${1:-}" in
  fetch) fetch ;;
  boot) boot ;;
  bundle) bundle ;;
  photos) photos ;;
  *) echo "usage: $0 fetch|bundle|boot|photos" >&2; exit 2 ;;
esac
