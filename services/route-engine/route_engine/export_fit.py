"""FIT course export: a route as a watch follows it (TASK-599, ADR-0465).

A Garmin, a COROS or a Suunto takes a FIT file of type "course" as a route
to follow: one record per point, with the distance along the route and a
time at a steady speed (the watch's virtual partner), and one course point
for each turn, which the watch announces. The FIT protocol is public; the
few messages a course needs are written here by hand, with no library:
the file header, a definition before the first message of each kind, the
messages, and the CRC-16 of the protocol at the end.

The file draws no route: route_store leaves it out of the fingerprint of
the routes kept (NOT_ROUTES), and no module of the engine imports it.
"""

from __future__ import annotations

import struct
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime

from route_engine.geo import LatLon, haversine_m

# The FIT epoch, 1989-12-31T00:00:00Z, in Unix seconds.
FIT_EPOCH_S = 631_065_600
# Protocol 2.0 and the profile the messages below follow (21.05).
PROTOCOL_VERSION = 0x20
PROFILE_VERSION = 2105
HEADER_SIZE = 14

# file_id.type: a course.
FILE_COURSE = 6
# file_id.manufacturer: "development", for a maker with no number of its own.
MANUFACTURER_DEVELOPMENT = 255

# Global message numbers.
MESG_FILE_ID = 0
MESG_LAP = 19
MESG_RECORD = 20
MESG_EVENT = 21
MESG_COURSE = 31
MESG_COURSE_POINT = 32

# Base types (FIT profile, «Base Types»).
ENUM = 0x00
UINT16 = 0x84
SINT32 = 0x85
UINT32 = 0x86
STRING = 0x07

# event.event and event.event_type: the timer starts and stops.
EVENT_TIMER = 0
EVENT_START = 0
EVENT_STOP_ALL = 4
# lap.event, lap.event_type.
EVENT_LAP = 9
EVENT_STOP = 1

# sport (FIT profile, enum «sport»): the ones MuW routes are drawn for.
SPORT_GENERIC = 0
SPORT_RUNNING = 1
SPORT_CYCLING = 2
SPORT_SWIMMING = 5
SPORT_WALKING = 11
SPORT_HIKING = 17
SPORT_PADDLING = 19

# course_point.type (FIT profile, enum «course_point»).
POINT_GENERIC = 0
POINT_LEFT = 6
POINT_RIGHT = 7
POINT_STRAIGHT = 8
POINT_SHARP_LEFT = 20
POINT_SHARP_RIGHT = 22
POINT_U_TURN = 23

# The engine's turns (directions.Turn) as the watch names them; "depart"
# is not announced.
TURN_POINT_TYPES: dict[str, int] = {
    "left": POINT_LEFT,
    "right": POINT_RIGHT,
    "straight": POINT_STRAIGHT,
    "sharp-left": POINT_SHARP_LEFT,
    "sharp-right": POINT_SHARP_RIGHT,
    "u-turn": POINT_U_TURN,
}

# The longest course: its distance in cm must fit a uint32 (about 42 950
# km); far more than any route of ours (TASK-599 F2, code scan 2026-12-10).
MAX_COURSE_M = 1_000_000

# A Garmin shows about 15 characters of a course's name; a course point's
# name is a field of 16 bytes here, the last one the closing zero.
NAME_BYTES = 15

# The waypoints around a walk between two letters, as in the GPX (TASK-197).
PAUSE = "Pause"
RESUME = "Resume"

_CRC_TABLE = (
    0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401,
    0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400,
)  # fmt: skip

_SEMICIRCLES_PER_DEGREE = 2**31 / 180


@dataclass(frozen=True)
class CoursePoint:
    """A point the watch announces: `distance_m` along the route from its
    start, `kind` a course_point type, `name` what the watch shows."""

    point: LatLon
    distance_m: float
    kind: int
    name: str


