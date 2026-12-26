"""What an app can show (TASK-387, ADR-0328): the header X-MuW-Reads.

An app says in X-MuW-Reads the kinds it reads besides running, cycling and
paddling, separated by commas: `swimming`, `hiking`, `mountain_biking`,
`inline_skating`, `snowshoeing` (TASK-413), `wheelchair` (TASK-414),
`walking`, `gravel_biking`, `skiing`, `xc_skiing`, `ski_touring` (TASK-415),
`e_biking` (TASK-605),
`paragliding` (TASK-305 parts R), `alpinism` (TASK-463), `sailing`,
`windsurfing`, `kitesurfing`, `surfing` (TASK-533), `football`, `futsal`,
`basketball`, `golf`, `tennis`, `padel` (TASK-552), `gym`, `stretching`
(TASK-475), `yoga` (TASK-531), `pilates` (TASK-676),
`ice_hockey` (TASK-692),
`trackless` for a run or a drawing without a track (TASK-385): a workout at
the gym, a stretching, a yoga or a pilates session, a match of ice hockey,
which have none, need both; and
`pool` for a swim in a pool (TASK-400), which needs `swimming`, `trackless`
and `pool`; `indoor` for a match indoors (TASK-552 part B6a), a run of
football, five-a-side, basketball, tennis or padel without a track, which
needs its sport, `trackless` and `indoor`, and one of basketball, tennis or
padel also `indoor_court` (TASK-552 part D1b); `indoor_run` for a run, a
walk or a ride indoors added from Apple Health (TASK-672 part S2), a run
of its sport without a track, which needs its sport, `trackless` and
`indoor_run`; and `photos`
for a post of photos only, a drawing without a run (TASK-312 part C,
photo_posts.py), which has no activity; `sleep`, `plans`, `routines` and
`recipes` for the other posts without a run, each said below; and
`sail_routes` for a route under sail (TASK-533 G2b), said below; and
`court_heat` for the court and the heat map of a match of basketball or
tennis (TASK-552 part J1), read by court_matches.py alone. A request
without it comes from a build of before, which reads those three only, each
with its track. Every list of runs, drawings, routes or group runs leaves
out what the request does not read; a drawing or a group run it does not
read is not found, as one that is not there.

Names and values are read without case, the spaces around them and the
values this API does not know are left out: an app newer than the server
says kinds it has not learned yet. The SQL this module writes is made of the
fixed names below, never of the header's text.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from typing import Annotated, Any

from fastapi import Depends, Request

READS_HEADER = "X-MuW-Reads"
# What every app has always read (TASK-191 for paddling).
OLD_APP_ACTIVITIES: tuple[str, ...] = ("running", "cycling", "paddling")
# The activities added after them, each read only by the apps that say so.
NEWER_ACTIVITIES: tuple[str, ...] = (
    "swimming",
    # A hike (TASK-377), in the order of RunActivity.
    "hiking",
    # An MTB ride and a gravel ride (TASK-378), in the same order.
    "mountain_biking",
    # A skate (TASK-380), in the same order.
    "inline_skating",
    # Snowshoeing (TASK-413), in the same order.
    "snowshoeing",
    # A wheelchair or a stroller (TASK-414), in the same order.
    "wheelchair",
    "walking",
    "gravel_biking",
    # An e-bike ride (TASK-605), in the same order.
    "e_biking",
    "skiing",
    "xc_skiing",
    # A day of ski touring (TASK-415), in the same order.
    "ski_touring",
    # A paragliding flight (TASK-305 parts R), in the same order.
    "paragliding",
    # A day of alpinism (TASK-463), in the same order.
    "alpinism",
    # The water sports (TASK-533), in the same order.
    "sailing",
    "windsurfing",
    "kitesurfing",
    "surfing",
    # The field sports (TASK-552), in the same order.
    "football",
    "futsal",
    "basketball",
    "golf",
    "tennis",
    "padel",
    # A workout at the gym (TASK-385): shown only with `trackless` too.
    "gym",
    # A stretching session (TASK-475): shown only with `trackless` too.
    "stretching",
    # A yoga session (TASK-531): shown only with `trackless` too.
    "yoga",
    # A pilates session (TASK-676): shown only with `trackless` too.
    "pilates",
    # A match of ice hockey (TASK-692): shown only with `trackless` too.
    "ice_hockey",
)
TRACKLESS = "trackless"
# A swim in a pool (TASK-400, ADR-0334): a run of swimming without a track.
# An app that reads `trackless` but not `pool` would show it without its
# lengths, so it needs all three.
POOL = "pool"
POOL_ACTIVITY = "swimming"
# A match indoors (TASK-552 part B6a, ADR-0436): a run of one of these sports
# without a track. An app that reads `trackless` but not `indoor` would show
# it as a match without its line and its pitch, so it needs all three.
INDOOR = "indoor"
INDOOR_ACTIVITIES: tuple[str, ...] = (
    "football",
    "futsal",
    "basketball",
    "tennis",
    "padel",
)
# A match indoors of basketball, tennis or padel (TASK-552 part D1b,
# ADR-0436): the apps of OTA 41-43 and 1.2.2 say `indoor` and these sports
# but know a match indoors of football and five-a-side only, and would show
# one of these as a run with an empty line. So it also needs `indoor_court`,
# which only an app that shows it says: an app that does not never receives
# one, as before.
INDOOR_COURT = "indoor_court"
INDOOR_COURT_ACTIVITIES: tuple[str, ...] = ("basketball", "tennis", "padel")
# A run, a walk or a ride indoors added from Apple Health (TASK-672 part S2,
# ADR-0489, indoor_runs.py): a run of one of these sports without a track.
# Every app reads a run and a ride, and the apps out today say `trackless`:
# they would show one as a run with an empty line that does not open. So it
# needs `indoor_run`, which only an app that shows it says.
INDOOR_RUN = "indoor_run"
INDOOR_RUN_ACTIVITIES: tuple[str, ...] = ("running", "walking", "cycling")
# A post of photos only (TASK-312 part C): no run, so no activity, no line.
PHOTOS = "photos"
# A night of sleep as a post of its own (TASK-467 part E): a drawing without
# a run that carries its night. An app that reads `photos` and not `sleep`
# would show it as a post without photos, so it has a kind of its own.
SLEEP = "sleep"
# A gym plan as a post (TASK-485, ADR-0394): a drawing without a run that
# carries a copy of the plan. An app that reads `photos` and not `plans`
# would show it as a post without photos, so it has a kind of its own.
PLANS = "plans"
# A stretching routine as a post (TASK-466 part E, ADR-0378): a drawing
# without a run that carries a copy of the routine. An app that reads
# `photos` and not `routines` would show it as a post without photos, so it
# has a kind of its own.
ROUTINES = "routines"
# A member's recipe as a post (TASK-564 part A, ADR-0442): a drawing without
# a run that carries the recipe, with its photos. An app that reads `photos`
# and not `recipes` would show it as a post of photos only, so it has a kind
# of its own.
RECIPES = "recipes"
# A «Prevention» routine done, as a post (TASK-634 part C, ADR-0481): a
# drawing without a run that carries the zone and the exercises. An app that
# reads `photos` and not `prevention` would show it as a post without
# photos, so it has a kind of its own.
PREVENTION = "prevention"
# A route under sail (TASK-533 part G2b, ADR-0448): a favorite, a group run
# with a route or the drawing of a run on one. An app that reads `sailing`
# and not `sail_routes` knows sailing only as recorded without a shape, and
# would open such a route as one it cannot plan, so it needs both. The
# outings under sail recorded without one stay as `sailing` says.
SAIL_ROUTES = "sail_routes"
SAIL_ACTIVITY = "sailing"
KINDS: tuple[str, ...] = (
    *NEWER_ACTIVITIES,
    TRACKLESS,
    POOL,
    INDOOR,
    INDOOR_COURT,
    INDOOR_RUN,
    PHOTOS,
    SLEEP,
    PLANS,
    ROUTINES,
    RECIPES,
    PREVENTION,
    SAIL_ROUTES,
)


@dataclass(frozen=True)
class Reads:
    """The activities an app shows, whether it shows what has no track,
    whether a swim in a pool, whether a match indoors, whether one of
    basketball, tennis or padel, whether a run indoors, whether a post of
    photos only, whether the post of a night of sleep, whether a gym plan
    posted, whether a stretching routine posted, whether a recipe posted,
    whether a route under sail, and whether a «Prevention» routine posted."""

    activities: tuple[str, ...]
    trackless: bool = False
    pool: bool = False
    indoor: bool = False
    indoor_court: bool = False
    indoor_run: bool = False
    photos: bool = False
    sleep: bool = False
    plans: bool = False
    routines: bool = False
    recipes: bool = False
    sail_routes: bool = False
    prevention: bool = False

    def shows(self, activity: Any, tracked: bool = True) -> bool:
        """True when the app shows an item of `activity`, with a track or
        not as `tracked` says."""
        if activity == POOL_ACTIVITY and not tracked and not self.pool:
            return False
        if activity in INDOOR_ACTIVITIES and not tracked and not self.indoor:
            return False
        if (
            activity in INDOOR_COURT_ACTIVITIES
            and not tracked
            and not self.indoor_court
        ):
            return False
        if activity in INDOOR_RUN_ACTIVITIES and not tracked and not self.indoor_run:
            return False
        return activity in self.activities and (tracked or self.trackless)

    def sql(self, activity: str, tracked: str | None = None) -> str:
        """An SQL condition: the column `activity` is one the app shows and,
        unless it reads what has no track, the condition `tracked` holds
        (as "r.track IS NOT NULL"); None for what always has a line. A swim
        without a track, which is in a pool, also needs `pool`; a match
        without one, which is indoors, `indoor`, and of basketball, tennis
        or padel `indoor_court` too; a run, a walk or a ride without one,
        which is indoors, `indoor_run`."""
        listed = ", ".join(f"'{name}'" for name in self.activities)
        condition = f"{activity} IN ({listed})"
        if tracked is not None and not self.trackless:
            condition += f" AND {tracked}"
        elif tracked is not None:
            tracked_only = [
                *([] if self.pool else [POOL_ACTIVITY]),
                *(() if self.indoor else INDOOR_ACTIVITIES),
                *(() if self.indoor and self.indoor_court else INDOOR_COURT_ACTIVITIES),
                *(() if self.indoor_run else INDOOR_RUN_ACTIVITIES),
            ]
            # Once each, in the order of the kinds.
            tracked_only = list(dict.fromkeys(tracked_only))
            names = [name for name in tracked_only if name in self.activities]
            if len(names) == 1:
                condition += f" AND ({activity} <> '{names[0]}' OR {tracked})"
            elif names:
                some = ", ".join(f"'{name}'" for name in names)
                condition += f" AND ({activity} NOT IN ({some}) OR {tracked})"
        return f"({condition})"

    def routes_sql(
        self, activity: str, routed: str = "TRUE", tracked: str | None = None
    ) -> str:
        """An SQL condition for a route, or an item that may have one: the
        column `activity` is one the app shows, with `tracked` as `sql` says,
        and, unless it reads `sail_routes`, the item is not under sail with a
        route, the condition `routed` (as "g.line IS NOT NULL"; a favorite is
        always a route)."""
        condition = self.sql(activity, tracked)
        if SAIL_ACTIVITY in self.activities and not self.sail_routes:
            condition += f" AND ({activity} <> '{SAIL_ACTIVITY}' OR NOT ({routed}))"
        return f"({condition})"

    def drawings_sql(self) -> str:
        """An SQL condition for FROM drawings d LEFT JOIN runs r: the app
        shows the drawing `d`. One of a run as `sql` says, from its run; a
        post of photos only, without a run (TASK-312 part C), only when the
        app reads `photos`; the post of a night of sleep, without a run and
        with its night (TASK-467 part E), only when it reads `sleep`; a gym
        plan posted, without a run and with its plan (TASK-485), only when
        it reads `plans`; a stretching routine posted, without a run and with
        its routine (TASK-466 part E), only when it reads `routines`; a
        recipe posted, without a run and with its recipe (TASK-564 part A),
        only when it reads `recipes`; one of a run under sail on a route
        (TASK-533 G2b) only when it reads `sail_routes`; a «Prevention»
        routine posted, without a run (TASK-634 part C), only when it reads
        `prevention`."""
        runs = self.sql("r.activity", "r.track IS NOT NULL")
        if SAIL_ACTIVITY in self.activities and not self.sail_routes:
            runs = f"({runs} AND (r.activity <> '{SAIL_ACTIVITY}' OR r.route IS NULL))"
        shown = [f"(d.run_id IS NOT NULL AND {runs})"]
        if self.photos:
            shown.append(
                "(d.run_id IS NULL AND d.sleep_night_id IS NULL AND d.plan IS NULL"
                " AND d.stretch_routine IS NULL AND d.recipe IS NULL"
                " AND d.prevention IS NULL)"
            )
        if self.sleep:
            shown.append("d.sleep_night_id IS NOT NULL")
        if self.plans:
            shown.append("d.plan IS NOT NULL")
        if self.routines:
            shown.append("d.stretch_routine IS NOT NULL")
        if self.recipes:
            shown.append("d.recipe IS NOT NULL")
        if self.prevention:
            shown.append("d.prevention IS NOT NULL")
        return f"({' OR '.join(shown)})"


# The app of before the header.
OLD_APP = Reads(OLD_APP_ACTIVITIES)
# What the API itself sees: its commands, its pushes, its own tests.
EVERYTHING = Reads(
    (*OLD_APP_ACTIVITIES, *NEWER_ACTIVITIES),
    trackless=True,
    pool=True,
    indoor=True,
    indoor_court=True,
    indoor_run=True,
    photos=True,
    sleep=True,
    plans=True,
    routines=True,
    recipes=True,
    sail_routes=True,
    prevention=True,
)


def reads_from(lines: Iterable[str]) -> Reads:
    """The Reads of the header's lines; none or only unknown values: OLD_APP."""
    values = {value.strip().lower() for line in lines for value in line.split(",")}
    said = values & set(KINDS)
    return Reads(
        (*OLD_APP_ACTIVITIES, *(a for a in NEWER_ACTIVITIES if a in said)),
        trackless=TRACKLESS in said,
        pool=POOL in said,
        indoor=INDOOR in said,
        indoor_court=INDOOR_COURT in said,
        indoor_run=INDOOR_RUN in said,
        photos=PHOTOS in said,
        sleep=SLEEP in said,
        plans=PLANS in said,
        routines=ROUTINES in said,
        recipes=RECIPES in said,
        sail_routes=SAIL_ROUTES in said,
        prevention=PREVENTION in said,
    )


def reads_of(request: Request) -> Reads:
    """What the app of the request shows, from its header."""
    return reads_from(request.headers.getlist(READS_HEADER))


Shown = Annotated[Reads, Depends(reads_of)]
