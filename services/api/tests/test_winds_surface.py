"""The wind 10 m above the ground and its gusts for the water sports
(TASK-533 part D1b, ADR-0428 precisazione D): ICON-D2's own files on its
cells, ECMWF's from the files of the wind aloft, kept beside it, given by
GET /winds/surface as numbers only, from the finest fresh model that has a
value at the place. No network: GRIB messages made with eccodes' samples,
the transport a fake."""

from __future__ import annotations

import json
import math
from datetime import UTC, datetime, timedelta
from pathlib import Path

import eccodes
import numpy as np
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from shaperoute_api.winds.api import install_winds, winds_routes
from shaperoute_api.winds.grid import (
    LEVELS,
    MISSING,
    UNIT_MS,
    Area,
    SurfaceGrid,
    WindGrid,
)
from shaperoute_api.winds.sources import (
    ECMWF,
    ICON_D2,
    ICON_EU,
    ICON_EU_BASE,
    dwd_cells_url,
    ecmwf,
    ecmwf_surface_ranges,
    ecmwf_url,
    icon_d2_cells_url,
    icon_d2_single_url,
    icon_d2_surface,
    icon_eu_single_url,
    icon_eu_surface,
)
from shaperoute_api.winds.store import WindStore

RUN = datetime(2026, 12, 5, 6, 0, tzinfo=UTC)
GRID_ID = "c6b12daa91ad64045b26c1b6452a2a20"


class Fake:
    def __init__(self, files: dict[str, bytes]) -> None:
        self.files = files
        self.asked: list[tuple[str, tuple[int, int] | None]] = []

    def get(self, url: str, byte_range: tuple[int, int] | None = None) -> bytes:
        self.asked.append((url, byte_range))
        body = self.files[url]
        if byte_range is None:
            return body
        return body[byte_range[0] : byte_range[0] + byte_range[1]]


def cells_grib(values: np.ndarray, number: int = 2, grid_id: str = GRID_ID) -> bytes:
    """One GRIB2 message on ICON's own cells, as DWD gives them."""
    handle = eccodes.codes_grib_new_from_samples("GRIB2")
    try:
        eccodes.codes_set(handle, "gridDefinitionTemplateNumber", 101)
        eccodes.codes_set(handle, "numberOfDataPoints", len(values))
        eccodes.codes_set(handle, "uuidOfHGrid", grid_id)
        eccodes.codes_set(handle, "discipline", 0)
        eccodes.codes_set(handle, "parameterCategory", 2)
        eccodes.codes_set(handle, "parameterNumber", number)
        eccodes.codes_set(handle, "typeOfFirstFixedSurface", 103)
        eccodes.codes_set(handle, "level", 10)
        eccodes.codes_set(handle, "bitmapPresent", 1)
        eccodes.codes_set(handle, "missingValue", 9999.0)
        eccodes.codes_set_values(handle, values.astype(float))
        return eccodes.codes_get_message(handle)
    finally:
        eccodes.codes_release(handle)


def regular_grib(name: str, values: np.ndarray, level: int = 10) -> bytes:
    """One GRIB2 message on a regular grid from 80 N, 170 W every 10°, north
    row first, as ECMWF's files; `name` its shortName."""
    nj, ni = values.shape
    handle = eccodes.codes_grib_new_from_samples("regular_ll_pl_grib2")
    try:
        eccodes.codes_set(handle, "Ni", ni)
        eccodes.codes_set(handle, "Nj", nj)
        eccodes.codes_set(handle, "jScansPositively", 0)
        eccodes.codes_set(handle, "latitudeOfFirstGridPointInDegrees", 80.0)
        eccodes.codes_set(
            handle, "latitudeOfLastGridPointInDegrees", 80.0 - 10 * (nj - 1)
        )
        eccodes.codes_set(handle, "longitudeOfFirstGridPointInDegrees", 190.0)
        eccodes.codes_set(
            handle, "longitudeOfLastGridPointInDegrees", (190.0 + 10 * (ni - 1)) % 360
        )
        eccodes.codes_set(handle, "iDirectionIncrementInDegrees", 10.0)
        eccodes.codes_set(handle, "jDirectionIncrementInDegrees", 10.0)
        if name in ("u", "v"):
            eccodes.codes_set(handle, "shortName", name)
        else:
            # 10u, 10v, 10fg: ECMWF's own parameters at 10 m.
            eccodes.codes_set(handle, "typeOfFirstFixedSurface", 103)
            eccodes.codes_set(
                handle,
                "paramId",
                {"10u": 165, "10v": 166, "10fg": 49}[name],
            )
        eccodes.codes_set(handle, "level", level)
        eccodes.codes_set_values(handle, values.astype(float).ravel())
        return eccodes.codes_get_message(handle)
    finally:
        eccodes.codes_release(handle)


