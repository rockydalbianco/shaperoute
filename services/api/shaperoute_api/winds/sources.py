"""Where the wind comes from (TASK-479 part H, ADR-0388): two free sources
under CC BY 4.0, asked by the server alone, never with a user's place.

- **DWD ICON-D2** (opendata.dwd.de): about 2 km over Germany, the Alps and
  their neighbours, hourly to 48 h. One GRIB file per variable, level and
  hour: 392 files and some 270 MB a run for LEVELS. Since 2026-12-03 DWD
  gives them under weather/nwp/v1 and only on the model's own cells
  (TASK-533 D1a, ADR-0388 precisazione): the cells' centres come from
  CLAT and CLON, and each point of the Alps' grid takes its nearest cell
  (icosahedral.py).
- **DWD ICON-EU** (TASK-533 D1c): about 5 km over Europe, only the 10 m
  wind and its gusts for the water, 0–48 h, on the model's own cells like
  ICON-D2: where ICON-D2 does not reach (Sardinia, the south of Italy,
  France, Spain, Greece, the North Sea).
- **ECMWF IFS open data** (data.ecmwf.int): 0.25° over the earth, every
  3 h. One big file per step; its .index says where each field lies, so
  only the 8 fields of LEVELS are fetched by byte range, 4.8 MB of 98 MB.

The transport is a parameter: urllib on the server (no httpx in the
image), a fake in the tests.
"""

from __future__ import annotations

import json
import time
import urllib.request
from collections.abc import Iterable, Sequence
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from typing import Protocol

import eccodes
import numpy as np

from shaperoute_api.winds.grid import (
    LEVELS,
    MISSING,
    Area,
    Field,
    SurfaceGrid,
    WindGrid,
    crop,
    quantize,
)
from shaperoute_api.winds.icosahedral import BOX_DEG, Nearest, nearest_cells

USER_AGENT = "MuW/1.0 (https://getmuw.app)"
TIMEOUT_S = 60.0
TRIES = 3
# Files asked at once: one at a time, a run of ICON-D2 took some 40 min
# on the Mac (2026-11-26); the servers answer many in parallel.
WORKERS = 8

ICON_D2 = "icon-d2"
ICON_EU = "icon-eu"
ECMWF = "ecmwf"
ATTRIBUTION = {
    ICON_D2: "DWD ICON-D2, CC BY 4.0",
    ICON_EU: "DWD ICON-EU, CC BY 4.0",
    ECMWF: "ECMWF open data, CC BY 4.0",
}

ICON_D2_BASE = "https://opendata.dwd.de/weather/nwp/v1/m/icon-d2/p"
ICON_EU_BASE = "https://opendata.dwd.de/weather/nwp/v1/m/icon-eu/p"
ECMWF_BASE = "https://data.ecmwf.int/forecasts"

# The areas of the take-offs: the Alps for ICON-D2; Europe and the USA,
# MuW's zones, for ECMWF.
ALPS = Area("alps", 43.5, 48.5, 4.5, 17.5)
EUROPE = Area("europe", 35.0, 72.0, -12.0, 35.0)
USA = Area("usa", 24.0, 50.0, -125.0, -66.0)

ICON_D2_HOURS = tuple(range(0, 49))
# The Alps' grid made from ICON-D2's cells: as the regular files DWD gave
# until 2026-12-02.
ICON_D2_STEP_DEG = 0.02
# The wind 10 m above the ground and the strongest gust of the hour before
# (TASK-533 D1b, ADR-0428 precisazione D): files of their own, one an hour.
ICON_D2_SURFACE = ("U_10M", "V_10M", "VMAX_10M")
# ECMWF's 10 m wind and the strongest gust of the 3 hours before: in the
# same file of each step, by byte range like the wind aloft.
ECMWF_SURFACE = ("10u", "10v", "10fg")
# ICON-EU's 10 m wind on Europe (TASK-533 D1c): hourly to 48 h; a grid of
# 0.0625° over cells some 5 km apart, searched in boxes of 0.2° so that the
# north of Europe still finds its nearest cell.
ICON_EU_HOURS = tuple(range(0, 49))
ICON_EU_STEP_DEG = 0.0625
ICON_EU_BOX_DEG = 0.2
ECMWF_HOURS = tuple(range(0, 121, 3))


