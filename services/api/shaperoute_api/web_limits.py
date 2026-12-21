"""What the web app's key opens, and how often (TASK-594 part S2, ADR-0460).

The web key is in the page's JavaScript: anyone can copy it and, from a
program, send it with the web app's origin written by hand. That passes
web_session.py as a page would, with no account. So for the requests
web_session.py marked, and for them alone, there is less to reach and a
limit on everything:

- what a computer has no use for is not answered at all: the pages that
  describe the API, and what only a phone does (NOT_FOR_WEB, one entry for
  each part of PHONE_ONLY in apps/mobile/src/web/hiddenOnWeb.ts);
- each client gets WEB_REQUESTS_PER_MINUTE requests a minute, GETs too;
- what costs without asking for an account has a smaller budget for each
  client: the searches that spend the place search's quota (SEARCHES), and
  the work the engine and the model do (WORK), which all the web's clients
  together may ask WEB_WORK_PER_MINUTE times a minute. That one is counted
  on the way in, so that it holds for what is running too, and given back
  when the API refuses the request (a 4xx, a redirect): a body the API
  does not take holds a place for the moment it takes to say so. The
  limit of access.py on POSTs still applies on top;
- a request of work or a stroke is counted against all the web's only
  once its body has arrived: web_session.py reads it first (review R1). A
  body that never comes, kept open, would otherwise hold one of the web's
  places for nothing; so the bodies being read have limits of their own
  (BODIES_AT_ONCE and BODIES_AT_ONCE_A_CLIENT; for the large ones, a
  photo above all, LARGE_BODIES_AT_ONCE and LARGE_BODIES_AT_ONCE_A_CLIENT),
  a time (BODY_WAIT_S, longer as the bytes arrive) and a size for each
  path (BODY_BYTES);
- a stroke drawn by hand is traced on the roads at every lift of the
  finger (STROKES): the engine too, but small and many, so it has budgets
  of its own, wider, and never spends the work's: a person drawing a word
  must not use up the routes of everybody else;
- what spends the place search's quota (SPENDS_THE_SEARCH: the searches,
  and a themed route, which looks for its places) also has a day's budget:
  SEARCHES_PER_CLIENT_PER_DAY for each client, WEB_SEARCHES_PER_DAY for
  all the web's clients together. Past either the answer is the 503 of an
  API without the key of the place search: for a place the app then asks
  Photon itself (ADR-0029). So the quota the phones share is not spent by
  a script with many addresses, and one address alone cannot spend the
  web's day for everybody else.

A phone's request is never marked, so none of this is ever asked of it.

The counts are in memory (`Budget`): the API is one process (uvicorn
without workers), so they hold for the whole server and start again when
it does. Each is a number and a time for a client, in a table that never
grows past MAX_CLIENTS and is cleared of what ended every PRUNE_EVERY
calls: a script with many addresses fills the table, and is then refused,
but cannot make a request slow, a phone's least of all.

A client is the address uvicorn gives, an IPv6 one by its /64: a single
machine has as many addresses as it likes inside its own. Behind Caddy the
address is the person's own because of three things, checked on the server
by the Coordinatore on 2026-12-09: Caddy (2.6) has no `trusted_proxies`,
so it writes the peer's address alone in X-Forwarded-For, whatever the
client sent; uvicorn believes that header (FORWARDED_ALLOW_IPS in
deploy/compose.yaml); and port 8000 is published on 127.0.0.1 only, so
nothing but Caddy reaches the API. Change one of the three, and a client
chooses its own address with a header: every count for each client here,
and those of access.py and of the wrong passwords, would count nothing.
"""

from __future__ import annotations

import ipaddress
import math
import threading
import time
from collections.abc import Callable
from functools import lru_cache

from fastapi.responses import JSONResponse

from shaperoute_api.access import TOO_MANY, refuse

