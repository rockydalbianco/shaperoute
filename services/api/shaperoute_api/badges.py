"""The badges of a profile (TASK-341, ADR-0294, docs/API.md, «Profile»):
the first drawing, ten drawings, a drawing of 30 km or more, as a subquery
of GET /users/{public_id} (profiles.py) and GET /me (accounts.py).

The server decides, the app shows. No table: a badge comes and goes with
the drawings. They count the drawings the one who asks sees on the profile
(drawings.shown_sql, the rule of the number of drawings), so a badge never
tells of a drawing it could not see; never one hidden by the moderation,
not even to its owner; and only runs recorded by the app, as the contest
(ADR-0272): an imported file makes no badge. «Winner» stays contest_wins
(accounts.contest_wins_sql).

The badges of a match (TASK-552 part G3, ADR-0436, part 0 choice 11):
the first match, ten and fifty matches, the first goal, a hat-trick and
10 km in a match, of football and five-a-side, by the same rule. The
goals are the player's own taps of a goal (matches.py). The 10 km only
outdoors: indoors the metres are estimated from the steps. Whether the
owner recorded a match at all (plays_matches_sql) tells its own «Badges»
to show them.

The badges of basketball, tennis and padel (TASK-552 part G4): 20 points
in a match and the first three-pointer, of the player's own taps
(court_matches.own_points); the first set won, of the column `sets`; ten
aces, summed over the matches. Indoors too: they are taps, not metres. With
them the first, ten and fifty matches count the five sports (the user's
choice of 2026-12-16). All of it only for an app that says `court_badges`
in X-MuW-Reads (reads_court_badges), as `photo_urls`: without it the
answer is the one of before, so an app of today sees nothing change; the
app says it only while its three sports are on. Whether the owner recorded
a match, and of which sports (match_sports_sql), tells its own «Badges»
which to show.

The badges of golf (TASK-552 part G5): the first par and the first birdie
(par or better, one under par or better, on any hole played of a round,
of nine or left halfway too), and a round under 100 and under 90 strokes,
only a finished round of 18 holes; read from the holes of run_golf_rounds
(golf_rounds.py) in the same subquery. With them a round of golf counts as
a match for the first, ten and fifty matches (the user's choice of
2026-12-16), and `golf` is in match_sports. All of it only for an app that
says `golf_badges` (reads_golf_badges), which it says only while golf is
on: without it the answer is the one of before.
"""

from __future__ import annotations

from typing import Literal

from fastapi import Request

from shaperoute_api.drawings import shown_sql
from shaperoute_api.reads import READS_HEADER

Badge = Literal[
    "first_drawing",
    "ten_drawings",
    "long_drawing",
    "first_match",
    "ten_matches",
    "fifty_matches",
    "first_goal",
    "hat_trick",
    "ten_km_match",
    "twenty_points",
    "first_three",
    "first_set",
    "ten_aces",
    "first_par",
    "first_birdie",
    "under_hundred",
    "under_ninety",
]

# The drawings for «10 drawings», and the metres of the run for «30 km
# drawing»: runs.distance_m, counted by the API when the run was saved.
TEN_DRAWINGS = 10
LONG_DRAWING_M = 30_000
# The sports of a match: matches.MATCH_SPORTS, written again here so that
# the profiles do not import the matches (a test checks they agree).
MATCH_SPORTS = ("football", "futsal")
TEN_MATCHES = 10
FIFTY_MATCHES = 50
HAT_TRICK = 3
LONG_MATCH_M = 10_000

# The sports of a match on a court: court_matches.COURT_SPORTS, written
# again for the same reason (a test checks they agree).
COURT_SPORTS = ("basketball", "tennis", "padel")
TWENTY_POINTS = 20
TEN_ACES = 10
# What the app says in X-MuW-Reads to receive them (TASK-552 part G4).
READS_COURT_BADGES = "court_badges"

# The sport of a round of golf: golf_rounds.GOLF, written again for the
# same reason (a test checks they agree). A round under 100 and under 90
# strokes: of 18 holes, all played (TASK-552 part G5).
GOLF = "golf"
ROUND_HOLES = 18
UNDER_100 = 100
UNDER_90 = 90
# What the app says in X-MuW-Reads to receive them (TASK-552 part G5).
READS_GOLF_BADGES = "golf_badges"