def fit_crc(data: bytes, crc: int = 0) -> int:
    """The CRC-16 of the FIT protocol (CRC-16/ARC) of `data`, from `crc`."""
    for byte in data:
        for nibble in (byte & 0x0F, byte >> 4):
            low = _CRC_TABLE[crc & 0x0F]
            crc = (crc >> 4) & 0x0FFF
            crc = crc ^ low ^ _CRC_TABLE[nibble]
    return crc


def fit_name(text: str) -> bytes:
    """`text` in UTF-8, cut to NAME_BYTES without splitting a character."""
    encoded = text.encode("utf-8")[:NAME_BYTES]
    return encoded.decode("utf-8", errors="ignore").encode("utf-8")


def turn_point(
    point: LatLon, distance_m: float, turn: str, street: str | None
) -> CoursePoint | None:
    """The course point of one direction of the route; None for the
    departure, or for a turn the watch has no name for. The street entered
    is its name; a road with none gives no name, and the watch shows the
    turn by its type, in its own language (TASK-599 F2)."""
    kind = TURN_POINT_TYPES.get(turn)
    if kind is None:
        return None
    return CoursePoint(point, distance_m, kind, street or "")


def walk_points(
    points: Sequence[LatLon], walks: Sequence[tuple[int, int]]
) -> list[CoursePoint]:
    """PAUSE where each walk between two letters begins and RESUME where it
    ends, as the GPX has them; `walks` are [from, to] indices into
    `points` (RouteResult.walks)."""
    along = distances_along(points)
    said: list[CoursePoint] = []
    for start, end in walks:
        if not 0 <= start <= end < len(points):
            raise ValueError(f"walk [{start}, {end}] is not within the points")
        said.append(CoursePoint(points[start], along[start], POINT_GENERIC, PAUSE))
        said.append(CoursePoint(points[end], along[end], POINT_GENERIC, RESUME))
    return said


def distances_along(points: Sequence[LatLon]) -> list[float]:
    """The distance of each point from the first, along the line, in m."""
    along = [0.0]
    for a, b in zip(points, points[1:], strict=False):
        along.append(along[-1] + haversine_m(a, b))
    return along


def to_fit_course(
    points: Sequence[LatLon],
    name: str,
    when: datetime,
    speed_mps: float,
    sport: int = SPORT_GENERIC,
    course_points: Sequence[CoursePoint] = (),
) -> bytes:
    """`points` as a FIT course file. The route starts at `when` (timezone-
    aware) and goes at `speed_mps`, the pace of the watch's virtual
    partner; `course_points` are announced on the way, in the order of
    their distance. The same arguments give the same bytes."""
    if when.tzinfo is None:
        raise ValueError("FIT time must be timezone-aware")
    if len(points) < 2:
        raise ValueError("a course needs at least two points")
    if not speed_mps > 0:
        raise ValueError("the speed must be more than zero")

    start_s = _fit_time(when)
    along = distances_along(points)

    def at(distance_m: float) -> int:
        return start_s + round(distance_m / speed_mps)

    total_m = along[-1]
    if total_m > MAX_COURSE_M:
        raise ValueError(f"a course is at most {MAX_COURSE_M} m long")
    end_s = at(total_m)
    writer = _Writer()

    writer.message(
        MESG_FILE_ID,
        [(0, ENUM, FILE_COURSE), (1, UINT16, MANUFACTURER_DEVELOPMENT),
         (2, UINT16, 0), (4, UINT32, start_s)],
    )  # fmt: skip
    writer.message(
        MESG_COURSE, [(4, ENUM, sport), (5, STRING, _zero_ended(fit_name(name)))]
    )
    first, last = points[0], points[-1]
    elapsed_ms = (end_s - start_s) * 1000
    writer.message(
        MESG_LAP,
        [(253, UINT32, end_s), (0, ENUM, EVENT_LAP), (1, ENUM, EVENT_STOP),
         (2, UINT32, start_s),
         (3, SINT32, _semicircles(first[0])), (4, SINT32, _semicircles(first[1])),
         (5, SINT32, _semicircles(last[0])), (6, SINT32, _semicircles(last[1])),
         (7, UINT32, elapsed_ms), (8, UINT32, elapsed_ms),
         (9, UINT32, round(total_m * 100))],
    )  # fmt: skip
    writer.message(
        MESG_EVENT,
        [(253, UINT32, start_s), (0, ENUM, EVENT_TIMER), (1, ENUM, EVENT_START)],
    )
    for (lat, lon), distance_m in zip(points, along, strict=True):
        writer.message(
            MESG_RECORD,
            [(253, UINT32, at(distance_m)), (0, SINT32, _semicircles(lat)),
             (1, SINT32, _semicircles(lon)), (5, UINT32, round(distance_m * 100))],
        )  # fmt: skip
    writer.message(
        MESG_EVENT,
        [(253, UINT32, end_s), (0, ENUM, EVENT_TIMER), (1, ENUM, EVENT_STOP_ALL)],
    )
    ordered = sorted(course_points, key=lambda said: said.distance_m)
    for index, said in enumerate(ordered):
        distance_m = min(max(said.distance_m, 0.0), total_m)
        writer.message(
            MESG_COURSE_POINT,
            [(254, UINT16, index), (1, UINT32, at(distance_m)),
             (2, SINT32, _semicircles(said.point[0])),
             (3, SINT32, _semicircles(said.point[1])),
             (4, UINT32, round(distance_m * 100)), (5, ENUM, said.kind),
             (6, STRING, fit_name(said.name).ljust(NAME_BYTES + 1, b"\0"))],
        )  # fmt: skip
    return writer.file()