MINUTE_S = 60.0
DAY_S = 24 * 60 * 60.0
# Everything a page asks, for each client. The app asks far less: a screen
# is a handful of requests, a route waited for is one a second.
WEB_REQUESTS_PER_MINUTE = 300
# Suggestions while typing: a few for each word.
SEARCHES_PER_MINUTE = 40
# A route takes 5-50 s: nobody asks for more by hand.
WORK_PER_MINUTE = 10
# Strokes drawn by hand, one at each lift of the finger: a word is ten or
# fifteen. As the searches, which follow the fingers too.
STROKES_PER_MINUTE = 40
# All the web's clients together: some ten people drawing at once. A stroke
# is a few km traced once, with no search.
WEB_STROKES_PER_MINUTE = 300
# All the web's clients together: what one phone's address may ask today
# (DEFAULT_POSTS_PER_MINUTE of access.py). The two route workers are the
# phones' too, and the web as a whole must not weigh on them more than one
# address can already.
WEB_WORK_PER_MINUTE = 30
# A day's searches for one client: some thirty places looked for, letter
# by letter. Past it the person still searches places, through Photon.
SEARCHES_PER_CLIENT_PER_DAY = 200
# All the web's clients together. A day starts with its first search, so
# two days can touch (twice this in a few minutes), and the key is the
# phones' too: a low starting number, to raise on the real use.
WEB_SEARCHES_PER_DAY = 750
# The body of a request of work or of a stroke, read before the request is
# counted against all the web's (review R1). How long the whole of it may
# take: BODY_WAIT_S, and on top the time the bytes that have **arrived**
# needed at the least speed, BODY_SLOWEST_BYTES_S. So a photo of 4 MB on a
# line of 1 Mbit/s is waited for all its half minute (review F1), while a
# request that declares 16 MB and sends nothing is cut after BODY_WAIT_S:
# the long wait is earned with bytes, not with a header (review G1). Never
# more than BODY_WAIT_MOST_S in all.
BODY_WAIT_S = 5.0
BODY_SLOWEST_BYTES_S = 50_000
BODY_WAIT_MOST_S = 90.0
# As Caddy gives the paths that are not media (deploy/Caddyfile,
# `request_body @other max_size 16MB`): the largest body of all, a photo
# of 10 MB in base64 (13.4 MB).
MAX_BODY_BYTES = 16_000_000
# The bodies of the web being read at the same moment, and for one client
# (a page sends one at a time, a few with the examples of a town): slow
# connections from one address cannot fill the web's. Two rooms (review
# F2): the large bodies, a photo above all, are few and wait long, so they
# have a small room of their own; the strokes, which are many, cannot fill
# it, and what is read at once stays far below the memory the server has
# free (10 photos are 160 MB at most, 60 small bodies 60 MB). A person
# sends one photo at a time: one place each in the room of the large ones.
# Ten and not sixteen (review H2): sixteen would ask 16 slow clients
# instead of 10 to hold the room, the same order of effort, for 96 MB more
# held at the worst, on a server with no swap where each photo read here
# is then held again, two or three times its size, while it is decoded.
BODIES_AT_ONCE = 60
BODIES_AT_ONCE_A_CLIENT = 4
LARGE_BODIES_AT_ONCE = 10
LARGE_BODIES_AT_ONCE_A_CLIENT = 1
# A body that declares more than this (its Content-Length) is read in the
# room of the large ones, whatever its path: the points of a short route
# are a small body. One that declares nothing is read as large as its path
# may carry, and where a body of that size is read: a page says how large
# its body is, but nothing is refused for not saying it (review H1).
LARGE_BODY_BYTES = 1_000_000
# What to tell who finds no room: a body is read in moments.
READING_RETRY_S = 2
# The question a browser asks before a request, cached PREFLIGHT_MAX_AGE_S:
# it costs nothing, and has a wide limit of its own.
PREFLIGHTS_PER_MINUTE = 600
# The clients a table keeps at once (two numbers each), and how often what
# ended is cleared from it.
MAX_CLIENTS = 20_000
PRUNE_EVERY = 1_000
# Who a count for all the web's clients together belongs to.
THE_WEB = "web"

