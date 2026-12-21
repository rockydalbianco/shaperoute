"""The FIT course (TASK-599, ADR-0465), read back with a small reader of
the protocol written here, independent of the writer."""

import struct
from datetime import UTC, datetime, timedelta, timezone
from typing import Any

import pytest

from route_engine.export_fit import (
    FIT_EPOCH_S,
    MESG_COURSE,
    MESG_COURSE_POINT,
    MESG_EVENT,
    MESG_FILE_ID,
    MESG_LAP,
    MESG_RECORD,
    NAME_BYTES,
    PAUSE,
    POINT_GENERIC,
    POINT_LEFT,
    POINT_RIGHT,
    POINT_SHARP_LEFT,
    POINT_STRAIGHT,
    POINT_U_TURN,
    RESUME,
    SPORT_RUNNING,
    CoursePoint,
    distances_along,
    fit_crc,
    fit_name,
    to_fit_course,
    turn_point,
    walk_points,
)
from route_engine.geo import path_length_m

WHEN = datetime(2026, 12, 8, 9, 0, tzinfo=UTC)
WHEN_FIT = int(WHEN.timestamp()) - FIT_EPOCH_S
# A small square in Levico Terme, about 100 m a side.
SQUARE = [
    (46.0122, 11.2986),
    (46.0131, 11.2986),
    (46.0131, 11.2999),
    (46.0122, 11.2999),
    (46.0122, 11.2986),
]
RUN_MPS = 2.8
DEGREES_PER_SEMICIRCLE = 180 / 2**31

_UNPACK = {0x00: "B", 0x84: "H", 0x85: "i", 0x86: "I"}


def read_fit(data: bytes) -> list[tuple[int, dict[int, Any]]]:
    """The data messages of a FIT file, as (global number, {field: value}),
    after checking its header and both CRCs."""
    size, _, _, data_size, magic = struct.unpack_from("<BBHI4s", data)
    assert size == 14
    assert magic == b".FIT"
    assert struct.unpack_from("<H", data, 12)[0] == fit_crc(data[:12])
    assert len(data) == size + data_size + 2
    assert struct.unpack_from("<H", data, len(data) - 2)[0] == fit_crc(data[:-2])
    definitions: dict[int, tuple[int, list[tuple[int, int, int]]]] = {}
    messages: list[tuple[int, dict[int, Any]]] = []
    at = size
    end = size + data_size
    while at < end:
        header = data[at]
        at += 1
        assert header & 0x80 == 0, "no compressed timestamps"
        local = header & 0x0F
        if header & 0x40:
            _, architecture, number, count = struct.unpack_from("<BBHB", data, at)
            assert architecture == 0
            at += 5
            fields = []
            for _ in range(count):
                fields.append(struct.unpack_from("<BBB", data, at))
                at += 3
            definitions[local] = (number, fields)
            continue
        number, fields = definitions[local]
        values: dict[int, Any] = {}
        for field, field_size, base in fields:
            raw = data[at : at + field_size]
            at += field_size
            if base == 0x07:
                values[field] = raw.split(b"\0")[0].decode("utf-8")
            else:
                (values[field],) = struct.unpack("<" + _UNPACK[base], raw)
        messages.append((number, values))
    assert at == end
    return messages


def of(messages: list[tuple[int, dict[int, Any]]], number: int) -> list[dict]:
    return [values for kind, values in messages if kind == number]


def test_the_crc_is_the_protocols() -> None:
    # CRC-16/ARC, the check value of the catalogue of CRCs.
    assert fit_crc(b"123456789") == 0xBB3D
    assert fit_crc(b"") == 0


def test_a_course_reads_back_with_its_header_and_crcs() -> None:
    data = to_fit_course(SQUARE, "Square", WHEN, RUN_MPS, SPORT_RUNNING)
    messages = read_fit(data)
    kinds = [kind for kind, _ in messages]
    assert kinds[:4] == [MESG_FILE_ID, MESG_COURSE, MESG_LAP, MESG_EVENT]
    assert kinds[4 : 4 + len(SQUARE)] == [MESG_RECORD] * len(SQUARE)
    assert kinds[4 + len(SQUARE)] == MESG_EVENT
    (file_id,) = of(messages, MESG_FILE_ID)
    assert file_id[0] == 6  # a course
    assert file_id[4] == WHEN_FIT
    (course,) = of(messages, MESG_COURSE)
    assert course == {4: SPORT_RUNNING, 5: "Square"}