class Transport(Protocol):
    def get(self, url: str, byte_range: tuple[int, int] | None = None) -> bytes: ...


class Urllib:
    """GET with the server's name, a few tries a little apart."""

    def get(self, url: str, byte_range: tuple[int, int] | None = None) -> bytes:
        headers = {"User-Agent": USER_AGENT}
        if byte_range is not None:
            headers["Range"] = (
                f"bytes={byte_range[0]}-{byte_range[0] + byte_range[1] - 1}"
            )
        for attempt in range(TRIES):
            try:
                request = urllib.request.Request(url, headers=headers)
                with urllib.request.urlopen(request, timeout=TIMEOUT_S) as answer:
                    return answer.read()
            except OSError:
                if attempt == TRIES - 1:
                    raise
                time.sleep(2**attempt)
        raise AssertionError("unreachable")


def fields_of(grib: bytes) -> list[Field]:
    """The fields of GRIB messages, rows south to north, longitudes
    −180…180 west to east, NaN where the model has no value."""
    out: list[Field] = []
    offset = 0
    while offset < len(grib):
        start = grib.find(b"GRIB", offset)
        if start < 0:
            break
        handle = eccodes.codes_new_from_message(grib[start:])
        try:
            length = eccodes.codes_get(handle, "totalLength")
            ni = eccodes.codes_get(handle, "Ni")
            nj = eccodes.codes_get(handle, "Nj")
            lat1 = eccodes.codes_get(handle, "latitudeOfFirstGridPointInDegrees")
            lon1 = eccodes.codes_get(handle, "longitudeOfFirstGridPointInDegrees")
            dlat = eccodes.codes_get(handle, "jDirectionIncrementInDegrees")
            dlon = eccodes.codes_get(handle, "iDirectionIncrementInDegrees")
            north_first = eccodes.codes_get(handle, "jScansPositively") == 0
            missing = eccodes.codes_get(handle, "missingValue")
            var = eccodes.codes_get(handle, "shortName")
            level = int(eccodes.codes_get(handle, "level"))
            values = eccodes.codes_get_values(handle).reshape(nj, ni).astype(np.float32)
        finally:
            eccodes.codes_release(handle)
        values[values == missing] = np.nan
        values[np.abs(values) > 500] = np.nan
        if north_first:
            values = values[::-1]
            lat1 = lat1 - (nj - 1) * dlat
        lon1 = ((lon1 + 180.0) % 360.0) - 180.0
        if lon1 + (ni - 1) * dlon > 180.0 + 1e-6:
            # A grid across the antimeridian or round the earth: turned so
            # that the longitudes rise from −180.
            lons = (lon1 + np.arange(ni) * dlon + 180.0) % 360.0 - 180.0
            order = np.argsort(lons, kind="stable")
            values = values[:, order]
            lon1 = float(lons[order[0]])
        out.append(
            Field(
                var, level, float(lat1), float(lon1), float(dlat), float(dlon), values
            )
        )
        offset = start + length
    return out


def grid_of(
    source: str,
    area: Area,
    run: datetime,
    hours: Sequence[int],
    by_hour: Iterable[list[Field]],
) -> WindGrid:
    """The fields of each hour, cut to `area`, as one grid."""
    u_hours: list[np.ndarray] = []
    v_hours: list[np.ndarray] = []
    first: Field | None = None
    for fields in by_hour:
        found = {(f.var, f.level): crop(f, area) for f in fields}
        u_levels = []
        v_levels = []
        for level in LEVELS:
            u = found.get(("u", level))
            v = found.get(("v", level))
            if u is None or v is None:
                raise ValueError(f"{source}: no wind at {level} hPa")
            first = first or u
            u_levels.append(quantize(u.values))
            v_levels.append(quantize(v.values))
        u_hours.append(np.stack(u_levels))
        v_hours.append(np.stack(v_levels))
    if first is None:
        raise ValueError(f"{source}: no hour")
    return WindGrid(
        source,
        area.name,
        run,
        tuple(hours),
        first.lat0,
        first.lon0,
        first.dlat,
        first.dlon,
        np.stack(u_hours),
        np.stack(v_hours),
    )