def _in(sports: tuple[str, ...]) -> str:
    return "r.activity IN ({})".format(", ".join(f"'{s}'" for s in sports))


_MATCH = _in(MATCH_SPORTS)
# The five sports of a match, in the order of match_sports.
ALL_MATCH_SPORTS = MATCH_SPORTS + COURT_SPORTS
_SETS = _in(("tennis", "padel"))


def _says(request: Request, value: str) -> bool:
    return any(
        one.strip().lower() == value
        for line in request.headers.getlist(READS_HEADER)
        for one in line.split(",")
    )


def reads_court_badges(request: Request) -> bool:
    """True when the app of the request says READS_COURT_BADGES, whatever
    the case and the spaces."""
    return _says(request, READS_COURT_BADGES)


def reads_golf_badges(request: Request) -> bool:
    """True when the app of the request says READS_GOLF_BADGES, whatever
    the case and the spaces."""
    return _says(request, READS_GOLF_BADGES)


def badges_sql(
    user_column: str, viewer: str, court: bool = False, golf: bool = False
) -> str:
    """The badges of the account in `user_column` for `viewer`, as a
    subquery: a text array in a fixed order, empty without one. `viewer` is
    a placeholder or a column, read once. With `court` (an app that says
    READS_COURT_BADGES) the badges of basketball, tennis and padel too, and
    the matches counted of the five sports; with `golf` (READS_GOLF_BADGES)
    those of golf, and a round counted as a match; without, as before.
    Still one subquery: runs by user_id (runs_user_started_idx), drawings by
    run_id, run_matches and run_golf_rounds by their primary keys."""
    sports = MATCH_SPORTS + (COURT_SPORTS if court else ()) + ((GOLF,) if golf else ())
    matched = _in(sports)
    cases = [
        "CASE WHEN count(*) >= 1 THEN 'first_drawing' END",
        f"CASE WHEN count(*) >= {TEN_DRAWINGS} THEN 'ten_drawings' END",
        f"CASE WHEN max(r.distance_m) >= {LONG_DRAWING_M} THEN 'long_drawing' END",
        f"CASE WHEN count(*) FILTER (WHERE {matched}) >= 1 THEN 'first_match' END",
        f"CASE WHEN count(*) FILTER (WHERE {matched}) >= {TEN_MATCHES}"
        " THEN 'ten_matches' END",
        f"CASE WHEN count(*) FILTER (WHERE {matched}) >= {FIFTY_MATCHES}"
        " THEN 'fifty_matches' END",
        "CASE WHEN max(g.goals) >= 1 THEN 'first_goal' END",
        f"CASE WHEN max(g.goals) >= {HAT_TRICK} THEN 'hat_trick' END",
        "CASE WHEN max(r.distance_m)"
        f" FILTER (WHERE {_MATCH} AND r.track IS NOT NULL) >= {LONG_MATCH_M}"
        " THEN 'ten_km_match' END",
    ]
    joins = (
        " LEFT JOIN run_matches m ON m.run_id = r.id"
        " LEFT JOIN LATERAL (SELECT count(*) AS goals"
        " FROM jsonb_array_elements(m.events) AS e"
        " WHERE e->>'kind' = 'goal') AS g ON TRUE"
    )
    if court:
        cases += [
            "CASE WHEN max(t.points) FILTER (WHERE r.activity = 'basketball')"
            f" >= {TWENTY_POINTS} THEN 'twenty_points' END",
            "CASE WHEN max(t.threes) FILTER (WHERE r.activity = 'basketball')"
            " >= 1 THEN 'first_three' END",
            f"CASE WHEN max(t.sets_won) FILTER (WHERE {_SETS}) >= 1"
            " THEN 'first_set' END",
            f"CASE WHEN sum(t.aces) FILTER (WHERE {_SETS}) >= {TEN_ACES}"
            " THEN 'ten_aces' END",
        ]
        joins += (
            " LEFT JOIN LATERAL (SELECT"
            " count(*) FILTER (WHERE e->>'kind' = 'three') AS threes,"
            " count(*) FILTER (WHERE e->>'kind' = 'ace') AS aces,"
            " coalesce(sum(CASE e->>'kind' WHEN 'two' THEN 2"
            " WHEN 'three' THEN 3 WHEN 'free_throw' THEN 1 ELSE 0 END), 0)"
            " AS points,"
            " (SELECT count(*) FROM jsonb_array_elements(m.sets) AS s"
            " WHERE (s->'us') > (s->'them')) AS sets_won"
            " FROM jsonb_array_elements(m.events) AS e) AS t ON TRUE"
        )
    if golf:
        # The fewest strokes of a round of 18 holes, all played; null without. The
        # numbers of the holes are unique (golf_rounds.py), so 18 holes of a
        # round of 18 are the whole round.
        whole = (
            f"min(o.strokes) FILTER (WHERE r.activity = '{GOLF}'"
            f" AND gr.holes_count = {ROUND_HOLES} AND o.holes = {ROUND_HOLES})"
        )
        cases += [
            f"CASE WHEN max(o.pars) FILTER (WHERE r.activity = '{GOLF}') >= 1"
            " THEN 'first_par' END",
            f"CASE WHEN max(o.birdies) FILTER (WHERE r.activity = '{GOLF}') >= 1"
            " THEN 'first_birdie' END",
            f"CASE WHEN {whole} < {UNDER_100} THEN 'under_hundred' END",
            f"CASE WHEN {whole} < {UNDER_90} THEN 'under_ninety' END",
        ]
        joins += (
            " LEFT JOIN run_golf_rounds gr ON gr.run_id = r.id"
            " LEFT JOIN LATERAL (SELECT count(*) AS holes,"
            " count(*) FILTER (WHERE (h->>'strokes')::int <= (h->>'par')::int)"
            " AS pars,"
            " count(*) FILTER (WHERE (h->>'strokes')::int < (h->>'par')::int)"
            " AS birdies,"
            " sum((h->>'strokes')::int) AS strokes"
            " FROM jsonb_array_elements(gr.holes) AS h) AS o ON TRUE"
        )
    return (
        f"(SELECT array_remove(ARRAY[{', '.join(cases)}]::text[], NULL)"
        " FROM drawings d JOIN runs r ON r.id = d.run_id"
        f"{joins}"
        f" WHERE r.user_id = {user_column} AND r.source = 'muw'"
        f" AND d.hidden_at IS NULL AND {shown_sql(viewer)})"
    )


