"""The icons of the ski resorts' own websites (TASK-549 part C, ADR-0433,
migration 0099): a command run by hand, never by the API, never at its
start and never by a timer.

    python -m shaperoute_api.resort_icons              # every resort with a site
    python -m shaperoute_api.resort_icons --only-new   # those never tried
    python -m shaperoute_api.resort_icons --resort ID  # one
    python -m shaperoute_api.resort_icons --off ID     # take one away
    python -m shaperoute_api.resort_icons --on ID      # give it back

For each resort with a `website` (OpenSkiData's) and not taken away
(`icon_off`): its page, then the icon the page declares for the site
(`apple-touch-icon`, else the largest `icon`), else the usual
/apple-touch-icon.png and /favicon.ico. Kept: a PNG, JPEG or ICO, told by
its first bytes (never an SVG), of at most MAX_ICON_BYTES and at least
MIN_ICON_PX on its shorter side. None found: the resort has no icon, and
the app shows its own sign. The icon is the resort's mark: the app shows it
small next to the name, only while SHAPEROUTE_RESORT_ICONS is on
(ski_resorts_api.py), and `--off` takes one away at the resort's request.

What goes out: a GET of the resort's page and of its icon, with MuW's
User-Agent, nothing of the users. Only to public addresses: a host that
resolves to a private, local or reserved address is never asked, and a
redirect there is refused. Each answer read up to its limit, TIMEOUT_S each.
"""

from __future__ import annotations

import argparse
import ipaddress
import socket
import struct
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable, Iterable, Sequence
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import UTC, datetime
from html.parser import HTMLParser
from typing import Any

from shaperoute_api.db import DATABASE_VARIABLE, Database

USER_AGENT = "MuW/1.0 (https://getmuw.app)"
TIMEOUT_S = 4.0
# The page is read up to here: the icons are declared in its head.
MAX_PAGE_BYTES = 512 * 1024
# 0099's limit.
MAX_ICON_BYTES = 64 * 1024
MIN_ICON_PX = 64
# The icons tried for one resort, at most, the declared ones first.
MAX_TRIES = 4
MAX_REDIRECTS = 3
WORKERS = 8
MAX_WORKERS = 16
# The rows written in one transaction: a stopped run keeps what it did.
BATCH = 50

PNG = b"\x89PNG\r\n\x1a\n"
JPEG = b"\xff\xd8\xff"
ICO = b"\x00\x00\x01\x00"

Resolve = Callable[..., list[tuple[Any, ...]]]


class Refused(ValueError):
    """A URL the command does not ask: not http(s), or not a public host."""


@dataclass(frozen=True)
class Fetched:
    url: str
    """Where the answer came from, after the redirects."""
    content_type: str
    body: bytes


# Asks `url`, reading at most `max_bytes` + 1; raises on any failure.
Fetch = Callable[[str, int], Fetched]


def public_url(url: str, resolve: Resolve = socket.getaddrinfo) -> bool:
    """`url` is http(s), on the usual port, and every address of its host is
    a public one."""
    try:
        parts = urllib.parse.urlsplit(url)
        port = parts.port
    except ValueError:
        return False
    if parts.scheme not in ("http", "https") or not parts.hostname:
        return False
    if port not in (None, 80, 443):
        return False
    try:
        found = resolve(parts.hostname, port or 443, proto=socket.IPPROTO_TCP)
    except (OSError, UnicodeError):
        return False
    if not found:
        return False
    for *_, address in found:
        try:
            ip = ipaddress.ip_address(str(address[0]).split("%")[0])
        except ValueError:
            return False
        if not ip.is_global or ip.is_multicast:
            return False
    return True


class _PublicRedirects(urllib.request.HTTPRedirectHandler):
    max_redirections = MAX_REDIRECTS

    def __init__(self, resolve: Resolve) -> None:
        self.resolve = resolve

    def redirect_request(  # type: ignore[override]
        self,
        req: urllib.request.Request,
        fp: Any,
        code: int,
        msg: str,
        headers: Any,
        newurl: str,
    ) -> urllib.request.Request | None:
        if not public_url(newurl, self.resolve):
            raise Refused("a redirect to an address that is not public")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def web_fetch(
    url: str, max_bytes: int, resolve: Resolve = socket.getaddrinfo
) -> Fetched:
    """The answer at `url`, only from a public address."""
    if not public_url(url, resolve):
        raise Refused("not a public http(s) address")
    opener = urllib.request.build_opener(_PublicRedirects(resolve))
    request = urllib.request.Request(
        url, headers={"User-Agent": USER_AGENT, "Accept": "text/html,image/*"}
    )
    with opener.open(request, timeout=TIMEOUT_S) as answer:
        return Fetched(
            answer.geturl(),
            answer.headers.get_content_type(),
            answer.read(max_bytes + 1),
        )