def no_gust(like: np.ndarray) -> np.ndarray:
    return np.full(like.shape, MISSING, dtype=np.int8)


def surface_grid_of(
    source: str,
    area: Area,
    run: datetime,
    hours: Sequence[int],
    by_hour: Iterable[tuple[Field, Field, Field | None]],
) -> SurfaceGrid:
    """The 10 m wind and gust of each hour, cut to `area`, as one grid. At
    the run's start the gust is none: the model has had no hour to see."""
    u_hours: list[np.ndarray] = []
    v_hours: list[np.ndarray] = []
    gust_hours: list[np.ndarray] = []
    first: Field | None = None
    for hour, (u, v, gust) in zip(hours, by_hour, strict=True):
        u, v = crop(u, area), crop(v, area)
        first = first or u
        u_hours.append(quantize(u.values))
        v_hours.append(quantize(v.values))
        if gust is None or hour == 0:
            gust_hours.append(no_gust(u.values))
        else:
            gust_hours.append(quantize(crop(gust, area).values))
    if first is None:
        raise ValueError(f"{source}: no hour")
    return SurfaceGrid(
        source,
        area.name,
        run,
        tuple(hours),
        first.lat0,
        first.lon0,
        first.dlat,
        first.dlon,
        np.stack(u_hours),
        np.stack(v_hours),
        np.stack(gust_hours),
    )


def cells_of(grib: bytes) -> tuple[np.ndarray, str]:
    """The values of a GRIB message on ICON's own cells, NaN where the
    model has none, and the id of the cells' grid."""
    handle = eccodes.codes_new_from_message(grib[grib.find(b"GRIB") :])
    try:
        if eccodes.codes_get(handle, "gridType") != "unstructured_grid":
            raise ValueError("not on ICON's cells")
        grid_id = str(eccodes.codes_get(handle, "uuidOfHGrid"))
        missing = eccodes.codes_get(handle, "missingValue")
        values = eccodes.codes_get_values(handle).astype(np.float32)
    finally:
        eccodes.codes_release(handle)
    values[values == missing] = np.nan
    values[np.abs(values) > 500] = np.nan
    return values, grid_id


def icon_d2_run_path(run: datetime) -> str:
    return f"r/{run:%Y-%m-%dT%H:%M}/s"


def icon_d2_url(run: datetime, var: str, level: int, hour: int) -> str:
    """A pressure level's file: the level in Pa, type 100 (isobaric)."""
    return (
        f"{ICON_D2_BASE}/{var.upper()}/lvt1/100/lv1/{level * 100}/"
        f"{icon_d2_run_path(run)}/PT{hour:03d}H00M.grib2"
    )


def dwd_cells_url(base: str, run: datetime, name: str) -> str:
    """CLAT or CLON: where the run's cells lie, in degrees."""
    return f"{base}/{name}/{icon_d2_run_path(run)}/PT000H00M.grib2"


def icon_d2_cells_url(run: datetime, name: str) -> str:
    return dwd_cells_url(ICON_D2_BASE, run, name)


def dwd_nearest(
    base: str,
    run: datetime,
    transport: Transport,
    area: Area,
    step_deg: float,
    box_deg: float = BOX_DEG,
) -> tuple[Nearest, str]:
    """Where each point of `area` takes its value, for the run's cells."""
    lat, lat_grid = cells_of(transport.get(dwd_cells_url(base, run, "CLAT")))
    lon, lon_grid = cells_of(transport.get(dwd_cells_url(base, run, "CLON")))
    if lat_grid != lon_grid:
        raise ValueError("CLAT and CLON of two grids")
    return nearest_cells(lat, lon, area, step_deg, box_deg), lat_grid


