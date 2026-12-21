"""The spots of the four sports on the water (TASK-533 part E, ADR-0428
clarification E, migration 0109; not the points of «Paddle» in
water_spots.py): written by the extract (water_sport_spots_extract.py),
read by GET /water-sport-spots and GET /water-sport-spots/{id}.

- GET /water-sport-spots?south=…&west=…&north=…&east=…[&sport=…]: the
  spots of a box of the map, at most MAX_BOX_DEG a side, the first `limit`
  by id, and `more` when the box has others (the app asks for a smaller
  box). With `sport`, only the spots of that sport: the sailing clubs and
  the marinas are sailing's alone (the user's choice of 2026-12-05).
- GET /water-sport-spots/{id}: one spot, and with a token «Your outings
  here»: how many of the asker's own outings on the water started within
  OUTINGS_NEAR_M of it.

The spots are OpenStreetMap data under the ODbL, the same for everyone: no
account is needed, the API key is asked as on every path (access.py), and
every answer carries the attribution the app shows. The count of one's own
outings is worked out at each request from one's runs and kept nowhere;
nobody else's outings are read. A box asked for stays out of the access
log, as every query string.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any, Literal, get_args

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Path, Query
from psycopg import Connection
from pydantic import BaseModel, Field

from shaperoute_api.accounts import (
    ACCOUNT_ERRORS,
    Accounts,
    Credentials,
    UserBody,
    accounts_of,
)
from shaperoute_api.schemas import ErrorBody

WaterSport = Literal["sailing", "windsurfing", "kitesurfing", "surfing"]
SpotKind = Literal["spot", "club", "marina"]
OsmType = Literal["node", "way"]

WATER_SPORTS: tuple[WaterSport, ...] = get_args(WaterSport)
ATTRIBUTION = "© OpenStreetMap contributors"
# The widest box one request reads, in degrees a side, as the takeoffs'.
MAX_BOX_DEG = 5.0
# The most spots one box gives.
MAX_SPOTS = 1000
MAX_NAME = 120
# An outing is «here» when its first point is this close to the spot: a
# board or a boat goes into the water from the beach or the harbour of the
# spot, rarely farther than a walk with the gear.
OUTINGS_NEAR_M = 1500

NO_SPOT = "No water spot with this id."
BOX_TOO_WIDE = f"Ask for a box at most {MAX_BOX_DEG:g}° a side: zoom in."
BOX_UPSIDE_DOWN = "The box's south must be below its north, its west left of its east."


@dataclass(frozen=True)
class Spot:
    """A spot as the extract reads it from OSM."""

    osm_type: OsmType
    osm_id: int
    kind: SpotKind
    sports: tuple[WaterSport, ...]  # in WATER_SPORTS' order, at least one
    point: tuple[float, float]  # (lat, lon)
    name: str | None = None
    place: str | None = None


@dataclass(frozen=True)
class Stored:
    """A spot in the database, with its id."""

    id: int
    spot: Spot


POINT = "ST_SetSRID(ST_MakePoint(%(lon)s, %(lat)s), 4326)::geography"
COLUMNS = (
    "id, osm_type, osm_id, kind, sports,"
    " ST_Y(point::geometry) AS lat, ST_X(point::geometry) AS lon, name, place"
)


def save_spots(conn: Connection[Any], spots: Iterable[Spot], now: datetime) -> int:
    """Writes `spots`, each replacing the row of its OSM object (its id
    stays); returns how many."""
    count = 0
    with conn.cursor() as cur:
        for spot in spots:
            cur.execute(
                "INSERT INTO water_sport_spots (osm_type, osm_id, kind, sports, point,"
                " name, place, updated_at)"
                " VALUES (%(osm_type)s, %(osm_id)s, %(kind)s, %(sports)s,"
                f" {POINT}, %(name)s, %(place)s, %(now)s)"
                " ON CONFLICT (osm_type, osm_id) DO UPDATE SET"
                " kind = EXCLUDED.kind, sports = EXCLUDED.sports,"
                " point = EXCLUDED.point, name = EXCLUDED.name,"
                " place = EXCLUDED.place, updated_at = EXCLUDED.updated_at",
                {
                    "osm_type": spot.osm_type,
                    "osm_id": spot.osm_id,
                    "kind": spot.kind,
                    "sports": list(spot.sports),
                    "lat": spot.point[0],
                    "lon": spot.point[1],
                    "name": spot.name,
                    "place": spot.place,
                    "now": now,
                },
            )
            count += 1
    return count


def delete_older(conn: Connection[Any], than: datetime) -> int:
    """Removes the spots not written since `than` (a clean extract, after
    OSM dropped some or they lost their tags); returns how many."""
    return conn.execute(
        "DELETE FROM water_sport_spots WHERE updated_at < %s", (than,)
    ).rowcount


def _stored(row: Mapping[str, Any]) -> Stored:
    return Stored(
        id=row["id"],
        spot=Spot(
            osm_type=row["osm_type"],
            osm_id=row["osm_id"],
            kind=row["kind"],
            sports=tuple(row["sports"]),
            point=(row["lat"], row["lon"]),
            name=row["name"],
            place=row["place"],
        ),
    )


def spots_in(
    conn: Connection[Any],
    box: tuple[float, float, float, float],
    sport: WaterSport | None,
    limit: int,
) -> tuple[list[Stored], bool]:
    """The spots in `box` (south, west, north, east), by id, at most
    `limit`, and whether the box has more."""
    south, west, north, east = box
    rows = conn.execute(
        f"SELECT {COLUMNS} FROM water_sport_spots"
        " WHERE point::geometry && ST_MakeEnvelope(%(west)s, %(south)s,"
        " %(east)s, %(north)s, 4326)"
        " AND (%(sport)s::text IS NULL OR %(sport)s::text = ANY(sports))"
        " ORDER BY id LIMIT %(limit)s",
        {
            "south": south,
            "west": west,
            "north": north,
            "east": east,
            "sport": sport,
            "limit": limit + 1,
        },
    ).fetchall()
    return [_stored(row) for row in rows[:limit]], len(rows) > limit


def spot_of(conn: Connection[Any], spot_id: int) -> Stored | None:
    row = conn.execute(
        f"SELECT {COLUMNS} FROM water_sport_spots WHERE id = %s", (spot_id,)
    ).fetchone()
    return None if row is None else _stored(row)


def outings_near(conn: Connection[Any], user_id: int, stored: Stored) -> int:
    """How many of `user_id`'s outings of the four sports started within
    OUTINGS_NEAR_M of `stored`: their own runs alone, read by their id."""
    lat, lon = stored.spot.point
    row = conn.execute(
        "SELECT count(*) AS n FROM runs"
        " WHERE user_id = %(user)s AND activity = ANY(%(sports)s)"
        " AND track IS NOT NULL"
        " AND ST_DWithin(ST_Force2D(ST_StartPoint(track))::geography,"
        f" {POINT}, %(near)s)",
        {
            "user": user_id,
            "sports": list(WATER_SPORTS),
            "lat": lat,
            "lon": lon,
            "near": OUTINGS_NEAR_M,
        },
    ).fetchone()
    return 0 if row is None else int(row["n"])


# --- The answers ---


class WaterSportSpotBody(BaseModel):
    """A spot: packages/shared-types/fixtures/water-sport-spots.json."""

    id: int
    kind: SpotKind = Field(
        description="spot (sport=*), club (a sailing club) or marina; clubs"
        " and marinas are sailing's alone."
    )
    sports: list[WaterSport] = Field(
        description="The sports of the spot, in the order sailing,"
        " windsurfing, kitesurfing, surfing; at least one."
    )
    lat: float
    lon: float
    name: str | None
    place: str | None = Field(
        description="The place OSM gives (addr:city, else is_in), when it does."
    )
    osm_url: str = Field(description="The object on openstreetmap.org.")


class WaterSportSpotsBody(BaseModel):
    spots: list[WaterSportSpotBody]
    more: bool = Field(description="The box has more spots: ask a smaller one.")
    attribution: str = Field(description="To show with the spots.")


class WaterSportSpotDetailBody(BaseModel):
    """packages/shared-types/fixtures/water-sport-spot.json."""

    spot: WaterSportSpotBody
    outings_here: int | None = Field(
        description=f"The asker's own outings on the water that started within"
        f" {OUTINGS_NEAR_M} m; null without a token."
    )
    attribution: str


def _body(stored: Stored) -> WaterSportSpotBody:
    spot = stored.spot
    return WaterSportSpotBody(
        id=stored.id,
        kind=spot.kind,
        sports=list(spot.sports),
        lat=round(spot.point[0], 6),
        lon=round(spot.point[1], 6),
        name=spot.name,
        place=spot.place,
        osm_url=f"https://www.openstreetmap.org/{spot.osm_type}/{spot.osm_id}",
    )


def check_box(south: float, west: float, north: float, east: float) -> None:
    if south > north or west > east:
        raise HTTPException(422, BOX_UPSIDE_DOWN)
    if north - south > MAX_BOX_DEG or east - west > MAX_BOX_DEG:
        raise HTTPException(422, BOX_TOO_WIDE)


def viewer_of(
    accounts: Annotated[Accounts, Depends(accounts_of)], credentials: Credentials
) -> UserBody | None:
    """The account of the token when the request carries one: a spot is
    answered without one too. A token that is no session's is 401, as
    everywhere."""
    return None if credentials is None else accounts.user_of(credentials.credentials)


def water_sport_spots_routes() -> APIRouter:
    router = APIRouter(tags=["water sport spots"], responses=ACCOUNT_ERRORS)

    @router.get("/water-sport-spots", responses={422: {"model": ErrorBody}})
    def water_sport_spots(
        accounts: Annotated[Accounts, Depends(accounts_of)],
        south: Annotated[float, Query(ge=-90, le=90)],
        west: Annotated[float, Query(ge=-180, le=180)],
        north: Annotated[float, Query(ge=-90, le=90)],
        east: Annotated[float, Query(ge=-180, le=180)],
        sport: WaterSport | None = None,
        limit: Annotated[int, Query(ge=1, le=MAX_SPOTS)] = MAX_SPOTS,
    ) -> WaterSportSpotsBody:
        check_box(south, west, north, east)
        with accounts.database.connect() as conn:
            found, more = spots_in(conn, (south, west, north, east), sport, limit)
        return WaterSportSpotsBody(
            spots=[_body(s) for s in found], more=more, attribution=ATTRIBUTION
        )

    @router.get("/water-sport-spots/{spot_id}", responses={404: {"model": ErrorBody}})
    def water_sport_spot(
        spot_id: Annotated[int, Path(ge=1, le=2**63 - 1)],
        accounts: Annotated[Accounts, Depends(accounts_of)],
        viewer: Annotated[UserBody | None, Depends(viewer_of)],
    ) -> WaterSportSpotDetailBody:
        with accounts.database.connect() as conn:
            stored = spot_of(conn, spot_id)
            if stored is None:
                raise HTTPException(404, NO_SPOT)
            here = None if viewer is None else outings_near(conn, viewer.id, stored)
        return WaterSportSpotDetailBody(
            spot=_body(stored), outings_here=here, attribution=ATTRIBUTION
        )

    return router


def install_water_sport_spots(app: FastAPI) -> None:
    """The water sport spots' routes; after install_accounts, which sets the
    database and the errors."""
    app.include_router(water_sport_spots_routes())