# Made-up cells every 0.05° round a small piece of the Garda.
GARDA = Area("alps", 45.6, 46.0, 10.6, 11.0)
CELL_LAT, CELL_LON = (
    a.ravel()
    for a in np.meshgrid(
        np.arange(45.4, 46.22, 0.05) + 0.004, np.arange(10.4, 11.22, 0.05) - 0.003
    )
)


def surface_cells(var: str, hour: int) -> np.ndarray:
    if var == "U_10M":
        return 2.0 + 10 * (CELL_LON - 10.4) + hour
    if var == "V_10M":
        return -1.0 + 5 * (CELL_LAT - 45.4)
    return np.full(CELL_LAT.shape, 8.0 + hour)  # VMAX_10M


def icon_files(hours: range, model: str = ICON_D2) -> dict[str, bytes]:
    if model == ICON_D2:
        cells, single = icon_d2_cells_url, icon_d2_single_url
    else:
        cells, single = (
            lambda run, name: dwd_cells_url(ICON_EU_BASE, run, name)
        ), icon_eu_single_url
    files = {
        cells(RUN, "CLAT"): cells_grib(CELL_LAT),
        cells(RUN, "CLON"): cells_grib(CELL_LON),
    }
    for hour in hours:
        for number, var in ((2, "U_10M"), (3, "V_10M"), (22, "VMAX_10M")):
            if var == "VMAX_10M" and hour == 0:
                continue
            files[single(RUN, var, hour)] = cells_grib(surface_cells(var, hour), number)
    return files


def test_icon_d2_surface_from_its_own_files_on_the_cells():
    transport = Fake(icon_files(range(3)))
    grid = icon_d2_surface(RUN, transport, hours=range(3), area=GARDA, step_deg=0.1)
    assert isinstance(grid, SurfaceGrid)
    assert grid.source == ICON_D2 and grid.area == "alps"
    assert grid.hours == (0, 1, 2) and grid.u.shape == (3, 5, 5)
    lat, lon = 45.8, 10.8
    nearest = np.argmin(
        np.hypot(CELL_LAT - lat, (CELL_LON - lon) * math.cos(math.radians(lat)))
    )
    hours = grid.at(lat, lon)
    wind, gust = hours[2]
    assert wind is not None
    assert abs(wind[0] - surface_cells("U_10M", 2)[nearest]) <= UNIT_MS / 2
    assert abs(wind[1] - surface_cells("V_10M", 2)[nearest]) <= UNIT_MS / 2
    assert gust == 10.0
    # At the run's start no gust: the model has had no hour to see one.
    assert hours[0][1] is None
    # The cells once, then u, v and the gust of each hour but the first.
    assert len(transport.asked) == 2 + 3 * 3 - 1
    assert icon_d2_single_url(RUN, "VMAX_10M", 7) == (
        "https://opendata.dwd.de/weather/nwp/v1/m/icon-d2/p/VMAX_10M/"
        "r/2026-12-05T06:00/s/PT007H00M.grib2"
    )


def test_icon_d2_surface_refuses_a_field_on_other_cells():
    files = icon_files(range(1))
    files[icon_d2_single_url(RUN, "V_10M", 0)] = cells_grib(
        surface_cells("V_10M", 0), 3, grid_id="0" * 32
    )
    with pytest.raises(ValueError, match="other cells"):
        icon_d2_surface(RUN, Fake(files), hours=range(1), area=GARDA, step_deg=0.1)