def icon_d2_nearest(
    run: datetime, transport: Transport, area: Area, step_deg: float
) -> tuple[Nearest, str]:
    return dwd_nearest(ICON_D2_BASE, run, transport, area, step_deg)


def icon_d2(
    run: datetime,
    transport: Transport,
    hours: Sequence[int] = ICON_D2_HOURS,
    area: Area = ALPS,
    step_deg: float = ICON_D2_STEP_DEG,
) -> WindGrid:
    wanted = [(var, level) for level in LEVELS for var in ("u", "v")]
    nearest, grid_id = icon_d2_nearest(run, transport, area, step_deg)

    def one(hour: int, var: str, level: int) -> Field:
        values, of_grid = cells_of(transport.get(icon_d2_url(run, var, level, hour)))
        if of_grid != grid_id:
            raise ValueError(f"{var} {level} hPa +{hour} h on other cells")
        return Field(
            var,
            level,
            nearest.lat0,
            nearest.lon0,
            nearest.dlat,
            nearest.dlon,
            nearest.values(values),
        )

    def hour_fields(pool: ThreadPoolExecutor, hour: int) -> list[Field]:
        return list(pool.map(lambda wanted_one: one(hour, *wanted_one), wanted))

    with ThreadPoolExecutor(WORKERS) as pool:
        return grid_of(ICON_D2, area, run, hours, (hour_fields(pool, h) for h in hours))


def dwd_single_url(base: str, run: datetime, var: str, hour: int) -> str:
    """A field at one height above the ground, as U_10M."""
    return f"{base}/{var}/{icon_d2_run_path(run)}/PT{hour:03d}H00M.grib2"


def icon_d2_single_url(run: datetime, var: str, hour: int) -> str:
    return dwd_single_url(ICON_D2_BASE, run, var, hour)


def icon_eu_single_url(run: datetime, var: str, hour: int) -> str:
    return dwd_single_url(ICON_EU_BASE, run, var, hour)


def dwd_surface(
    model: str,
    base: str,
    run: datetime,
    transport: Transport,
    hours: Sequence[int],
    area: Area,
    step_deg: float,
    box_deg: float = BOX_DEG,
) -> SurfaceGrid:
    """The 10 m wind and gusts of a DWD model on `area`'s grid, from the
    model's own cells: U_10M, V_10M and VMAX_10M, one file an hour."""
    nearest, grid_id = dwd_nearest(base, run, transport, area, step_deg, box_deg)

    def one(hour: int, var: str) -> Field | None:
        if var == "VMAX_10M" and hour == 0:
            return None
        values, of_grid = cells_of(transport.get(dwd_single_url(base, run, var, hour)))
        if of_grid != grid_id:
            raise ValueError(f"{var} +{hour} h on other cells")
        return Field(
            var,
            10,
            nearest.lat0,
            nearest.lon0,
            nearest.dlat,
            nearest.dlon,
            nearest.values(values),
        )

    def hour_fields(
        pool: ThreadPoolExecutor, hour: int
    ) -> tuple[Field, Field, Field | None]:
        u, v, gust = pool.map(lambda var: one(hour, var), ICON_D2_SURFACE)
        if u is None or v is None:
            raise ValueError(f"{model}: no 10 m wind at +{hour} h")
        return u, v, gust

    with ThreadPoolExecutor(WORKERS) as pool:
        return surface_grid_of(
            model, area, run, hours, (hour_fields(pool, h) for h in hours)
        )


def icon_d2_surface(
    run: datetime,
    transport: Transport,
    hours: Sequence[int] = ICON_D2_HOURS,
    area: Area = ALPS,
    step_deg: float = ICON_D2_STEP_DEG,
) -> SurfaceGrid:
    """The 10 m wind and gusts of ICON-D2 on the Alps' grid: the Garda, the
    upper Adriatic, the Ligurian coast."""
    return dwd_surface(ICON_D2, ICON_D2_BASE, run, transport, hours, area, step_deg)


