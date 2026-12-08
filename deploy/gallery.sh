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
#    onto it with a rename: a reader never gets half a gallery. The two
#    newest copies are kept.
set -euo pipefail

REPO=${REPO:-/root/shaperoute}
BUILDS="$REPO/data/gallery"
SITE=${GALLERY_SITE:-/srv/getmuw-gallery}
KEEP=2

cd "$REPO/deploy"
mkdir -p "$BUILDS"
# The image's user (data-owner in compose.yaml owns data/ the same way).
chown 10001:10001 "$BUILDS"

if [[ "${1:-}" == "--dry-run" ]]; then
    exec docker compose run --rm --no-deps -T api \
        python -m shaperoute_api.gallery_build --dry-run
fi

docker compose run --rm --no-deps -T -v "$BUILDS:/gallery" api \
    python -m shaperoute_api.gallery_build --out /gallery

[[ -L "$BUILDS/current" ]] || exit 0
name=$(readlink "$BUILDS/current")
[[ "$name" =~ ^build-[0-9TZ]+$ ]] || { echo "unexpected build: $name" >&2; exit 1; }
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
# shellcheck disable=SC2012  (names are build-<UTC time>, no spaces)
ls -1d "$SITE"/build-* | sort | head -n -"$KEEP" | xargs -r rm -rf
