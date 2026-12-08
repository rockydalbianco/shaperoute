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
  the work the engine and the model do (WORK). The limit of access.py on
  POSTs still applies on top;
- a search also has a day's budget: SEARCHES_PER_CLIENT_PER_DAY for each
  client, WEB_SEARCHES_PER_DAY for all the web's clients together. Past
  either a search answers 503 as it does on an API without the key of the
  place search: the app then asks Photon itself (ADR-0029). So the quota
  the phones share is not spent by a script with many addresses, and one
  address alone cannot spend the web's day for everybody else.

A phone's request is never marked, so none of this is ever asked of it.

The limits are in memory, as `RateLimiter` of access.py: the API is one
process (uvicorn without workers), so they hold for the whole server and
start again when it does. A client is the address uvicorn gives: behind
Caddy that is the person's own (FORWARDED_ALLOW_IPS in deploy/compose.yaml),
which can be trusted only because port 8000 is not published: nothing but
Caddy reaches the API, so nobody else writes X-Forwarded-For.
"""

from __future__ import annotations

import math
import time
from collections.abc import Callable

from fastapi.responses import JSONResponse

from shaperoute_api.access import TOO_MANY, RateLimiter, refuse

DAY_S = 24 * 60 * 60.0
# Everything a page asks, for each client. The app asks far less: a screen
# is a handful of requests, a route waited for is one a second.
WEB_REQUESTS_PER_MINUTE = 300
# Suggestions while typing: a few for each word.
SEARCHES_PER_MINUTE = 40
# A route takes 5-50 s: nobody asks for more by hand.
WORK_PER_MINUTE = 10
# A day's searches for one client: some thirty places looked for, letter
# by letter. Past it the person still searches, through Photon.
SEARCHES_PER_CLIENT_PER_DAY = 200
# All the web's clients together. Starting numbers, to set against the
# real use before the web key is on the server.
WEB_SEARCHES_PER_DAY = 1500
# The question a browser asks before a request, cached PREFLIGHT_MAX_AGE_S:
# it costs nothing, and has a wide limit of its own.
PREFLIGHTS_PER_MINUTE = 600

# What only a phone does: one entry for each part of PHONE_ONLY
# (hiddenOnWeb.ts), with the paths of the API that serve it alone. Empty
# where the part has no endpoint of its own; test_web_limits.py reads the
# TypeScript list, so a new part must be given its line here.
NOT_FOR_WEB: dict[str, tuple[str, ...]] = {
    # A recording shared live, from the phone that records it. The page of
    # a link (/live, /live-shares/{id}) is the site's, not the web app's.
    "liveRecording": ("/me/live-shares",),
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

NOT_FOUND = "Not Found"
# What each search says on an API without the key (app.py).
SEARCH_OFF = {"/places": "Place search is off on this API."}
CITY_SEARCH_OFF = "City search is off on this API."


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


class WebLimits:
    """The limits of the web's requests; `refused` counts the one asked."""

    def __init__(
        self,
        clock: Callable[[], float] = time.monotonic,
        *,
        requests: int = WEB_REQUESTS_PER_MINUTE,
        searches: int = SEARCHES_PER_MINUTE,
        work: int = WORK_PER_MINUTE,
        searches_a_client_a_day: int = SEARCHES_PER_CLIENT_PER_DAY,
        searches_a_day: int = WEB_SEARCHES_PER_DAY,
        preflights: int = PREFLIGHTS_PER_MINUTE,
    ) -> None:
        self.all = RateLimiter(requests, clock=clock)
        self.searches = RateLimiter(searches, clock=clock)
        self.work = RateLimiter(work, clock=clock)
        self.client_searches_a_day = RateLimiter(searches_a_client_a_day, DAY_S, clock)
        self.searches_a_day = RateLimiter(searches_a_day, DAY_S, clock)
        self.preflights = RateLimiter(preflights, clock=clock)

    def refused(self, method: str, path: str, client: str) -> JSONResponse | None:
        """The answer that stops a request the web key let in; None when it
        goes on."""
        asked = plain(path)
        if not_for_web(asked):
            # As a path the API does not have.
            return refuse(404, "http_error", NOT_FOUND)
        wait = self.all.wait_s(client)
        if wait > 0:
            return too_many(wait)
        if method == "GET" and asked in SEARCHES:
            wait = self.searches.wait_s(client)
            if wait > 0:
                return too_many(wait)
            # The day's budgets, in any 24 hours: the client's own first,
            # so that what one client is refused is never counted against
            # the web's. Either answers as a search that is off.
            off = refuse(503, "http_error", SEARCH_OFF.get(asked, CITY_SEARCH_OFF))
            if self.client_searches_a_day.wait_s(client) > 0:
                return off
            if self.searches_a_day.wait_s("web") > 0:
                return off
        if method == "POST" and asked in WORK:
            wait = self.work.wait_s(client)
            if wait > 0:
                return too_many(wait)
        return None

    def preflight_refused(self, client: str) -> JSONResponse | None:
        wait = self.preflights.wait_s(client)
        return too_many(wait) if wait > 0 else None


def too_many(wait: float) -> JSONResponse:
    return refuse(
        429, "too_many_requests", TOO_MANY, **{"Retry-After": str(math.ceil(wait))}
    )