# What only a phone does: one entry for each part of PHONE_ONLY
# (hiddenOnWeb.ts), with the paths of the API that serve it alone. Empty
# where the part has no endpoint of its own; test_web_limits.py reads the
# TypeScript list, so a new part must be given its line here.
NOT_FOR_WEB: dict[str, tuple[str, ...]] = {
    # A recording shared live, from the phone that records it. The page of
    # a link (/live, /live-shares/{id}) is the site's, not the web app's.
    # And the way back to the route for who left it while running
    # (way_back_api.py): the engine, asked with no account.
    "liveRecording": ("/me/live-shares", "/way-back"),
    # The watch talks to its phone, never to the API.
    "watch": (),
    # What Health wrote is read on a computer too (a night's sleep in a
    # post): it has no endpoint only a phone uses.
    "health": (),
    "push": ("/me/push-token",),
    "contacts": ("/people/from-contacts",),
    # The maps saved on the phone, and their places.
    "offlineMaps": ("/phone-zones",),
    "deviceFeel": (),
    "updates": (),
}
# The pages that describe the API: for who writes the app, not for a page.
API_PAGES = ("/docs", "/redoc", "/openapi.json")
# Spend the quota of the place search (places.py, cities.py,
# nearby_cities.py), with no account.
SEARCHES = frozenset({"/places", "/cities", "/city-suggestions", "/nearby-cities"})
# The engine and the model at work, with no account.
WORK = frozenset(
    {
        "/route-jobs",
        "/image-route-jobs",
        "/themed-route-jobs",
        "/routes",
        "/image-outlines",
        "/image-outline-edits",
        "/shape-readings",
        "/route-directions",
    }
)
# A stroke drawn by hand, traced on the roads (stroke_matches_api.py): the
# engine with no account, but not WORK: see STROKES_PER_MINUTE. Its probe,
# GET /stroke-matches, costs nothing and is a request as any other.
STROKES = frozenset({"/stroke-matches"})
# A themed route asks the place search for its places, once for each new
# theme, start and radius (themed.py): work, and a search of the day too.
SEARCHING_WORK = frozenset({"/themed-route-jobs"})
SPENDS_THE_SEARCH = frozenset(
    {("GET", path) for path in SEARCHES} | {("POST", path) for path in SEARCHING_WORK}
)
# The most bytes the body of each request of work, and of a stroke, may
# be (review F2): above what its schema lets it carry (schemas.py; a test
# measures the schemas), and no more than that. Only one of them carries a
# photo. Past it the answer is 413, on the Content-Length without reading
# or at the chunk that passes it.
BODY_BYTES: dict[str, int] = {
    # A photo in base64: MAX_IMAGE_BASE64, 13.4 MB.
    "/image-outlines": MAX_BODY_BYTES,
    # The points of a whole route: MAX_ROUTE_POINTS, 50 000 of them.
    "/route-directions": 4_000_000,
    # An outline and the line drawn on it: MAX_DRAWN_POINTS, 2000 points.
    "/image-outline-edits": 250_000,
    # An outline with its details and its pieces: hundreds of points.
    "/image-route-jobs": 100_000,
    # A shape by name or by word, a start, a distance; a few words.
    "/route-jobs": 100_000,
    "/routes": 100_000,
    "/themed-route-jobs": 100_000,
    "/shape-readings": 100_000,
    # One stroke of the finger: MAX_STROKE_POINTS.
    "/stroke-matches": 100_000,
}

NOT_FOUND = "Not Found"
BODY_TOO_LATE = "The request's body did not arrive in time."
BODY_TOO_LARGE = "The request's body is too large: at most {most} bytes here."
# What each says on an API without the key of the place search (app.py,
# nearby_cities.py): the day's budgets answer the same.
SEARCH_OFF = {
    "/places": "Place search is off on this API.",
    "/cities": "City search is off on this API.",
    "/city-suggestions": "City search is off on this API.",
    "/nearby-cities": "Nearby towns are off on this API.",
    "/themed-route-jobs": "Themed routes are off on this API.",
}


def plain(path: str) -> str:
    """`path` as the lists here name it. It comes decoded from uvicorn
    ("/%70laces" is "/places" already); a final slash, which the router
    sends back to the path without it, and capitals, which the router does
    not know, change nothing here: neither is a way around a limit."""
    return path.rstrip("/").lower() or "/"


def under(path: str, roots: tuple[str, ...]) -> bool:
    return any(path == root or path.startswith(root + "/") for root in roots)


def not_for_web(path: str) -> bool:
    """Whether a page has no use for `path`, already `plain`."""
    phone_only = tuple(root for roots in NOT_FOR_WEB.values() for root in roots)
    return under(path, API_PAGES) or under(path, phone_only)