def icon_eu_surface(
    run: datetime,
    transport: Transport,
    hours: Sequence[int] = ICON_EU_HOURS,
    area: Area = EUROPE,
    step_deg: float = ICON_EU_STEP_DEG,
    box_deg: float = ICON_EU_BOX_DEG,
) -> SurfaceGrid:
    """The 10 m wind and gusts of ICON-EU on Europe (TASK-533 D1c): every
    coast of MuW's European zone at about 5 km."""
    return dwd_surface(
        ICON_EU, ICON_EU_BASE, run, transport, hours, area, step_deg, box_deg
    )


def ecmwf_url(run: datetime, hour: int) -> str:
    return (
        f"{ECMWF_BASE}/{run:%Y%m%d}/{run:%H}z/ifs/0p25/oper/"
        f"{run:%Y%m%d%H}0000-{hour}h-oper-fc.grib2"
    )


def ecmwf_ranges(index: str) -> list[tuple[int, int]]:
    """Where the u and v of LEVELS lie in a step's file, by its .index."""
    wanted = {str(level) for level in LEVELS}
    ranges = []
    for line in index.splitlines():
        if not line.strip():
            continue
        entry = json.loads(line)
        if (
            entry.get("levtype") == "pl"
            and entry.get("param") in ("u", "v")
            and entry.get("levelist") in wanted
        ):
            ranges.append((int(entry["_offset"]), int(entry["_length"])))
    return sorted(ranges)


def ecmwf_surface_ranges(index: str) -> list[tuple[int, int]]:
    """Where the 10 m wind and the gust lie in a step's file."""
    ranges = []
    for line in index.splitlines():
        if not line.strip():
            continue
        entry = json.loads(line)
        if entry.get("levtype") == "sfc" and entry.get("param") in ECMWF_SURFACE:
            ranges.append((int(entry["_offset"]), int(entry["_length"])))
    return sorted(ranges)


def surface_fields(fields: Sequence[Field]) -> tuple[Field, Field, Field | None]:
    found = {f.var: f for f in fields}
    u, v = found.get("10u"), found.get("10v")
    if u is None or v is None:
        raise ValueError(f"{ECMWF}: no 10 m wind")
    return u, v, found.get("10fg")


def ecmwf(
    run: datetime,
    transport: Transport,
    hours: Sequence[int] = ECMWF_HOURS,
    areas: Sequence[Area] = (EUROPE, USA),
    surface: bool = False,
) -> list[WindGrid | SurfaceGrid]:
    """The wind aloft of each area; with `surface`, in the same files, also
    the 10 m wind and gusts (TASK-533 D1b), given after."""
    # Cut as they come: 41 steps of the whole earth would be over a GB.
    by_area: list[list[list[Field]]] = [[] for _ in areas]
    for hour in hours:
        url = ecmwf_url(run, hour)
        index = transport.get(url.removesuffix(".grib2") + ".index").decode()
        ranges = ecmwf_ranges(index)
        if surface:
            ranges = sorted(ranges + ecmwf_surface_ranges(index))
        with ThreadPoolExecutor(WORKERS) as pool:
            parts = pool.map(
                lambda byte_range, url=url: fields_of(transport.get(url, byte_range)),
                ranges,
            )
            fields = [field for part in parts for field in part]
        for kept, area in zip(by_area, areas, strict=True):
            kept.append([crop(field, area) for field in fields])
    grids: list[WindGrid | SurfaceGrid] = [
        grid_of(ECMWF, area, run, hours, kept)
        for kept, area in zip(by_area, areas, strict=True)
    ]
    if surface:
        grids += [
            surface_grid_of(ECMWF, area, run, hours, (surface_fields(f) for f in kept))
            for kept, area in zip(by_area, areas, strict=True)
        ]
    return grids


def latest_run(now: datetime, every_h: int, ready_after_h: float) -> datetime:
    """The newest run of a model that runs every `every_h` hours and is
    whole `ready_after_h` hours after its start."""
    ready = now.astimezone(UTC) - timedelta(hours=ready_after_h)
    hour = ready.hour - ready.hour % every_h
    return ready.replace(hour=hour, minute=0, second=0, microsecond=0)