def test_the_same_arguments_give_the_same_bytes() -> None:
    one = to_fit_course(SQUARE, "Square", WHEN, RUN_MPS)
    assert one == to_fit_course(SQUARE, "Square", WHEN, RUN_MPS)
    assert one[:14] == struct.pack(
        "<BBHI4sH", 14, 0x20, 2105, len(one) - 16, b".FIT", fit_crc(one[:12])
    )


def test_records_carry_the_points_the_distance_and_a_steady_time() -> None:
    messages = read_fit(to_fit_course(SQUARE, "Square", WHEN, RUN_MPS))
    records = of(messages, MESG_RECORD)
    assert len(records) == len(SQUARE)
    along = distances_along(SQUARE)
    for record, (lat, lon), distance_m in zip(records, SQUARE, along, strict=True):
        assert record[0] * DEGREES_PER_SEMICIRCLE == pytest.approx(lat, abs=1e-7)
        assert record[1] * DEGREES_PER_SEMICIRCLE == pytest.approx(lon, abs=1e-7)
        assert record[5] == round(distance_m * 100)
        assert record[253] == WHEN_FIT + round(distance_m / RUN_MPS)
    assert along[-1] == pytest.approx(path_length_m(SQUARE))
    assert 380 < along[-1] < 420


def test_the_lap_sums_the_course_up() -> None:
    messages = read_fit(to_fit_course(SQUARE, "Square", WHEN, RUN_MPS))
    (lap,) = of(messages, MESG_LAP)
    total_m = path_length_m(SQUARE)
    seconds = round(total_m / RUN_MPS)
    assert lap[2] == WHEN_FIT
    assert lap[253] == WHEN_FIT + seconds
    assert lap[7] == lap[8] == seconds * 1000
    assert lap[9] == round(total_m * 100)
    start, stop = of(messages, MESG_EVENT)
    assert (start[0], start[1], start[253]) == (0, 0, WHEN_FIT)
    assert (stop[0], stop[1], stop[253]) == (0, 4, WHEN_FIT + seconds)


def test_turns_become_course_points_in_the_order_of_the_route() -> None:
    along = distances_along(SQUARE)
    said = [
        turn_point(SQUARE[2], along[2], "right", "Via Roma"),
        turn_point(SQUARE[1], along[1], "sharp-left", None),
        turn_point(SQUARE[3], along[3], "u-turn", "Viale Vittorio Emanuele III"),
    ]
    assert all(point is not None for point in said)
    messages = read_fit(
        to_fit_course(
            SQUARE, "Square", WHEN, RUN_MPS, course_points=[p for p in said if p]
        )
    )
    points = of(messages, MESG_COURSE_POINT)
    assert [point[254] for point in points] == [0, 1, 2]
    assert [point[5] for point in points] == [
        POINT_SHARP_LEFT,
        POINT_RIGHT,
        POINT_U_TURN,
    ]
    assert [point[6] for point in points] == [
        "",
        "Via Roma",
        "Viale Vittorio ",
    ]
    assert [point[4] for point in points] == [round(d * 100) for d in along[1:4]]
    assert [point[1] for point in points] == [
        WHEN_FIT + round(d / RUN_MPS) for d in along[1:4]
    ]


def test_the_departure_is_not_announced() -> None:
    assert turn_point(SQUARE[0], 0.0, "depart", "Via Roma") is None
    assert turn_point(SQUARE[0], 0.0, "roundabout", "Via Roma") is None
    straight = turn_point(SQUARE[1], 10.0, "straight", "Via Roma")
    assert straight == CoursePoint(SQUARE[1], 10.0, POINT_STRAIGHT, "Via Roma")
    # No street, no name: the watch says the turn in its own language
    # (TASK-599 F2), never in English.
    left = turn_point(SQUARE[1], 10.0, "left", "")
    assert left == CoursePoint(SQUARE[1], 10.0, POINT_LEFT, "")


