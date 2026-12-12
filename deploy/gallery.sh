#!/usr/bin/env bash
# The public gallery of GPS art (TASK-596, ADR-0462, docs/API.md «Gallery»).
#
# Run by muw-gallery.timer every 5 minutes, ONLY once part E is on the
# server with the user's yes (docs/tasks/TASK-596.md, «Il passo sul
# server»); until then nobody runs it. By hand, to look without writing:
#
#   bash deploy/gallery.sh --dry-run
#
# 1. The builder runs in a container of the API's image, on the compose
#    network (the database, the reports' email variables of deploy/.env),
#    with data/gallery as its only folder, pages only (--no-ask): it writes a
#    new build there and moves data/gallery/current onto it, or writes
#    nothing when the pages are those of before.
# 2. When `current` moved, the build is copied to /srv/getmuw-gallery/<name>
#    (Caddy cannot read /root) and /srv/getmuw-gallery/current is moved
#    onto it with a rename: a reader never gets half a gallery. Copied even
#    when the builder failed after moving `current`. Only that copy is
#    kept: a drawing that left the gallery, or a deleted account, stays in
#    no other one on the disk.
# 3. Then, and only then, the review emails (--ask-only): what readers get
#    never waits for an email, nor for one that fails.
# The round ends with the first failure's status, after every step ran.
# One round at a time (flock): a round by hand while the timer's runs, or
# the other way round, leaves at once without doing anything. Each step has
# its time (timeout, then SIGKILL 20 s later); the builder stops on SIGTERM.
# Together at most 150 + 90 + 2 × 20 s: under the unit's TimeoutStartSec=300.
set -euo pipefail

REPO=${REPO:-/root/shaperoute}
BUILDS="$REPO/data/gallery"
SITE=${GALLERY_SITE:-/srv/getmuw-gallery}
LOCK=${GALLERY_LOCK:-/run/muw-gallery.lock}
PAGES_LIMIT=150s
EMAILS_LIMIT=90s
KILL_AFTER=20s
# A fixed name: a container left alive by a round that was killed is
# removed before it can write an old build later.
PAGES_BOX=muw-gallery-pages
EMAILS_BOX=muw-gallery-emails
# Only folders the builder named (gallery_build.BUILD_NAME).
BUILD_NAME='^build-[0-9]{8}T[0-9]{12}Z$'

cd "$REPO/deploy"

# Looking without writing: nothing made here, nothing in data/ or /srv,
# and no lock taken (a look never makes the timer's round skip).
if [[ "${1:-}" == "--dry-run" ]]; then
    exec timeout -k "$KILL_AFTER" "$PAGES_LIMIT" docker compose run --rm --no-deps -T api \
        python -m shaperoute_api.gallery_build --dry-run
fi

exec 9>"$LOCK"
if ! flock -n 9; then
    echo "another round of the gallery is running" >&2
    exit 0
fi

docker rm -f "$PAGES_BOX" "$EMAILS_BOX" >/dev/null 2>&1 || true

# Called with `||`, where set -e does not hold: every step checks itself.
publish() {
    [[ -L "$BUILDS/current" ]] || return 0
    local name old
    name=$(readlink "$BUILDS/current")
    [[ "$name" =~ $BUILD_NAME ]] || { echo "unexpected build: $name" >&2; return 1; }
    [[ -d "$BUILDS/$name" ]] || { echo "current has no build: $name" >&2; return 1; }
    mkdir -p "$SITE" || return 1
    if [[ -L "$SITE/current" && "$(readlink "$SITE/current")" == "$name" \
        && -d "$SITE/$name" ]]; then
        return 0
    fi
    # Left by a run that stopped half way: never the copy readers get.
    rm -rf "${SITE:?}/.${name:?}" "${SITE:?}/${name:?}" || return 1
    cp -R "$BUILDS/$name" "$SITE/.$name" || return 1
    chmod -R a+rX "$SITE/.$name" || return 1
    mv -T "$SITE/.$name" "$SITE/$name" || return 1
    ln -sfn "$name" "$SITE/.current" || return 1
    mv -T "$SITE/.current" "$SITE/current" || return 1
    # Every copy but the one of `current`; nothing but the builder's names.
    find "$SITE" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' \
        | { grep -E "$BUILD_NAME" || true; } | { grep -vxF "$name" || true; } \
        | while IFS= read -r old; do rm -rf "${SITE:?}/${old:?}"; done
}

status=0
mkdir -p "$BUILDS"
# The image's user (data-owner in compose.yaml owns data/ the same way).
chown 10001:10001 "$BUILDS"
timeout -k "$KILL_AFTER" "$PAGES_LIMIT" docker compose run --rm --no-deps -T \
    --name "$PAGES_BOX" -v "$BUILDS:/gallery" api \
    python -m shaperoute_api.gallery_build --out /gallery --no-ask || status=$?
# One that outlived its timeout must not write while the pages are copied.
docker rm -f "$PAGES_BOX" >/dev/null 2>&1 || true
publish || { s=$?; [[ $status -ne 0 ]] || status=$s; }
timeout -k "$KILL_AFTER" "$EMAILS_LIMIT" docker compose run --rm --no-deps -T \
    --name "$EMAILS_BOX" api \
    python -m shaperoute_api.gallery_build --ask-only || { s=$?; [[ $status -ne 0 ]] || status=$s; }
exit "$status"