def test_icon_eu_surface_from_its_own_files_on_the_cells():
    """ICON-EU (TASK-533 D1c): the same files as ICON-D2's, in its own tree,
    for the coasts ICON-D2 does not reach."""
    transport = Fake(icon_files(range(2), ICON_EU))
    grid = icon_eu_surface(
        RUN, transport, hours=range(2), area=GARDA, step_deg=0.1, box_deg=0.2
    )
    assert grid.source == ICON_EU and grid.hours == (0, 1)
    assert all("/m/icon-eu/" in url for url, _ in transport.asked)
    wind, gust = grid.at(45.8, 10.8)[1]
    assert wind is not None and gust == 9.0
    assert icon_eu_single_url(RUN, "U_10M", 48) == (
        "https://opendata.dwd.de/weather/nwp/v1/m/icon-eu/p/U_10M/"
        "r/2026-12-05T06:00/s/PT048H00M.grib2"
    )


class StepFile:
    """One step's file of ECMWF and its .index, field after field."""

    def __init__(self) -> None:
        self.body = b""
        self.index: list[dict[str, object]] = []

    def add(self, entry: dict[str, str], message: bytes) -> None:
        self.index.append({**entry, "_offset": len(self.body), "_length": len(message)})
        self.body += message


def ecmwf_files(hours: tuple[int, ...], gust_at: tuple[int, ...]) -> dict[str, bytes]:
    files = {}
    for hour in hours:
        step = StepFile()
        for level in LEVELS:
            for var in ("u", "v"):
                step.add(
                    {"levtype": "pl", "param": var, "levelist": str(level)},
                    regular_grib(var, np.full((9, 18), 5.0), level),
                )
        step.add(
            {"levtype": "sfc", "param": "2t"}, regular_grib("10u", np.zeros((9, 18)))
        )
        step.add(
            {"levtype": "sfc", "param": "10u"},
            regular_grib("10u", np.full((9, 18), 3.0 + hour)),
        )
        step.add(
            {"levtype": "sfc", "param": "10v"},
            regular_grib("10v", np.full((9, 18), -4.0)),
        )
        if hour in gust_at:
            step.add(
                {"levtype": "sfc", "param": "10fg"},
                regular_grib("10fg", np.full((9, 18), 9.0)),
            )
        url = ecmwf_url(RUN, hour)
        files[url] = step.body
        files[url.removesuffix(".grib2") + ".index"] = "\n".join(
            json.dumps(x) for x in step.index
        ).encode()
    return files


def test_ecmwf_gives_the_surface_from_the_same_files():
    hours = (0, 3, 6)
    transport = Fake(ecmwf_files(hours, gust_at=(0, 3)))
    europe = Area("europe", 35.0, 72.0, -12.0, 35.0)
    grids = ecmwf(RUN, transport, hours=hours, areas=(europe,), surface=True)
    aloft, surface = grids
    assert isinstance(aloft, WindGrid) and isinstance(surface, SurfaceGrid)
    assert surface.source == ECMWF and surface.area == "europe"
    at = surface.at(50.0, 10.0)
    assert at[1] == ((6.0, -4.0), 9.0)
    # No gust at the run's start, none where the file has none.
    assert at[0][1] is None and at[2][1] is None
    # Only the wind aloft and 10u, 10v, 10fg: not the 2 m temperature.
    ranges = [r for _, r in transport.asked if r is not None]
    assert len(ranges) == len(hours) * (len(LEVELS) * 2 + 2) + 2
    index = transport.files[ecmwf_url(RUN, 0).removesuffix(".grib2") + ".index"]
    assert len(ecmwf_surface_ranges(index.decode())) == 3


def test_ecmwf_without_surface_asks_as_before():
    hours = (0, 3)
    transport = Fake(ecmwf_files(hours, gust_at=hours))
    grids = ecmwf(RUN, transport, hours=hours, areas=(Area("europe", 35, 72, -12, 35),))
    assert len(grids) == 1 and isinstance(grids[0], WindGrid)
    ranges = [r for _, r in transport.asked if r is not None]
    assert len(ranges) == len(hours) * len(LEVELS) * 2


def a_surface(
    run: datetime, source: str = ICON_D2, area: str = "alps", empty_row: bool = False
) -> SurfaceGrid:
    u = np.full((3, 4, 4), 6, dtype=np.int8)  # 3 m/s
    v = np.full((3, 4, 4), 8, dtype=np.int8)  # 4 m/s
    gust = np.full((3, 4, 4), 20, dtype=np.int8)  # 10 m/s
    gust[0] = MISSING
    if empty_row:
        u[:, 0], v[:, 0] = MISSING, MISSING
    return SurfaceGrid(source, area, run, (0, 1, 2), 45.7, 10.7, 0.1, 0.1, u, v, gust)