def test_walks_between_letters_pause_and_resume() -> None:
    along = distances_along(SQUARE)
    said = walk_points(SQUARE, [(1, 2)])
    assert said == [
        CoursePoint(SQUARE[1], along[1], POINT_GENERIC, PAUSE),
        CoursePoint(SQUARE[2], along[2], POINT_GENERIC, RESUME),
    ]
    with pytest.raises(ValueError, match="not within"):
        walk_points(SQUARE, [(3, 9)])


def test_a_point_beyond_the_ends_is_kept_on_the_route() -> None:
    far = CoursePoint(SQUARE[-1], 10_000.0, POINT_GENERIC, "End")
    before = CoursePoint(SQUARE[0], -5.0, POINT_GENERIC, "Start")
    messages = read_fit(
        to_fit_course(SQUARE, "Square", WHEN, RUN_MPS, course_points=[far, before])
    )
    first, last = of(messages, MESG_COURSE_POINT)
    assert first[4] == 0
    assert last[4] == round(path_length_m(SQUARE) * 100)


def test_names_are_cut_without_splitting_a_letter() -> None:
    assert fit_name("Heart 5 km") == b"Heart 5 km"
    assert len(fit_name("A very long course name")) == NAME_BYTES
    # «à» is two bytes: after 14 others the 15th byte would split it.
    assert fit_name("Cuore di Citta" + "à") == b"Cuore di Citta"
    assert fit_name("Cuore di Città") == "Cuore di Città".encode()
    assert fit_name("ééééééééé") == "ééééééé".encode()
    messages = read_fit(to_fit_course(SQUARE, "Cuore di Città!", WHEN, RUN_MPS))
    assert of(messages, MESG_COURSE)[0][5] == "Cuore di Città"


def test_time_follows_the_utc_instant() -> None:
    rome = WHEN.astimezone(timezone(timedelta(hours=1)))
    assert to_fit_course(SQUARE, "S", rome, RUN_MPS) == to_fit_course(
        SQUARE, "S", WHEN, RUN_MPS
    )


def test_bad_arguments_are_refused() -> None:
    with pytest.raises(ValueError, match="timezone"):
        to_fit_course(SQUARE, "S", datetime(2026, 12, 8), RUN_MPS)
    with pytest.raises(ValueError, match="two points"):
        to_fit_course(SQUARE[:1], "S", WHEN, RUN_MPS)
    with pytest.raises(ValueError, match="speed"):
        to_fit_course(SQUARE, "S", WHEN, 0.0)


def test_a_long_route_keeps_one_definition_per_kind() -> None:
    points = [(46.0 + i * 1e-4, 11.0) for i in range(6000)]
    data = to_fit_course(points, "Long", WHEN, RUN_MPS)
    messages = read_fit(data)
    assert len(of(messages, MESG_RECORD)) == 6000
    # Header, 4 definitions before the records' and the second event's
    # reuse, 6000 records of 17 bytes: the size stays near 100 KB.
    assert len(data) < 6000 * 17 + 400


# TASK-599 F2 (code scan of 2026-12-10, point 3).


def test_the_date_line_fits_a_sint32() -> None:
    line = [(0.0, 179.9999), (0.0, 180.0)]
    messages = read_fit(to_fit_course(line, "East", WHEN, RUN_MPS))
    records = of(messages, MESG_RECORD)
    assert records[-1][1] == 2**31 - 1
    west = read_fit(to_fit_course([(0.0, -180.0), (0.0, -179.9)], "W", WHEN, RUN_MPS))
    assert of(west, MESG_RECORD)[0][1] == -(2**31)


def test_a_course_too_long_is_refused() -> None:
    with pytest.raises(ValueError, match="at most"):
        to_fit_course([(0.0, 0.0), (0.0, 10.0)], "Far", WHEN, RUN_MPS)