@lru_cache(maxsize=4096)
def client_key(address: str) -> str:
    """Who `address` is counted as: itself, or for an IPv6 address its /64,
    which is what one machine or one home is given."""
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return address
    if isinstance(ip, ipaddress.IPv4Address):
        return str(ip)
    if ip.ipv4_mapped is not None:
        return str(ip.ipv4_mapped)
    return f"{ipaddress.IPv6Address((int(ip) >> 64) << 64)}/64"


class Budget:
    """At most `limit` hits for each client in the `window_s` seconds that
    start with its first one. A number and a time for each client, for at
    most `max_clients` of them: when the table is full a new client waits,
    as one past its limit does. What ended is cleared every `prune_every`
    calls, never at each one: no call costs more for the clients there are.
    """

    def __init__(
        self,
        limit: int,
        window_s: float = MINUTE_S,
        clock: Callable[[], float] = time.monotonic,
        max_clients: int = MAX_CLIENTS,
        prune_every: int = PRUNE_EVERY,
    ) -> None:
        self._limit = limit
        self._window_s = window_s
        self._clock = clock
        self._max_clients = max_clients
        self._prune_every = prune_every
        # client -> [when its window began, hits in it]
        self._windows: dict[str, list[float]] = {}
        self._calls = 0
        self._cleared_at = clock()
        self._lock = threading.Lock()

    def __len__(self) -> int:
        return len(self._windows)

    def full(self, client: str) -> bool:
        """Whether `client` has no hit left now; nothing is counted or kept."""
        with self._lock:
            window = self._windows.get(client)
            return (
                window is not None
                and window[0] + self._window_s > self._clock()
                and window[1] >= self._limit
            )

    def left_s(self, client: str) -> float:
        """The seconds before `client`'s window ends; 0 without one."""
        with self._lock:
            window = self._windows.get(client)
            if window is None:
                return 0.0
            return max(0.0, window[0] + self._window_s - self._clock())

    def wait_s(self, client: str) -> float:
        """0 and the hit is counted, or the seconds before the next one fits."""
        now = self._clock()
        with self._lock:
            self._calls += 1
            if self._calls >= self._prune_every:
                self._clear(now)
            window = self._windows.get(client)
            if window is None or window[0] + self._window_s <= now:
                if window is None and len(self._windows) >= self._max_clients:
                    # Full: cleared at most once a second, however many
                    # ask; if it is full of clients still counted, there is
                    # no room for one more.
                    if now - self._cleared_at >= 1.0:
                        self._clear(now)
                    if len(self._windows) >= self._max_clients:
                        return self._window_s
                self._windows[client] = [now, 1]
                return 0.0
            if window[1] >= self._limit:
                return window[0] + self._window_s - now
            window[1] += 1
            return 0.0

    def give_back(self, client: str, counted: float) -> None:
        """Takes back one hit of `client` counted at `counted` (the clock's
        time, just after it was counted). Only in the window it was counted
        in: a hit of a window that ended frees nothing in the one after."""
        with self._lock:
            window = self._windows.get(client)
            if (
                window is not None
                and window[0] <= counted
                and window[0] + self._window_s > self._clock()
                and window[1] > 0
            ):
                window[1] -= 1

    def _clear(self, now: float) -> None:
        self._calls = 0
        self._cleared_at = now
        self._windows = {
            c: w for c, w in self._windows.items() if w[0] + self._window_s > now
        }


class Reading:
    """The bodies of the web being read now: at most `at_once` in all, and
    `a_client` for each client. Not a rate: who enters must leave, in a
    `finally`, whatever became of the body."""

    def __init__(
        self, at_once: int = BODIES_AT_ONCE, a_client: int = BODIES_AT_ONCE_A_CLIENT
    ) -> None:
        self._at_once = at_once
        self._a_client = a_client
        self._now: dict[str, int] = {}
        self._all = 0
        self._lock = threading.Lock()

    def __len__(self) -> int:
        return self._all

    def enter(self, client: str) -> str | None:
        """None and `client` is reading one more body. Else who has no
        room, and nothing is counted: "client" when it is `client`'s own
        bodies that are too many, "all" when the room is full."""
        with self._lock:
            mine = self._now.get(client, 0)
            if mine >= self._a_client:
                return "client"
            if self._all >= self._at_once:
                return "all"
            self._now[client] = mine + 1
            self._all += 1
            return None

    def leave(self, client: str) -> None:
        with self._lock:
            mine = self._now.get(client, 0)
            if mine <= 0:
                return
            if mine == 1:
                del self._now[client]
            else:
                self._now[client] = mine - 1
            self._all -= 1