def _fit_time(when: datetime) -> int:
    return int(when.astimezone(UTC).timestamp()) - FIT_EPOCH_S


def _semicircles(degrees: float) -> int:
    """`degrees` in semicircles, a sint32: 180° exactly is 2^31, one past
    the largest, so it is the largest (TASK-599 F2)."""
    return min(max(round(degrees * _SEMICIRCLES_PER_DEGREE), -(2**31)), 2**31 - 1)


def _zero_ended(text: bytes) -> bytes:
    return text + b"\0"


_FORMATS = {ENUM: "B", UINT16: "H", SINT32: "i", UINT32: "I"}

Field = tuple[int, int, int | bytes]


class _Writer:
    """The messages of one file, each kind defined before its first message
    and again when its fields change size (a name of another length)."""

    def __init__(self) -> None:
        self._body = bytearray()
        # Local message type (0..15) of each layout, in order of first use.
        self._locals: dict[tuple[int, tuple[tuple[int, int, int], ...]], int] = {}
        self._current: dict[int, tuple[int, tuple[tuple[int, int, int], ...]]] = {}

    def message(self, global_number: int, fields: Sequence[Field]) -> None:
        layout = tuple(
            (number, base, len(value) if isinstance(value, bytes) else 0)
            for number, base, value in fields
        )
        key = (global_number, layout)
        local = self._locals.setdefault(key, len(self._locals) % 16)
        if self._current.get(local) != key:
            self._define(local, global_number, fields)
            self._current[local] = key
        self._body.append(local)
        for _, base, value in fields:
            if isinstance(value, bytes):
                self._body += value
            else:
                self._body += struct.pack("<" + _FORMATS[base], value)

    def _define(self, local: int, global_number: int, fields: Sequence[Field]) -> None:
        self._body += struct.pack(
            "<BBBHB", 0x40 | local, 0, 0, global_number, len(fields)
        )
        for number, base, value in fields:
            size = (
                len(value)
                if isinstance(value, bytes)
                else struct.calcsize("<" + _FORMATS[base])
            )
            self._body += struct.pack("<BBB", number, size, base)

    def file(self) -> bytes:
        header = struct.pack(
            "<BBHI4s",
            HEADER_SIZE,
            PROTOCOL_VERSION,
            PROFILE_VERSION,
            len(self._body),
            b".FIT",
        )
        header += struct.pack("<H", fit_crc(header))
        content = header + bytes(self._body)
        return content + struct.pack("<H", fit_crc(content))
