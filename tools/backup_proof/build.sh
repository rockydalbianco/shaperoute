#!/bin/bash
# TASK-714, on a GitHub Mac only: the iPhone app for the simulator, Debug, one
# architecture, with proof.ts beside index.ts. Left out: the Apple Watch app
# and the Live Activity's widget, targets of their own this proof does not need.
# 7 GB of memory: Metro and Xcode never run together. The JavaScript is made
# first and put in the finished app, which reads it from there (scene.py).
#   bash build.sh js | native | app
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../.." && pwd)
OUT="$ROOT/proof-out"
mkdir -p "$OUT"
cd "$ROOT/apps/mobile"
free() { echo "memory free: $(memory_pressure 2>/dev/null | tail -1)"; }

js() {
  cp "$HERE/proof.ts" proof.ts
  python3 - <<'PY'
import json
s = open("index.ts", encoding="utf-8").read()
line = 'import "./src/startupModules";\n'
assert s.count(line) == 1
open("index.ts", "w", encoding="utf-8").write(s.replace(line, line + 'import "./proof";\n'))
c = json.load(open("app.json", encoding="utf-8"))
out = ("./plugins/withWatchCore.js", "@bacons/apple-targets")
name = lambda p: p[0] if isinstance(p, list) else p
c["expo"]["plugins"] = [p for p in c["expo"]["plugins"] if name(p) not in out]
json.dump(c, open("app.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
PY
  EXPO_PUBLIC_API_URL=http://127.0.0.1:8714 npx expo export:embed --platform ios \
    --dev false --entry-file index.ts --max-workers 2 \
    --bundle-output "$OUT/main.jsbundle" --assets-dest "$OUT/assets"
  grep -c "/__next" "$OUT/main.jsbundle"
  free
}

native() {
  xcodebuild -version
  npx expo prebuild --platform ios --no-install --clean
  python3 "$HERE/scene.py" ios/MuW
  (cd ios && pod install)
  grep -n "BackupExclusion" ios/Podfile.lock
  free
  set +e
  xcodebuild -workspace ios/MuW.xcworkspace -scheme MuW -configuration Debug \
    -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -jobs 3 \
    ARCHS=arm64 ONLY_ACTIVE_ARCH=YES COMPILER_INDEX_STORE_ENABLE=NO \
    DEBUG_INFORMATION_FORMAT=dwarf CODE_SIGN_IDENTITY=- CODE_SIGNING_REQUIRED=NO \
    -derivedDataPath build build > "$OUT/build.log" 2>&1
  local rc=$?
  set -e
  grep -E "error:|BackupExclusionModule\.swift.*warning|\*\* BUILD" "$OUT/build.log" | cut -c1-300 | tail -40
  free
  return $rc
}

app() {
  local from=build/Build/Products/Debug-iphonesimulator/MuW.app
  grep -rqa "MuWBackupExclusion" "$from" && echo "the Swift module is in the app"
  cp "$OUT/main.jsbundle" "$from/main.jsbundle"
  cp -R "$OUT/assets" "$from/" 2>/dev/null || true
  codesign --force --deep --sign - "$from"
  ditto -c -k --keepParent "$from" "$OUT/MuW.app.zip"
  ls -la "$OUT/MuW.app.zip"
}
"$1"