def path_bytes(path: str) -> int:
    """The most bytes the body of a request to `path` may ever be
    (BODY_BYTES; for a path that is not there, the least of them)."""
    return BODY_BYTES.get(plain(path), min(BODY_BYTES.values()))


def most_bytes(path: str, declared: int | None) -> int:
    """The most bytes to read of the body of a request to `path` that
    declares `declared` (its Content-Length): no more than it says, and
    than its path may carry. Saying nothing, what its path may carry."""
    most = path_bytes(path)
    return most if declared is None else min(most, declared)


def is_large(path: str, declared: int | None) -> bool:
    """True for a body read in the room of the large ones: one that
    declares more than LARGE_BODY_BYTES, whatever its path; and one that
    declares nothing on a path that may carry so much (a photo sent in
    chunks, should a browser or a proxy ever send one so: review H1)."""
    size = path_bytes(path) if declared is None else declared
    return size > LARGE_BODY_BYTES


def body_wait_s(
    arrived: int, least: float = BODY_WAIT_S, most: float = BODY_WAIT_MOST_S
) -> float:
    """How long, from its start, the body of a request may still be coming
    once `arrived` bytes of it are here: `least` seconds, and the time
    BODY_SLOWEST_BYTES_S needs for those bytes on top, never past `most`.
    With nothing arrived it is `least`: silence earns no time."""
    return min(max(most, least), least + arrived / BODY_SLOWEST_BYTES_S)