def plays_matches_sql(user_column: str, viewer: str) -> str:
    """Whether the account in `user_column` recorded a match, published or
    not, for its owner alone: null to anyone else. `viewer` is a placeholder
    or a column, read once."""
    return (
        f"(SELECT CASE WHEN v.id = {user_column} THEN EXISTS ("
        f"SELECT 1 FROM runs r WHERE r.user_id = {user_column} AND {_MATCH})"
        f" END FROM (SELECT {viewer}::bigint AS id) AS v)"
    )


def match_sports_sql(user_column: str, viewer: str, golf: bool = False) -> str:
    """The sports of the matches the account in `user_column` recorded,
    published or not, in the order of ALL_MATCH_SPORTS, then `golf` with
    `golf` (an app that says READS_GOLF_BADGES), for its owner alone: null
    to anyone else. `viewer` is a placeholder or a column, read once. One
    EXISTS a sport, on runs by user_id (runs_user_started_idx)."""
    played = ALL_MATCH_SPORTS + ((GOLF,) if golf else ())
    sports = ", ".join(f"'{s}'" for s in played)
    return (
        f"(SELECT CASE WHEN v.id = {user_column} THEN ARRAY("
        f"SELECT a.sport FROM unnest(ARRAY[{sports}]::text[])"
        " WITH ORDINALITY AS a(sport, i)"
        f" WHERE EXISTS (SELECT 1 FROM runs r WHERE r.user_id = {user_column}"
        " AND r.activity = a.sport) ORDER BY a.i)"
        f" END FROM (SELECT {viewer}::bigint AS id) AS v)"
    )
