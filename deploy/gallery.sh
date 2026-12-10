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
#    with data/gallery as its only folder: it writes a new build there and
#    moves data/gallery/current onto it, or writes nothing when the pages
#    are those of before.
# 2. When `current` moved, the build is copied to /srv/getmuw-gallery/<name>
#    (Caddy cannot read /root) and /srv/getmuw-gallery/current is moved
#    onto it with a rename: a reader never gets half a gallery. Only that
#    copy is kept: a drawing that left the gallery, or a deleted account,
#    stays in no other one on the disk.
# One round at a time (flock): a round by hand while the timer's runs, or
# the other way round, leaves at once without doing anything.
set -euo pipefail

REPO=${REPO:-/root/shaperoute}
BUILDS="$REPO/data/gallery"
SITE=${GALLERY_SITE:-/srv/getmuw-gallery}
KEEP=1
LOCK=${GALLERY_LOCK:-/run/lock/muw-gallery.lock}
# A build that takes longer is stopped: the next timer tries again.
LIMIT=240s
# Only folders the builder named (gallery_build.BUILD_NAME).
BUILD_NAME='^build-[0-9]{8}T[0-9]{12}Z$'

cd "$REPO/deploy"

exec 9>"$LOCK"
if ! flock -n 9; then
    echo "another round of the gallery is running" >&2
    exit 0
fi

# Looking without writing: nothing made here, nothing in data/ or /srv.
if [[ "${1:-}" == "--dry-run" ]]; then
    exec timeout "$LIMIT" docker compose run --rm --no-deps -T api \
        python -m shaperoute_api.gallery_build --dry-run
fi

mkdir -p "$BUILDS"
# The image's user (data-owner in compose.yaml owns data/ the same way).
chown 10001:10001 "$BUILDS"
timeout "$LIMIT" docker compose run --rm --no-deps -T -v "$BUILDS:/gallery" api \
    python -m shaperoute_api.gallery_build --out /gallery

[[ -L "$BUILDS/current" ]] || exit 0
name=$(readlink "$BUILDS/current")
[[ "$name" =~ $BUILD_NAME ]] || { echo "unexpected build: $name" >&2; exit 1; }
mkdir -p "$SITE"
if [[ -L "$SITE/current" && "$(readlink "$SITE/current")" == "$name" ]]; then
    exit 0
fi
# Left by a run that stopped half way: never the copy readers get.
rm -rf "${SITE:?}/.${name:?}" "${SITE:?}/${name:?}"
cp -R "$BUILDS/$name" "$SITE/.$name"
chmod -R a+rX "$SITE/.$name"
mv -T "$SITE/.$name" "$SITE/$name"
ln -sfn "$name" "$SITE/.current"
mv -T "$SITE/.current" "$SITE/current"
# The newest copy stays; nothing but the builder's names is removed.
find "$SITE" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' \
    | grep -E "$BUILD_NAME" | sort | head -n -"$KEEP" \
    | while IFS= read -r old; do rm -rf "${SITE:?}/${old:?}"; done