def test_a_surface_grid_is_kept_beside_the_wind_aloft(tmp_path: Path):
    store = WindStore(tmp_path)
    path = store.save(a_surface(RUN))
    assert path.name == "icon-d2-alps-surface.npz"
    back = SurfaceGrid.load(path)
    assert back.run == RUN and np.array_equal(back.gust, a_surface(RUN).gust)
    assert not list(tmp_path.glob("*.part"))
    # Each reader takes only its own files.
    assert store.grids() == []
    assert [g.area for g in store.surface_grids()] == ["alps"]
    with pytest.raises(ValueError):
        SurfaceGrid.load(
            WindStore(tmp_path / "aloft").save(
                WindGrid(
                    ICON_D2,
                    "alps",
                    RUN,
                    (0,),
                    45.7,
                    10.7,
                    0.1,
                    0.1,
                    np.zeros((1, len(LEVELS), 2, 2), dtype=np.int8),
                    np.zeros((1, len(LEVELS), 2, 2), dtype=np.int8),
                )
            )
        )


def test_the_finest_fresh_surface_with_a_value_is_given(tmp_path: Path):
    store = WindStore(tmp_path)
    store.save(a_surface(RUN, ICON_D2, "alps", empty_row=True))
    store.save(a_surface(RUN - timedelta(hours=6), ECMWF, "europe"))
    later = RUN + timedelta(hours=2)
    assert store.best_surface(45.8, 10.8, later).source == ICON_D2
    # ICON-D2's empty rim: ECMWF.
    assert store.best_surface(45.7, 10.8, later).source == ECMWF
    # ICON-D2 too old: ECMWF.
    assert store.best_surface(45.8, 10.8, RUN + timedelta(hours=13)).source == ECMWF
    assert store.best_surface(10.0, 0.0, later) is None
    assert WindStore(None).best_surface(45.8, 10.8, later) is None


def test_icon_eu_comes_between_icon_d2_and_ecmwf(tmp_path: Path):
    store = WindStore(tmp_path)
    store.save(a_surface(RUN, ICON_D2, "alps", empty_row=True))
    store.save(a_surface(RUN, ICON_EU, "europe"))
    store.save(a_surface(RUN - timedelta(hours=6), ECMWF, "europe"))
    later = RUN + timedelta(hours=2)
    assert store.best_surface(45.8, 10.8, later).source == ICON_D2
    # ICON-D2's empty rim, or ICON-D2 too old: ICON-EU before ECMWF.
    assert store.best_surface(45.7, 10.8, later).source == ICON_EU
    assert store.best_surface(45.8, 10.8, RUN + timedelta(hours=13)).source == ICON_EU
    # ICON-EU is fresh for 18 hours, then ECMWF.
    assert store.best_surface(45.8, 10.8, RUN + timedelta(hours=19)).source == ECMWF


def test_get_winds_surface_numbers_only_from_the_hour_on(tmp_path: Path):
    store = WindStore(tmp_path)
    store.save(a_surface(RUN))
    app = FastAPI()
    app.include_router(
        winds_routes(store, now=lambda: RUN + timedelta(hours=1, minutes=40))
    )
    answer = TestClient(app).get(
        "/winds/surface", params={"lat": 45.80321, "lon": 10.80789}
    )
    assert answer.status_code == 200
    body = answer.json()
    assert body["source"] == ICON_D2
    assert body["attribution"] == "DWD ICON-D2, CC BY 4.0"
    # The place as it was used: about a kilometre.
    assert (body["lat"], body["lon"]) == (45.8, 10.81)
    assert [h["time"][:16] for h in body["hours"]] == [
        "2026-12-05T07:00",
        "2026-12-05T08:00",
    ]
    first = body["hours"][0]
    assert (first["speed_ms"], first["from_deg"], first["gust_ms"]) == (5.0, 217, 10.0)
    assert set(first) == {"time", "speed_ms", "from_deg", "gust_ms"}
    # Numbers only: no word on whether to go out.
    assert set(body) == {"source", "run", "attribution", "lat", "lon", "hours"}
    # Where no model reaches: said so.
    far = TestClient(app).get("/winds/surface", params={"lat": 10, "lon": 0})
    assert far.status_code == 503