class WebLimits:
    """The limits of the web's requests; `refused` counts the one asked."""

    def __init__(
        self,
        clock: Callable[[], float] = time.monotonic,
        *,
        requests: int = WEB_REQUESTS_PER_MINUTE,
        searches: int = SEARCHES_PER_MINUTE,
        work: int = WORK_PER_MINUTE,
        web_work: int = WEB_WORK_PER_MINUTE,
        strokes: int = STROKES_PER_MINUTE,
        web_strokes: int = WEB_STROKES_PER_MINUTE,
        searches_a_client_a_day: int = SEARCHES_PER_CLIENT_PER_DAY,
        searches_a_day: int = WEB_SEARCHES_PER_DAY,
        preflights: int = PREFLIGHTS_PER_MINUTE,
        max_clients: int = MAX_CLIENTS,
        bodies: int = BODIES_AT_ONCE,
        bodies_a_client: int = BODIES_AT_ONCE_A_CLIENT,
        large_bodies: int = LARGE_BODIES_AT_ONCE,
        large_bodies_a_client: int = LARGE_BODIES_AT_ONCE_A_CLIENT,
    ) -> None:
        def budget(limit: int, window_s: float = MINUTE_S) -> Budget:
            return Budget(limit, window_s, clock, max_clients)

        self._clock = clock
        self.all = budget(requests)
        self.searches = budget(searches)
        self.work = budget(work)
        self.web_work = budget(web_work)
        self.strokes = budget(strokes)
        self.web_strokes = budget(web_strokes)
        self.client_searches_a_day = budget(searches_a_client_a_day, DAY_S)
        self.searches_a_day = budget(searches_a_day, DAY_S)
        self.preflights = budget(preflights)
        self.reading = Reading(bodies, bodies_a_client)
        self.reading_large = Reading(large_bodies, large_bodies_a_client)

    def refused(self, method: str, path: str, client: str) -> JSONResponse | None:
        """The answer that stops a request the web key let in; None when it
        goes on. Both steps at once: for a request with no body to wait
        for."""
        stopped = self.at_the_door(method, path, client)
        return stopped if stopped is not None else self.admitted(method, path, client)

    def body_first(self, method: str, path: str) -> bool:
        """True for the requests whose body is read between the two steps
        (web_session.py): work, and strokes."""
        asked = plain(path)
        return method == "POST" and (asked in WORK or asked in STROKES)

    def at_the_door(self, method: str, path: str, client: str) -> JSONResponse | None:
        """The first step, before anything of the request is read: what
        the web is refused, and the client's own counts."""
        asked = plain(path)
        if not_for_web(asked):
            # As a path the API does not have.
            return refuse(404, "http_error", NOT_FOUND)
        who = client_key(client)
        wait = self.all.wait_s(who)
        if wait > 0:
            return too_many(wait)
        # The client's own minute: what one client is refused is never
        # counted against all the web's.
        mine: Budget | None = None
        if method == "GET" and asked in SEARCHES:
            mine = self.searches
        elif method == "POST" and asked in WORK:
            mine = self.work
        elif method == "POST" and asked in STROKES:
            mine = self.strokes
        if mine is not None:
            wait = mine.wait_s(who)
            if wait > 0:
                return too_many(wait)
        return None

    def admitted(self, method: str, path: str, client: str) -> JSONResponse | None:
        """The second step, once the body is here: the counts of all the
        web together."""
        asked = plain(path)
        who = client_key(client)
        working = method == "POST" and asked in WORK
        stroking = method == "POST" and asked in STROKES
        # All the web's work, and apart from it all the web's strokes:
        # counted here, before the API works, so that the count holds for
        # what is running and for what fails after the work. `answered`
        # gives the hit back when the API refuses the request: three
        # addresses sending bodies the API does not take (422) hold a
        # place for a moment each, and do not stop everybody else from
        # drawing. Before the day of the searches: a themed route stopped
        # here has spent no search.
        ours = self.web_work if working else self.web_strokes if stroking else None
        if ours is not None:
            wait = ours.wait_s(THE_WEB)
            if wait > 0:
                return too_many(wait)
        if (method, asked) in SPENDS_THE_SEARCH:
            off = refuse(503, "http_error", SEARCH_OFF[asked])
            # The web's day is asked first, without counting: once it is
            # over, an address never seen before gets its answer and no
            # line in the clients' table, which is kept a day.
            if (
                self.searches_a_day.full(THE_WEB)
                or self.client_searches_a_day.wait_s(who) > 0
                or self.searches_a_day.wait_s(THE_WEB) > 0
            ):
                if ours is not None:
                    # A themed route that never reaches the API: its place
                    # among the web's work is free again.
                    ours.give_back(THE_WEB, self.mark())
                return off
        return None

    def room_of(self, large: bool) -> Reading:
        """Where a body is read: the small room of the large bodies
        (`is_large`), or everybody else's."""
        return self.reading_large if large else self.reading

    def starts_reading(
        self, method: str, path: str, client: str, counted: float, large: bool
    ) -> JSONResponse | None:
        """None when `client` may send its body now (then `stops_reading`
        must follow, whatever happens); else the answer, a 429 to try again
        in a moment. `counted` is the `mark` taken after `at_the_door`:
        when it is the room of all that is full, the client's own minute
        is given back, since a full room is nothing the client did and must
        not cost it its ten tries (review N1b). Not when its own bodies are
        too many."""
        who = client_key(client)
        no_room = self.room_of(large).enter(who)
        if no_room is None:
            return None
        if no_room == "all":
            asked = plain(path)
            if method == "POST" and asked in WORK:
                self.work.give_back(who, counted)
            elif method == "POST" and asked in STROKES:
                self.strokes.give_back(who, counted)
        return too_many(READING_RETRY_S)

    def stops_reading(self, client: str, large: bool) -> None:
        self.room_of(large).leave(client_key(client))

    def mark(self) -> float:
        """Now, by the limits' clock: asked right after `refused` let a
        request in, and handed to `answered` with what the API made of it."""
        return self._clock()

    def answered(
        self, method: str, path: str, status: int, counted: float | None = None
    ) -> None:
        """What the API answered a request `refused` let in at `counted`
        (`mark`). Work and strokes the API took (2xx) stay counted against
        all the web's, and so does what failed in the doing (5xx, or no
        answer at all); what the API refused (4xx) or sent elsewhere (3xx:
        a path written with a final slash) is given back."""
        if method != "POST" or counted is None:
            return
        if 200 <= status < 300 or status >= 500:
            return
        asked = plain(path)
        if asked in WORK:
            self.web_work.give_back(THE_WEB, counted)
        elif asked in STROKES:
            self.web_strokes.give_back(THE_WEB, counted)

    def preflight_refused(self, client: str) -> JSONResponse | None:
        wait = self.preflights.wait_s(client_key(client))
        return too_many(wait) if wait > 0 else None


def too_many(wait: float) -> JSONResponse:
    return refuse(
        429, "too_many_requests", TOO_MANY, **{"Retry-After": str(math.ceil(wait))}
    )