# --- What a page declares ---


@dataclass(frozen=True)
class Link:
    url: str
    rank: int
    """0: apple-touch-icon; 1: icon; 2: the usual paths."""
    px: int
    """The largest of its `sizes`; 0 when not said."""


class _Links(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.found: list[tuple[str, str, str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag != "link":
            return
        values = {name.lower(): value or "" for name, value in attrs}
        rel = set(values.get("rel", "").lower().split())
        href = values.get("href", "").strip()
        if not href:
            return
        if rel & {"apple-touch-icon", "apple-touch-icon-precomposed"}:
            self.found.append(("apple", href, values.get("sizes", "")))
        elif "icon" in rel and "mask-icon" not in rel:
            self.found.append(("icon", href, values.get("sizes", "")))


def _px(sizes: str) -> int:
    best = 0
    for size in sizes.lower().split():
        width, _, height = size.partition("x")
        if width.isdigit() and height.isdigit():
            best = max(best, min(int(width), int(height)))
    return best


def icon_links(page: str, base: str) -> list[Link]:
    """The icons to try for the site of `page` (read at `base`), the best
    first: the declared apple-touch-icon, then the declared icons, the
    largest first, then the usual paths."""
    parser = _Links()
    try:
        parser.feed(page)
        parser.close()
    except Exception:  # a broken page: the usual paths only
        parser.found = []
    links: list[Link] = []
    for kind, href, sizes in parser.found:
        url = urllib.parse.urljoin(base, href)
        if url.lower().split("?")[0].endswith(".svg"):
            continue
        links.append(Link(url, 0 if kind == "apple" else 1, _px(sizes)))
    for path in ("/apple-touch-icon.png", "/favicon.ico"):
        links.append(Link(urllib.parse.urljoin(base, path), 2, 0))
    links.sort(key=lambda link: (link.rank, -link.px))
    seen: set[str] = set()
    out: list[Link] = []
    for link in links:
        if link.url not in seen and link.url.startswith(("https://", "http://")):
            seen.add(link.url)
            out.append(link)
    return out


# --- What an icon is ---


@dataclass(frozen=True)
class Image:
    media_type: str
    px: int
    """Its shorter side, in pixels."""


def image_of(data: bytes) -> Image | None:
    """A PNG, JPEG or ICO, told by its first bytes, with its size; None for
    anything else (an SVG, a page, a broken file)."""
    if data.startswith(PNG) and len(data) >= 24 and data[12:16] == b"IHDR":
        width, height = struct.unpack(">II", data[16:24])
        return Image("image/png", min(width, height))
    if data.startswith(JPEG):
        px = _jpeg_px(data)
        return None if px is None else Image("image/jpeg", px)
    if data.startswith(ICO) and len(data) >= 6:
        count = struct.unpack("<H", data[4:6])[0]
        best = 0
        for n in range(count):
            entry = 6 + 16 * n
            if len(data) < entry + 16:
                return None
            width = data[entry] or 256
            height = data[entry + 1] or 256
            best = max(best, min(width, height))
        return Image("image/x-icon", best) if best else None
    return None


def _jpeg_px(data: bytes) -> int | None:
    """The shorter side from the JPEG's frame header (SOFn)."""
    at = 2
    while at + 4 <= len(data):
        if data[at] != 0xFF:
            return None
        marker = data[at + 1]
        if marker == 0xFF:
            at += 1
            continue
        if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
            at += 2
            continue
        length = struct.unpack(">H", data[at + 2 : at + 4])[0]
        if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
            if at + 9 > len(data):
                return None
            height, width = struct.unpack(">HH", data[at + 5 : at + 9])
            return min(width, height)
        at += 2 + length
    return None


# --- One resort ---


@dataclass(frozen=True)
class Found:
    icon: bytes | None
    media_type: str | None
    why: str
    """"found", or why not: "no page", "none fit"."""


def find_icon(website: str, fetch: Fetch) -> Found:
    """The icon of the site at `website`, or why there is none."""
    try:
        page = fetch(website, MAX_PAGE_BYTES)
        text = page.body[:MAX_PAGE_BYTES].decode("utf-8", errors="replace")
        links = icon_links(text if "html" in page.content_type else "", page.url)
        why = "none fit"
    except Exception:
        # The page did not answer: the usual paths on its host still may.
        links = icon_links("", website)
        why = "no page"
    for link in links[:MAX_TRIES]:
        try:
            got = fetch(link.url, MAX_ICON_BYTES)
        except Exception:
            continue
        if len(got.body) > MAX_ICON_BYTES:
            continue
        image = image_of(got.body)
        if image is not None and image.px >= MIN_ICON_PX:
            return Found(got.body, image.media_type, "found")
    return Found(None, None, why)


# --- The command ---


def _targets(
    database: Database, only_new: bool, resort: str | None, limit: int | None
) -> list[tuple[str, str]]:
    where = ["website IS NOT NULL", "NOT icon_off"]
    params: list[Any] = []
    if only_new:
        where.append("icon_at IS NULL")
    if resort is not None:
        where.append("id = %s")
        params.append(resort)
    sql = f"SELECT id, website FROM ski_resorts WHERE {' AND '.join(where)} ORDER BY id"
    if limit is not None:
        sql += " LIMIT %s"
        params.append(limit)
    with database.connect() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [(row["id"], row["website"]) for row in rows]


def _write(
    database: Database, done: Iterable[tuple[str, Found]], now: datetime
) -> None:
    with database.connect() as conn:
        for resort_id, found in done:
            # Not over a resort taken away while the command ran.
            conn.execute(
                "UPDATE ski_resorts SET icon = %s, icon_type = %s, icon_at = %s"
                " WHERE id = %s AND NOT icon_off",
                (found.icon, found.media_type, now, resort_id),
            )


def _switch(database: Database, resort_id: str, off: bool) -> int:
    with database.connect() as conn:
        cur = conn.execute(
            "UPDATE ski_resorts SET icon_off = %s WHERE id = %s", (off, resort_id)
        )
        return cur.rowcount


def main(argv: Sequence[str] | None = None, fetch: Fetch | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m shaperoute_api.resort_icons",
        description="The icons of the ski resorts' websites (TASK-549 C).",
    )
    which = parser.add_mutually_exclusive_group()
    which.add_argument("--only-new", action="store_true", help="never tried yet")
    which.add_argument("--resort", metavar="ID", help="only this resort")
    which.add_argument("--off", metavar="ID", help="take this resort's icon away")
    which.add_argument("--on", metavar="ID", help="give this resort's icon back")
    parser.add_argument("--limit", type=int, help="at most this many resorts")
    parser.add_argument(
        "--workers", type=int, default=WORKERS, help=f"at once, 1–{MAX_WORKERS}"
    )
    args = parser.parse_args(argv)

    database = Database.from_env()
    if database is None:
        print(f"{DATABASE_VARIABLE} is not set.", file=sys.stderr)
        return 1
    if args.off is not None or args.on is not None:
        resort_id = args.off if args.off is not None else args.on
        if not _switch(database, resort_id, off=args.off is not None):
            print(f"No ski resort {resort_id}.", file=sys.stderr)
            return 1
        print(f"Icon of {resort_id} {'off' if args.off is not None else 'on'}.")
        return 0

    get = fetch or web_fetch
    targets = _targets(database, args.only_new, args.resort, args.limit)
    workers = max(1, min(args.workers, MAX_WORKERS))
    counts = {"found": 0, "no page": 0, "none fit": 0}
    size = 0
    batch: list[tuple[str, Found]] = []
    with ThreadPoolExecutor(max_workers=workers) as pool:
        results = pool.map(lambda t: (t[0], find_icon(t[1], get)), targets)
        for n, (resort_id, found) in enumerate(results, start=1):
            counts[found.why] += 1
            size += len(found.icon or b"")
            batch.append((resort_id, found))
            if len(batch) >= BATCH:
                _write(database, batch, datetime.now(UTC))
                batch = []
            if n % 200 == 0:
                print(f"{n}/{len(targets)} tried, {counts['found']} icons", flush=True)
    if batch:
        _write(database, batch, datetime.now(UTC))
    print(
        f"Tried {len(targets)} ski resorts: {counts['found']} icons"
        f" ({size / 1024 / 1024:.1f} MB), {counts['none fit']} without a"
        f" fitting icon, {counts['no page']} without an answer"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