def test_install_gives_the_surface_route_too(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.setenv("SHAPEROUTE_WINDS_DIR", str(tmp_path))
    app = FastAPI()
    install_winds(app)
    answer = TestClient(app).get("/winds/surface", params={"lat": 45.8, "lon": 10.8})
    assert answer.status_code == 503


def test_the_job_keeps_the_wind_aloft_when_the_surface_fails(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    from shaperoute_api.winds import job

    monkeypatch.setenv("SHAPEROUTE_WINDS_DIR", str(tmp_path))
    aloft = WindGrid(
        ICON_D2,
        "alps",
        RUN,
        (0,),
        45.7,
        10.7,
        0.1,
        0.1,
        np.zeros((1, len(LEVELS), 2, 2), dtype=np.int8),
        np.zeros((1, len(LEVELS), 2, 2), dtype=np.int8),
    )
    monkeypatch.setattr(job, "icon_d2", lambda run, transport: aloft)

    def broken(run, transport, **_):
        raise OSError("DWD did not answer")

    monkeypatch.setattr(job, "icon_d2_surface", broken)
    monkeypatch.setattr(
        job,
        "ecmwf",
        lambda run, transport, surface: [a_surface(run, ECMWF, "europe")],
    )
    assert job.run([ICON_D2, ECMWF], now=RUN + timedelta(hours=3)) == 0
    assert sorted(p.name for p in tmp_path.glob("*.npz")) == [
        "ecmwf-europe-surface.npz",
        "icon-d2-alps.npz",
    ]


def test_the_job_fails_only_when_nothing_is_kept(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    from shaperoute_api.winds import job

    monkeypatch.setenv("SHAPEROUTE_WINDS_DIR", str(tmp_path))

    def broken(run, transport, **_):
        raise OSError("no answer")

    for name in ("icon_d2", "icon_d2_surface", "ecmwf"):
        monkeypatch.setattr(job, name, broken)
    assert job.run([ICON_D2, ECMWF], now=RUN + timedelta(hours=3)) == 1


def test_the_job_fetches_icon_eu_for_the_surface_only(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    from shaperoute_api.winds import job

    monkeypatch.setenv("SHAPEROUTE_WINDS_DIR", str(tmp_path))
    asked: list[datetime] = []

    def surface(run, transport):
        asked.append(run)
        return a_surface(run, ICON_EU, "europe")

    monkeypatch.setattr(job, "icon_eu_surface", surface)
    # At 09:00 the 06 run is not whole yet: the 00 one.
    assert job.run([ICON_EU], now=RUN + timedelta(hours=3)) == 0
    assert asked == [RUN - timedelta(hours=6)]
    assert [p.name for p in tmp_path.glob("*.npz")] == ["icon-eu-europe-surface.npz"]
    assert len(job.fetches(ICON_EU, RUN, Fake({}))) == 1
    assert ICON_EU in job.SOURCES


def test_a_failed_icon_eu_run_keeps_the_last_good_file_in_one_line(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
):
    from urllib.error import HTTPError

    from shaperoute_api.winds import job

    monkeypatch.setenv("SHAPEROUTE_WINDS_DIR", str(tmp_path))
    WindStore(tmp_path).save(a_surface(RUN - timedelta(hours=6), ICON_EU, "europe"))
    kept = (tmp_path / "icon-eu-europe-surface.npz").read_bytes()

    def not_yet(run, transport):
        raise HTTPError("https://opendata.dwd.de/…", 404, "Not Found", None, None)

    monkeypatch.setattr(job, "icon_eu_surface", not_yet)
    with caplog.at_level("INFO", logger="winds.job"):
        assert job.run([ICON_EU], now=RUN + timedelta(hours=6)) == 1
    assert (tmp_path / "icon-eu-europe-surface.npz").read_bytes() == kept
    assert not list(tmp_path.glob("*.part"))
    failed = [r for r in caplog.records if "failed" in r.getMessage()]
    assert len(failed) == 1 and failed[0].exc_info is None
    assert "404" in failed[0].getMessage()
