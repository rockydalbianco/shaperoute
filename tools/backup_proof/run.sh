#!/bin/zsh
# TASK-714: the steps of the proof, on a simulator ALREADY booted, with the app
# prepare-app.sh made. Writes run.log. Run ONLY in the Coordinatore's turn.
#   zsh run.sh <simulator udid> [the .app]
# It installs over nothing: the app is taken off the simulator first, with its
# data. Use a simulator nobody keeps data on.
set -u
HERE=${0:A:h}
U=${1:?udid}
SIM=/Library/Developer/PrivateFrameworks/CoreSimulator.framework/Versions/A/Resources/bin/simctl
[ -x "$SIM" ] || SIM="xcrun simctl"
APP=${2:-/Volumes/T9/Progetti/tmp/task-714-app/MuW.app}
[ -d "$APP" ] || { echo "no app at $APP: prepare-app.sh first" >&2; exit 1; }
ID=com.lppl1316.sgrava
MARK=com.apple.metadata:com_apple_backup_excludeItem
bad=0
say() { echo; echo "## $1"; }
app() { curl -s -m 90 -XPOST -d "{\"step\":\"$1\"}" http://127.0.0.1:8714/__run; echo; }
marks() { python3 -I "$HERE/marks.py" "$C"; }
expect() { # <text> <what the marks must be>
  local now; now=$(marks | sed -n 's/^marked: *//p')
  if [ "$now" = "$2" ]; then echo "OK   $1: $now"; else echo "BAD  $1: $now, expected $2"; bad=$((bad + 1)); fi
}
# The marks set at the start come when the app has drawn: looked for up to 40 s.
expect_soon() {
  local i now
  for i in {1..20}; do
    now=$(marks | sed -n 's/^marked: *//p')
    [ "$now" = "$2" ] && break
    sleep 2
  done
  expect "$1" "$2"
}
open_app() { ${=SIM} terminate $U $ID 2>/dev/null; ${=SIM} launch $U $ID; }

main() {
  node "$HERE/server.mjs" & SERVER=$!
  trap 'kill $SERVER 2>/dev/null' EXIT
  ${=SIM} uninstall $U $ID 2>/dev/null
  ${=SIM} install $U "$APP" || return 1
  open_app
  C=$(${=SIM} get_app_container $U $ID data) || return 1
  say "the app and its module"
  local first=$(app hello); echo "$first"
  if ! echo "$first" | grep -q '"module":true'; then
    echo "BAD  the app does not answer, or has no module"
    ${=SIM} io $U screenshot "$HERE/run.png"
    ${=SIM} spawn $U log show --last 5m --style compact --predicate 'process == "MuW"' | tail -300 > "$HERE/app.log"
    tail -40 "$HERE/app.log"
    return 1
  fi
  say "0. before anything is downloaded or written"; marks
  expect "before the first download" "[]"
  say "1. a download"; app download; marks
  expect "after a download" "['engine/zones/']"
  say "2. a replaced map: the server has another one"
  curl -s -XPOST -d '{"version":2}' http://127.0.0.1:8714/__version; echo
  app download; ls -l "$C/Documents/engine/zones"
  expect "after a replaced map" "['engine/zones/']"
  say "3. what must stay on this phone, and a place kept"; app phoneOnly; app place; marks
  expect "with both folders" "['engine/zones/', 'phone-only/']"
  say "4. «Delete», then a new download"; app delete
  expect "after «Delete»" "['phone-only/']"
  app download; marks
  expect "after «Delete» and a download" "['engine/zones/', 'phone-only/']"
  say "5. an update over the data of a build without the module: the folders are there, with no mark"
  ${=SIM} terminate $U $ID
  xattr -d $MARK "$C/Documents/engine/zones" "$C/Documents/phone-only"
  expect "as an older build leaves them" "[]"
  ls -l "$C/Documents/engine/zones" "$C/Documents/phone-only"
  ${=SIM} install $U "$APP" || return 1
  C=$(${=SIM} get_app_container $U $ID data)
  ls -l "$C/Documents/engine/zones" "$C/Documents/phone-only"
  open_app; app hello
  expect_soon "after the update and a start alone" "['engine/zones/', 'phone-only/']"
  say "6. what the module must refuse"; app refusals
  expect "after the refusals" "['engine/zones/', 'phone-only/']"
  say "7. a phone restored from its backup: the two folders are not there"
  ${=SIM} terminate $U $ID
  rm -r "$C/Documents/engine/zones" "$C/Documents/phone-only"
  open_app; app saved; app places; marks
  expect "after the restore" "['engine/zones/']"
  say "what the server was asked"; curl -s http://127.0.0.1:8714/__seen; echo
  echo; [ $bad = 0 ] && echo "ALL OK" || echo "$bad BAD"
  if [ $bad != 0 ]; then
    ${=SIM} io $U screenshot "$HERE/run.png"
    ${=SIM} spawn $U log show --last 5m --style compact --predicate 'process == "MuW"' | tail -200 > "$HERE/app.log"
  fi
  ${=SIM} terminate $U $ID
  return $bad
}
main 2>&1 | tee "$HERE/run.log"
exit ${pipestatus[1]}
