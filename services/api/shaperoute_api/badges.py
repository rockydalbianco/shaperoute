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
"""

from __future__ import annotations

from typing import Literal

from shaperoute_api.drawings import shown_sql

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

_MATCH = "r.activity IN ({})".format(", ".join(f"'{s}'" for s in MATCH_SPORTS))


def badges_sql(user_column: str, viewer: str) -> str:
    """The badges of the account in `user_column` for `viewer`, as a
    subquery: a text array in a fixed order, empty without one. `viewer` is
    a placeholder or a column, read once."""
    return (
        "(SELECT array_remove(ARRAY["
        "CASE WHEN count(*) >= 1 THEN 'first_drawing' END,"
        f" CASE WHEN count(*) >= {TEN_DRAWINGS} THEN 'ten_drawings' END,"
        f" CASE WHEN max(r.distance_m) >= {LONG_DRAWING_M}"
        " THEN 'long_drawing' END,"
        f" CASE WHEN count(*) FILTER (WHERE {_MATCH}) >= 1"
        " THEN 'first_match' END,"
        f" CASE WHEN count(*) FILTER (WHERE {_MATCH}) >= {TEN_MATCHES}"
        " THEN 'ten_matches' END,"
        f" CASE WHEN count(*) FILTER (WHERE {_MATCH}) >= {FIFTY_MATCHES}"
        " THEN 'fifty_matches' END,"
        " CASE WHEN max(g.goals) >= 1 THEN 'first_goal' END,"
        f" CASE WHEN max(g.goals) >= {HAT_TRICK} THEN 'hat_trick' END,"
        " CASE WHEN max(r.distance_m)"
        f" FILTER (WHERE {_MATCH} AND r.track IS NOT NULL) >= {LONG_MATCH_M}"
        " THEN 'ten_km_match' END]::text[], NULL)"
        " FROM drawings d JOIN runs r ON r.id = d.run_id"
        " LEFT JOIN run_matches m ON m.run_id = r.id"
        " LEFT JOIN LATERAL (SELECT count(*) AS goals"
        " FROM jsonb_array_elements(m.events) AS e"
        " WHERE e->>'kind' = 'goal') AS g ON TRUE"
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
