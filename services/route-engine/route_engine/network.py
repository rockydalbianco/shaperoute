"""Road network access, snapping and routing (docs/ROUTE_ENGINE.md §4, ADR-0020).

The only module that talks to OSMnx. Graphs follow the OSMnx convention:
nodes carry `y` (lat) and `x` (lon), edges carry `length` in metres and,
when the road is not straight, a `geometry` LineString in (lon, lat).
"""

from __future__ import annotations

import json
import logging
import math
import os
import pickle
import urllib.parse
import urllib.request
import uuid
import weakref
from collections.abc import Callable, Collection, Iterator, Mapping, Sequence
from contextlib import contextmanager
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Protocol, TypeVar

import networkx as nx
import numpy as np
import shapely

from route_engine.activities import ENGINE_ACTIVITIES
from route_engine.errors import CollapsedShapeError, NoRoadsError
from route_engine.geo import (
    EARTH_RADIUS_M,
    LatLon,
    latlon_to_local,
    latlon_to_local_array,
    local_to_latlon,
    path_length_m,
)
from route_engine.networks import NETWORKS_BY_NAME
from route_engine.networks.bike import (  # noqa: F401 - imported from here
    BIKE_ALLOWED,
    BIKE_BANNED,
    BIKE_FILTER,
    BIKE_NETWORK_NAME,
    BIKE_PATHS,
    BIKE_ROADS,
    BIKE_TAGS,
    NO_ENTRY,
    ONE_WAY_BACKWARD,
    ONE_WAY_FORWARD,
    WALK_COST,
    WALK_WAYS,
    bike_direction,
    bike_ways,
    download_bike_graph,
    rideable,
    walkable,
    walkable_beside,
)
from route_engine.networks.foot import FOOT_FILTER, FOOT_NETWORK_NAME
from route_engine.networks.foot import NETWORK as FOOT_NETWORK
from route_engine.overpass_address import reachable
from route_engine.quality import PREFER, factor, tagged
from route_engine.sidewalks import NamedRoad

log = logging.getLogger(__name__)

# Where a route drawn out and back turns (first_leg): a metre from the far
# end of the shape weighs as much as ten from half-way along the route. The
# way back may take other roads than the way out, and be some hundred metres
# longer or shorter; an earlier pass near the far end is kilometres before
# half-way (TASK-041).
HALF_WAY_WEIGHT = 0.1

# Starting values, to be tuned on samples (docs/MAPS.md).
AREA_MARGIN_M = 500.0
EDGE_REUSE_PENALTY = 2.0
SPARSE_THRESHOLD_M = 150.0
# Fractions of the shape perimeter, tuned in TASK-017 (docs/MAPS.md).
ZONE_RADIUS = 0.02
CORRIDOR_BAND = 0.02
CORRIDOR_WEIGHT = 2.0
# A vertex where the outline turns more than this is a corner of the shape,
# like the heart's tip and dip (TASK-015); the circle has none.
CORNER_TURN_DEG = 60.0
# Out-and-back on parallel roads (TASK-016, ADR-0026): a return within
# SPUR_NEAR_M after at least SPUR_MIN_M, over at most SPUR_MAX_SHARE of the
# route, on a stretch that runs beside itself for SPUR_THIN_SHARE of it.
SPUR_NEAR_M = 20.0
SPUR_MIN_M = 60.0
SPUR_MAX_SHARE = 0.15
SPUR_THIN_SHARE = 0.7
# Distances from the outline are exact up to this far beyond its band.
CORRIDOR_EXACT_M = 1000.0
# A side of a shape this close to another side is drawn twice on purpose: a
# stroke, out and back (TASK-037). Other sides are never this close.
TWICE_NEAR_M = 1.0
# A shape with strokes has details about as wide as ZONE_RADIUS and
# CORRIDOR_BAND of its perimeter: for it these fractions, and the tolerance
# of the similarity, shrink by this much, so the search sees the details
# (TASK-037, ADR-0039).
STROKE_DETAIL = 0.5

# The network each activity is drawn on, by its name in the cache, and the
# Overpass filter of each network: from the registers of networks/ and
# activities/ (TASK-376, ADR-0320).
NETWORKS: dict[str, str] = {
    activity.name: activity.network
    for activity in ENGINE_ACTIVITIES
    if activity.network is not None
}
FILTERS: dict[str, str | list[str]] = {
    name: network.overpass_filter for name, network in NETWORKS_BY_NAME.items()
}

# The named roads FOOT_FILTER leaves out because their sidewalks are drawn
# apart: only to name those sidewalks (sidewalks.py, ADR-0054), never walked.
NAMED_ROADS_QUERY = (
    "[out:json][timeout:{timeout}];"
    'way["highway"]["name"][~"^sidewalk(:both|:left|:right)?$"~"separate"]'
    "({south},{west},{north},{east});out tags geom;"
)
NAMED_ROADS_TIMEOUT_S = 180

# What a route downloads when no cached zone covers its area (download_box):
# at least DOWNLOAD_MIN_SIDE_M a side, its edges on the coarsest of
# DOWNLOAD_GRIDS_DEG (about 5.5, 2.2 and 1.1 km of latitude) that keeps each
# side within DOWNLOAD_MAX_SIDE_M. In Bangkok a zone of 15 km a side is
# 77,000 nodes and 31 MB of pickle, about 370 MB in an API worker
# (warm_zones.ZONE_MB_PER_PICKLE_MB); one of 20 km about 1.8 times that,
# as Milan's or Paris's zones already are.
DOWNLOAD_MIN_SIDE_M = 12_000.0
DOWNLOAD_MAX_SIDE_M = 20_000.0
DOWNLOAD_GRIDS_DEG = (0.05, 0.02, 0.01)
# Near the poles a degree of longitude is no shorter than this share of one
# of latitude, for the sides of download_box.
MIN_COS_LAT = 0.01

# (south, west, north, east) in degrees.
BBox = tuple[float, float, float, float]
Graph = nx.MultiDiGraph


class GraphSource(Protocol):
    def load(self, bbox: BBox) -> Graph: ...


class FileSource:
    """A graph saved as GraphML; the requested area is ignored. Used by tests."""

    def __init__(self, path: Path) -> None:
        self.path = path

    def load(self, bbox: BBox) -> Graph:
        import osmnx as ox

        return ox.load_graphml(self.path)


class OsmnxSource:
    """Foot network from OpenStreetMap, cached as GraphML in `cache_dir`;
    another network of networks/ with its `network_name` (`for_activity`).
    Each network has its own files: `<network_name>_<area>.graphml`."""

    def __init__(
        self,
        cache_dir: Path,
        network_name: str = FOOT_NETWORK_NAME,
        custom_filter: str | list[str] = FOOT_FILTER,
    ) -> None:
        self.cache_dir = cache_dir
        self.network_name = network_name
        self.custom_filter = custom_filter

    @classmethod
    def for_activity(cls, cache_dir: Path, activity: str) -> OsmnxSource:
        """The source of the network `activity` is drawn on (NETWORKS)."""
        name = NETWORKS[activity]
        return cls(cache_dir, name, FILTERS[name])

    def cache_path(self, bbox: BBox) -> Path:
        south, west, north, east = bbox
        name = f"{self.network_name}_{south:.5f}_{west:.5f}_{north:.5f}_{east:.5f}"
        return self.cache_dir / f"{name}.graphml"

    def covering_path(self, bbox: BBox) -> Path | None:
        """Smallest cached graph of this network whose area contains `bbox`."""
        exact = self.cache_path(bbox)
        if exact.exists():
            return exact
        south, west, north, east = bbox
        eps = 1e-5  # names are rounded to 5 decimals
        best: tuple[float, Path] | None = None
        for path in self.cache_dir.glob(f"{self.network_name}_*.graphml"):
            parts = path.stem.split("_")[1:]
            try:
                s, w, n, e = (float(p) for p in parts)
            except ValueError:
                continue
            if (
                s <= south + eps
                and w <= west + eps
                and n >= north - eps
                and e >= east - eps
            ):
                size = (n - s) * (e - w)
                if best is None or size < best[0]:
                    best = (size, path)
        return None if best is None else best[1]

    def is_cached(self, bbox: BBox) -> bool:
        return self.covering_path(bbox) is not None

    def names_path(self, bbox: BBox) -> Path:
        south, west, north, east = bbox
        return (
            self.cache_dir / f"names_{south:.5f}_{west:.5f}_{north:.5f}_{east:.5f}.json"
        )

    def named_roads(self, bbox: BBox, download: bool = True) -> list[NamedRoad]:
        """The named roads of `bbox` that the foot graph leaves out
        (NAMED_ROADS_QUERY): from a cached file whose area contains `bbox`,
        else one Overpass request, saved beside the graphs. A few MB where a
        graph takes a hundred (ADR-0054). With `download` False, none when
        no file covers `bbox` (the API, ADR-0057)."""
        covering = _covering_file(self.cache_dir, "names", ".json", bbox)
        if covering is not None:
            return [r for r in read_named_roads(covering) if _touches(r, bbox)]
        if not download:
            return []
        roads = parse_named_roads(_overpass(named_roads_query(bbox)))
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        write_named_roads(roads, self.names_path(bbox))
        return roads

    def load(self, bbox: BBox) -> Graph:
        """Graph of `bbox`: from its cache file, cropped from a larger cached
        graph, or downloaded and saved.

        A crop is never saved (TASK-136, ADR-0108): it is 3 to 170 MB for
        each new start, and it is made again from its zone without the
        network. The API does the same (ADR-0030).

        The file of a zone holds every connected piece of its roads
        (TASK-180, ADR-0148); what is returned is one piece, the largest of
        the area asked, as before."""
        path = self.cache_path(bbox)
        if path.exists():
            return largest_piece(read_graph(path))
        covering = self.covering_path(bbox)
        if covering is not None:
            return crop(read_graph(covering), bbox)
        # OSMnx only for a download: importing it takes a second or more
        # (pandas, geopandas), and a cached zone does not need it (TASK-553).
        import osmnx as ox

        ox.settings.cache_folder = str(self.cache_dir / "http")
        south, west, north, east = bbox
        # Through an address of Overpass that answers (TASK-127, ADR-0100).
        with reachable(ox.settings.overpass_url):
            # Each network downloads its own way (networks/); a name of
            # none of them, the foot network's.
            network = NETWORKS_BY_NAME.get(self.network_name, FOOT_NETWORK)
            graph = network.download(bbox, self.custom_filter)
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        _write_graph(graph, path)
        return largest_piece(graph)


def read_graph(path: Path) -> Graph:
    """A cached graph: from its pickle when there is one, else from GraphML.

    GraphML is the cache of record (readable, what OSMnx writes); the pickle
    beside it only saves time, since parsing a zone's GraphML takes up to a
    minute. Both are written by this module into the ignored cache folder.

    A pickle that cannot be read, half written by a process stopped before
    TASK-133 or from another version of networkx, gives way to the GraphML
    and is written again (ADR-0104).

    OSMnx is imported only to read the GraphML: a pickle does not need it
    (TASK-553).
    """
    fast = path.with_suffix(".pickle")
    if fast.exists() and fast.stat().st_mtime >= path.stat().st_mtime:
        try:
            with fast.open("rb") as file:
                graph: Graph = pickle.load(file)
            return graph
        except Exception as exc:
            log.warning("%s cannot be read (%r): reading the GraphML", fast.name, exc)
    import osmnx as ox

    graph = ox.load_graphml(path)
    _write_pickle(graph, fast)
    return graph


def _write_graph(graph: Graph, path: Path) -> None:
    import osmnx as ox

    with _whole(path) as temporary:
        ox.save_graphml(graph, temporary)
    _write_pickle(graph, path.with_suffix(".pickle"))


def _write_pickle(graph: Graph, path: Path) -> None:
    """The pickle only saves time: one that cannot be written (disk full,
    a folder that is read-only) is left out, and the GraphML is read."""
    try:
        with _whole(path) as temporary, temporary.open("wb") as file:
            pickle.dump(graph, file, protocol=pickle.HIGHEST_PROTOCOL)
    except OSError as exc:
        log.warning("%s not written (%s): the GraphML stays", path.name, exc)


@contextmanager
def _whole(path: Path) -> Iterator[Path]:
    """A temporary file beside `path`, which takes the name `path` only once
    written to the end (TASK-133, ADR-0104): a write stopped half-way never
    leaves half a file under a name the cache looks for. An error removes
    it; a process killed outright leaves it, and its name, starting with a
    dot, matches none of the cache's names."""
    temporary = path.with_name(f".{path.name}.{uuid.uuid4().hex[:8]}.part")
    try:
        yield temporary
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


class WrongNetworkError(ValueError):
    """A route asked for one activity on the graph of another network: a
    bug of the caller, which handed the wrong source (ADR-0153)."""


def network_of(graph: Graph) -> str:
    """The network a graph was built for: what its `network` attribute says,
    set on bike graphs; foot graphs, also those cached before, have none."""
    return str(graph.graph.get("network", FOOT_NETWORK_NAME))


def one_way_streets(graph: Graph) -> bool:
    """Whether `graph` keeps one-way streets one way, as the networks ridden
    by bike do (`Network.by_bike`: the bike one, the MTB one, TASK-378); on
    foot every road goes both ways."""
    network = NETWORKS_BY_NAME.get(network_of(graph))
    return network is not None and network.by_bike


def check_network(graph: Graph, activity: str) -> None:
    """Raise unless `graph` is of the network `activity` is drawn on: a
    cycling route on the foot network would take steps and go against
    one-way streets."""
    wanted, found = NETWORKS[activity], network_of(graph)
    if found != wanted:
        raise WrongNetworkError(
            f"a {activity} route is drawn on the {wanted} network, "
            f"not on the {found} one"
        )


def on_foot_edge(data: Mapping[str, Any]) -> bool:
    """Whether an edge of the bike network is walked with the bike on foot:
    `walk` is True in a graph made here, "True" in one read from GraphML."""
    return str(data.get("walk")) == "True"


def step_cost(u: Any, v: Any, edges: Mapping[Any, Mapping[str, Any]]) -> float:
    """A networkx weight: the cheapest u→v edge, an edge walked with the
    bike on foot costing WALK_COST times its length. On foot, and on a bike
    graph cached before TASK-206, the length."""
    return min(
        float(d["length"]) * (WALK_COST if on_foot_edge(d) else 1.0)
        for d in edges.values()
    )


def area_around(points: Sequence[LatLon], margin_m: float = AREA_MARGIN_M) -> BBox:
    """Bounding box of `points` grown by `margin_m` on every side, rounded outward.

    Rounding to 1e-4° (≈ 10 m) keeps cache names stable across float noise.
    """
    origin = points[0]
    local = [latlon_to_local(origin, p) for p in points]
    xs = [x for x, _ in local]
    ys = [y for _, y in local]
    south, west = local_to_latlon(origin, min(xs) - margin_m, min(ys) - margin_m)
    north, east = local_to_latlon(origin, max(xs) + margin_m, max(ys) + margin_m)
    step = 1e-4
    return (
        math.floor(south / step) * step,
        math.floor(west / step) * step,
        math.ceil(north / step) * step,
        math.ceil(east / step) * step,
    )


def download_box(bbox: BBox) -> BBox:
    """The box to download when no cached zone covers `bbox`: `bbox` grown
    about its centre to DOWNLOAD_MIN_SIDE_M a side, its edges moved outward
    onto the coarsest of DOWNLOAD_GRIDS_DEG that keeps each side within
    DOWNLOAD_MAX_SIDE_M (or within the side of `bbox`, when that is wider).
    When no grid keeps it so, `bbox` itself onto a grid; else `bbox` as it
    is. It always contains `bbox`.

    A zone downloaded for exactly the area of one request served only the
    requests inside it: a start moved a hundred metres, or another distance,
    downloaded a new zone of its own, 100-150 s each from Overpass (Bangkok,
    2026-11-21/22: 13 zones in two days, two of them 0.0003 deg apart). On a
    fixed grid, and wider than one request, the next tries nearby find the
    zone in the cache."""
    south, west, north, east = bbox
    m_per_deg_lat = math.radians(1.0) * EARTH_RADIUS_M
    cos_lat = max(math.cos(math.radians((south + north) / 2)), MIN_COS_LAT)
    m_per_deg_lon = m_per_deg_lat * cos_lat
    max_lat = max(DOWNLOAD_MAX_SIDE_M / m_per_deg_lat, north - south)
    max_lon = max(DOWNLOAD_MAX_SIDE_M / m_per_deg_lon, east - west)
    wide = _widened(
        bbox, DOWNLOAD_MIN_SIDE_M / m_per_deg_lat, DOWNLOAD_MIN_SIDE_M / m_per_deg_lon
    )
    eps = 1e-9
    for base in (wide, bbox):
        for grid in DOWNLOAD_GRIDS_DEG:
            s, w, n, e = _on_grid(base, grid)
            if n - s <= max_lat + eps and e - w <= max_lon + eps:
                return s, w, n, e
    return bbox


def _widened(bbox: BBox, min_lat: float, min_lon: float) -> BBox:
    """`bbox` grown about its centre to at least `min_lat` x `min_lon` deg."""
    south, west, north, east = bbox
    grow_lat = max(min_lat - (north - south), 0.0) / 2
    grow_lon = max(min_lon - (east - west), 0.0) / 2
    return (
        max(south - grow_lat, -90.0),
        max(west - grow_lon, -180.0),
        min(north + grow_lat, 90.0),
        min(east + grow_lon, 180.0),
    )


def _on_grid(bbox: BBox, grid: float) -> BBox:
    """`bbox` with its edges moved outward onto multiples of `grid` deg,
    rounded to the 5 decimals of the cache's names. A value a hair off a
    grid line (float noise) counts as on it."""

    def down(value: float) -> float:
        return round(math.floor(round(value / grid, 6)) * grid, 5)

    def up(value: float) -> float:
        return round(math.ceil(round(value / grid, 6)) * grid, 5)

    south, west, north, east = bbox
    return (
        max(down(south), -90.0),
        max(down(west), -180.0),
        min(up(north), 90.0),
        min(up(east), 180.0),
    )


def named_roads_query(bbox: BBox, timeout_s: int = NAMED_ROADS_TIMEOUT_S) -> str:
    south, west, north, east = bbox
    return NAMED_ROADS_QUERY.format(
        timeout=timeout_s, south=south, west=west, north=north, east=east
    )


def parse_named_roads(answer: dict[str, Any]) -> list[NamedRoad]:
    """Roads from an Overpass JSON answer with `out tags geom`."""
    roads: list[NamedRoad] = []
    for element in answer.get("elements", []):
        name = element.get("tags", {}).get("name", "").strip()
        points = tuple(
            (float(p["lat"]), float(p["lon"])) for p in element.get("geometry", [])
        )
        if element.get("type") == "way" and name and len(points) >= 2:
            roads.append(NamedRoad(name, points))
    return roads


def write_named_roads(roads: Sequence[NamedRoad], path: Path) -> None:
    rows = [
        {"name": r.name, "points": [[round(a, 7), round(b, 7)] for a, b in r.points]}
        for r in roads
    ]
    text = json.dumps({"roads": rows}, ensure_ascii=False)
    with _whole(path) as temporary:
        temporary.write_text(text, encoding="utf-8")


def read_named_roads(path: Path) -> list[NamedRoad]:
    rows = json.loads(path.read_text(encoding="utf-8"))["roads"]
    return [
        NamedRoad(row["name"], tuple((float(a), float(b)) for a, b in row["points"]))
        for row in rows
    ]


def _touches(road: NamedRoad, bbox: BBox) -> bool:
    south, west, north, east = bbox
    return any(
        south <= lat <= north and west <= lon <= east for lat, lon in road.points
    )


def _covering_file(
    directory: Path, prefix: str, suffix: str, bbox: BBox
) -> Path | None:
    """Smallest `<prefix>_<s>_<w>_<n>_<e><suffix>` in `directory` whose area
    contains `bbox`."""
    south, west, north, east = bbox
    eps = 1e-5  # names are rounded to 5 decimals
    best: tuple[float, Path] | None = None
    for path in directory.glob(f"{prefix}_*{suffix}"):
        try:
            s, w, n, e = (float(p) for p in path.stem.split("_")[1:])
        except ValueError:
            continue
        if (
            s <= south + eps
            and w <= west + eps
            and n >= north - eps
            and e >= east - eps
        ):
            size = (n - s) * (e - w)
            if best is None or size < best[0]:
                best = (size, path)
    return None if best is None else best[1]


def _overpass(query: str) -> dict[str, Any]:
    """One request to the Overpass server OSMnx uses, with its User-Agent.
    One attempt: MAPS.md, «Overpass: come si scarica»."""
    import osmnx as ox

    request = urllib.request.Request(
        f"{ox.settings.overpass_url.rstrip('/')}/interpreter",
        data=urllib.parse.urlencode({"data": query}).encode(),
        headers={"User-Agent": ox.settings.http_user_agent},
    )
    with (
        reachable(ox.settings.overpass_url),
        urllib.request.urlopen(request, timeout=NAMED_ROADS_TIMEOUT_S + 10) as answer,
    ):
        result: dict[str, Any] = json.load(answer)
    return result


def crop(graph: Graph, bbox: BBox) -> Graph:
    """Nodes inside `bbox`, the edges between them, largest connected piece.

    Close to what downloading `bbox` alone gives: there too only the largest
    piece is kept (`largest_piece`), but OSMnx simplifies the ways before
    cutting them at the border. With no node inside there is no piece to
    keep: NoRoadsError (TASK-180).
    """
    south, west, north, east = bbox
    inside = [
        n
        for n, d in graph.nodes(data=True)
        if south <= d["y"] <= north and west <= d["x"] <= east
    ]
    if not inside:
        raise NoRoadsError()
    pieces = _pieces(graph.subgraph(inside))
    return graph.subgraph(max(pieces, key=len)).copy()


def largest_piece(graph: Graph) -> Graph:
    """`graph` itself when its roads are all joined, as in every zone saved
    before TASK-180; else a copy of its largest connected piece, which is
    what OSMnx kept of a download until then (ADR-0148)."""
    pieces = _pieces(graph)
    largest = max(pieces, key=len, default=set())
    if len(largest) == len(graph):
        return graph
    return graph.subgraph(largest).copy()


def _pieces(graph: Graph) -> Iterator[set[Any]]:
    """The connected pieces of `graph`. With one-way streets (the bike
    network) a piece is one where every node is reached from every other:
    a route that rides into a one-way dead end never comes back
    (ADR-0153). On foot every road goes both ways, and that is any piece
    whose roads are joined."""
    if one_way_streets(graph):
        return iter(nx.strongly_connected_components(graph))
    return iter(nx.weakly_connected_components(graph))


@dataclass
class NetworkRoute:
    points: list[LatLon]
    distance_m: float
    warnings: list[str] = field(default_factory=list)
    waypoints: list[Any] = field(default_factory=list)  # node reached per zone
    nodes: list[Any] = field(default_factory=list)  # graph nodes, in order
    # A word with the pen up (TASK-197): [from, to] indices into `points`,
    # each the stretch walked from one letter to the next, not drawn.
    walks: list[tuple[int, int]] = field(default_factory=list)


# The first half-width of the window `_NodeFinder.nearest` looks in, in
# metres, and the margin added to every window: a node outside is farther
# than the window's radius by more than any rounding (TASK-553).
NEAREST_WINDOW_M = 64.0
WINDOW_MARGIN_M = 1.0


class _NodeFinder:
    """The nodes of a graph in metres around `origin`, found by distance
    from a point without measuring every node of a zone each time
    (TASK-553): the nodes ordered by x, and a window of x around the point.

    Same answers, bit for bit, as measuring all of them: the distance of
    each node is the same formula on the same numbers, the nodes are
    measured in their order in the graph, and a node outside the window is
    farther than any answer taken from inside it, ties included."""

    def __init__(self, graph: Graph, origin: LatLon) -> None:
        self.origin = origin
        self.node_ids, latlon = _node_table(graph)
        self.xy = latlon_to_local_array(origin, latlon)
        # x grows with the longitude (radians and products by a positive
        # number keep the order, rounding included): one sort per graph.
        self._order = _x_order(graph)
        self._xs = self.xy[self._order, 0]
        # Wider than this, a window is every node: measure them all.
        self._span = float(self._xs[-1] - self._xs[0]) if len(self._xs) else -1.0

    def _window(self, x: float, half_m: float) -> np.ndarray | None:
        """Indices, in graph order, of the nodes within `half_m` (plus the
        margin) of `x`; None when that is every node."""
        lo, hi = np.searchsorted(
            self._xs, [x - half_m - WINDOW_MARGIN_M, x + half_m + WINDOW_MARGIN_M]
        )
        lo, hi = int(lo), int(hi)
        if lo == 0 and hi == len(self._xs):
            return None
        return np.sort(self._order[lo:hi])

    def _distances(
        self, x: float, y: float, rows: np.ndarray | None
    ) -> tuple[np.ndarray, np.ndarray]:
        if rows is None:
            return np.hypot(self.xy[:, 0] - x, self.xy[:, 1] - y), np.arange(
                len(self.xy)
            )
        part = self.xy[rows]
        return np.hypot(part[:, 0] - x, part[:, 1] - y), rows

    def nearest(self, x: float, y: float) -> tuple[int, float]:
        """Row of the node nearest to (x, y), the first one on a tie, and
        its distance."""
        half = NEAREST_WINDOW_M
        while half <= self._span:
            rows = self._window(x, half)
            if rows is None:
                break
            if len(rows):
                d, where = self._distances(x, y, rows)
                j = int(np.argmin(d))
                if d[j] <= half:
                    return int(where[j]), float(d[j])
            half *= 2
        # Every node, as before the window: also for a point with no number
        # for a coordinate, and the error of an empty graph.
        d, where = self._distances(x, y, None)
        j = int(np.argmin(d))
        return int(where[j]), float(d[j])

    def within(
        self, x: float, y: float, radius_m: float
    ) -> tuple[np.ndarray, np.ndarray]:
        """Rows, in graph order, of the nodes within `radius_m` of (x, y),
        and their distances."""
        d, where = self._distances(x, y, self._window(x, radius_m))
        near = d <= radius_m
        return where[near], d[near]


_order_kept: weakref.WeakKeyDictionary[Graph, tuple[object, np.ndarray]] = (
    weakref.WeakKeyDictionary()
)


def _x_order(graph: Graph) -> np.ndarray:
    """Rows of `_node_table` ordered by longitude, ties in graph order."""
    return _kept(_order_kept, graph, _work_out_x_order)


def _work_out_x_order(graph: Graph) -> np.ndarray:
    _, latlon = _node_table(graph)
    return np.argsort(latlon[:, 1], kind="stable")


def nearest_nodes(
    graph: Graph, points: Sequence[LatLon]
) -> tuple[list[Any], list[float]]:
    """Nearest graph node for each point, and its distance in metres."""
    return _nearest_nodes(_NodeFinder(graph, points[0]), points)


def _nearest_nodes(
    finder: _NodeFinder, points: Sequence[LatLon]
) -> tuple[list[Any], list[float]]:
    nearest: list[Any] = []
    distances: list[float] = []
    for point in points:
        i, d = finder.nearest(*latlon_to_local(finder.origin, point))
        nearest.append(finder.node_ids[i])
        distances.append(d)
    return nearest, distances


def prune_spurs(
    route_nodes: Sequence[Any], keep: Collection[Any] = frozenset()
) -> list[Any]:
    """Remove out-and-back detours: every A → B → A becomes A, repeatedly,
    unless B is in `keep`.

    Reaching a waypoint down a side street and coming back draws a spike
    that is not part of the shape; dropping it keeps the outer contour. A
    spike out to a corner of the shape, such as the heart's tip, is what
    draws the corner: those nodes go in `keep`.
    """
    result: list[Any] = []
    for node in route_nodes:
        if len(result) >= 2 and result[-2] == node and result[-1] not in keep:
            result.pop()
        else:
            result.append(node)
    return result


def prune_parallel_spurs(
    graph: Graph,
    route_nodes: Sequence[Any],
    keep: Collection[Any] = frozenset(),
    near_m: float = SPUR_NEAR_M,
    min_m: float = SPUR_MIN_M,
    max_share: float = SPUR_MAX_SHARE,
) -> list[Any]:
    """Remove out-and-back detours that return on a parallel road.

    `prune_spurs` catches A → B → A; going out on one side of a street and
    back on the other (or on a footway beside it) uses different nodes and
    still draws a spike. A stretch from node i to a later node j is such a
    spike when j is within `near_m` of i after at least `min_m` along the
    route (at most `max_share` of it), most of the stretch runs within
    `near_m` of itself, no node of it is in `keep` (corners of the shape),
    and a road joins i and j in at most 3 × `near_m`: then that road
    replaces the stretch.
    """
    nodes = list(route_nodes)
    if len(nodes) < 4:
        return nodes
    origin = _node_latlon(graph, nodes[0])
    xy = latlon_to_local_array(
        origin, np.array([_node_latlon(graph, n) for n in nodes])
    )
    steps = [0.0] + [
        min(float(d["length"]) for d in graph[u][v].values())
        for u, v in zip(nodes, nodes[1:], strict=False)
    ]
    along = np.cumsum(steps)
    total = float(along[-1])
    result: list[Any] = []
    i = 0
    while i < len(nodes):
        result.append(nodes[i])
        gap = np.hypot(xy[:, 0] - xy[i, 0], xy[:, 1] - xy[i, 1])
        spans = along - along[i]
        candidates = np.flatnonzero(
            (np.arange(len(nodes)) > i)
            & (gap <= near_m)
            & (spans >= min_m)
            & (spans <= max_share * total)
        )
        for j in candidates[::-1]:
            inner = nodes[i + 1 : j]
            if any(n in keep for n in inner):
                continue
            if not _thin(xy[i : j + 1], along[i : j + 1], near_m):
                continue
            if nodes[j] == nodes[i]:  # a thin loop back to the same node
                i = int(j) + 1
                break
            try:
                link = nx.shortest_path(graph, nodes[i], nodes[j], weight="length")
            except nx.NetworkXNoPath:
                continue
            link_m = sum(
                min(float(d["length"]) for d in graph[u][v].values())
                for u, v in zip(link, link[1:], strict=False)
            )
            if link_m > 3 * near_m:
                continue
            result.extend(link[1:-1])
            i = int(j)
            break
        else:
            i += 1
    return result


def _thin(xy: np.ndarray, along: np.ndarray, near_m: float) -> bool:
    """Whether most of a stretch (by length) runs within `near_m` of another
    part of itself at least 2 × `near_m` away along it: a spike."""
    if len(xy) < 3:
        return False
    d = np.hypot(xy[:, None, 0] - xy[None, :, 0], xy[:, None, 1] - xy[None, :, 1])
    apart = np.abs(along[:, None] - along[None, :]) >= 2 * near_m
    d[~apart] = np.inf
    close = d.min(axis=1) <= 1.5 * near_m
    weights = np.diff(along, prepend=along[0]) + np.diff(along, append=along[-1])
    return bool(weights[close].sum() >= SPUR_THIN_SHARE * weights.sum())


def corner_indices(xy: np.ndarray) -> list[int]:
    """Indices of the vertices of a closed polyline (no repeated closing
    point) where the outline turns by more than CORNER_TURN_DEG."""
    before = xy - np.roll(xy, 1, axis=0)
    after = np.roll(xy, -1, axis=0) - xy
    cross = before[:, 0] * after[:, 1] - before[:, 1] * after[:, 0]
    dot = (before * after).sum(axis=1)
    turn = np.degrees(np.abs(np.arctan2(cross, dot)))
    return [int(i) for i in np.flatnonzero(turn > CORNER_TURN_DEG)]


def distance_to_polyline(polyline: np.ndarray, points: np.ndarray) -> np.ndarray:
    """Distance in metres from each (x, y) point to the nearest polyline segment."""
    return distance_to_segments(polyline[:-1], polyline[1:], points)


def distance_to_segments(
    a: np.ndarray, b: np.ndarray, points: np.ndarray
) -> np.ndarray:
    """Distance in metres from each (x, y) point to the nearest segment a-b."""
    ab = b - a
    ab2 = np.maximum((ab**2).sum(axis=1), 1e-12)
    ax, ay, abx, aby = a[:, 0], a[:, 1], ab[:, 0], ab[:, 1]
    result = np.empty(len(points))
    # x and y apart, in chunks of about a million pairs: the same arithmetic
    # as on (x, y) pairs, about twice as fast (TASK-063).
    chunk = max(1, 2**20 // max(1, len(a)))
    for s in range(0, len(points), chunk):
        px = points[s : s + chunk, 0][:, None]
        py = points[s : s + chunk, 1][:, None]
        t = np.clip(((px - ax) * abx + (py - ay) * aby) / ab2, 0.0, 1.0)
        d = np.hypot(px - (ax + t * abx), py - (ay + t * aby))
        result[s : s + chunk] = d.min(axis=1)
    return result


def twice_drawn(xy: np.ndarray, near_m: float = TWICE_NEAR_M) -> np.ndarray:
    """For each side of a closed polyline (last point repeating the first),
    whether its middle lies on a side going the other way: the shape draws
    it twice, like a stroke out and back (TASK-037). A side cut in two where
    the route starts goes on the same way, and does not count.

    Every middle against every side at once, in blocks of about a million
    pairs (TASK-553): the arithmetic of `distance_to_segments` pair by pair,
    and the minimum over the sides going the other way, so the same answer
    bit for bit as one call for each side, ten times faster. Which sides go
    the other way is still `ab @ ab[i]`, side by side: a product of the
    whole matrix may round a right angle the other way."""
    a, b = xy[:-1], xy[1:]
    ab = b - a
    middles = (a + b) / 2
    n = len(a)
    twice = np.zeros(n, bool)
    if n == 0:
        return twice
    ab2 = np.maximum((ab**2).sum(axis=1), 1e-12)
    ax, ay, abx, aby = a[:, 0], a[:, 1], ab[:, 0], ab[:, 1]
    rows = max(1, 2**20 // n)
    for s in range(0, n, rows):
        e = min(n, s + rows)
        back = np.array([ab @ ab[i] for i in range(s, e)]) < 0
        px = middles[s:e, 0][:, None]
        py = middles[s:e, 1][:, None]
        t = np.clip(((px - ax) * abx + (py - ay) * aby) / ab2, 0.0, 1.0)
        d = np.hypot(px - (ax + t * abx), py - (ay + t * aby))
        twice[s:e] = np.where(back, d, np.inf).min(axis=1) <= near_m
    return twice


def detail_scale(xy: np.ndarray, near_m: float = TWICE_NEAR_M) -> float:
    """STROKE_DETAIL for a shape with strokes (a side drawn twice), 1 for a
    plain outline: what the tolerances of a shape are multiplied by."""
    return STROKE_DETAIL if twice_drawn(xy, near_m).any() else 1.0


def _node_latlon(graph: Graph, node: Any) -> LatLon:
    return graph.nodes[node]["y"], graph.nodes[node]["x"]


def _edge_coords(graph: Graph, u: Any, v: Any, data: dict[str, Any]) -> list[LatLon]:
    """All points of one u→v edge, from u to v, both ends included."""
    start, end = _node_latlon(graph, u), _node_latlon(graph, v)
    geometry = data.get("geometry")
    if geometry is None:
        return [start, end]
    coords = [(lat, lon) for lon, lat in geometry.coords]
    if math.dist(coords[-1], start) < math.dist(coords[0], start):
        coords.reverse()
    return coords


def _shortest_edge(graph: Graph, u: Any, v: Any) -> dict[str, Any]:
    """The data of the shortest u→v edge: the one a route's points follow."""
    data: dict[str, Any] = min(graph[u][v].values(), key=lambda d: float(d["length"]))
    return data


def _edge_points(graph: Graph, u: Any, v: Any) -> list[LatLon]:
    """Points of the shortest u→v edge, from u to v, excluding u itself."""
    return _edge_coords(graph, u, v, _shortest_edge(graph, u, v))[1:]


def on_foot_stretches(graph: Graph, nodes: Sequence[Any]) -> list[tuple[int, int]]:
    """Where a route walks with the bike on foot (TASK-206, ADR-0167):
    [from, to] indices into its points, both included, one for each run of
    edges in a row that `on_foot_edge`, in order. The points are those of
    `nodes` as every route makes them: the first node, then `_edge_points`
    of each edge. Empty on foot, and on a bike graph made before TASK-206."""
    stretches: list[tuple[int, int]] = []
    index = 0
    for u, v in zip(nodes, nodes[1:], strict=False):
        data = _shortest_edge(graph, u, v)
        end = index + len(_edge_coords(graph, u, v, data)) - 1
        if on_foot_edge(data):
            if stretches and stretches[-1][1] == index:
                stretches[-1] = (stretches[-1][0], end)
            else:
                stretches.append((index, end))
        index = end
    return stretches


def _corridor_costs(
    graph: Graph, origin: LatLon, outline: np.ndarray, weight: float, band_m: float
) -> dict[tuple[Any, Any], float]:
    """Cost of each u→v step: its length × (1 + weight · excess / band).

    `excess` is how far the road runs from the shape outline beyond
    `band_m`, measured at its two ends and its middle point. Roads inside
    the band cost their length, so zig-zagging to stay closer gains nothing;
    roads outside cost more the farther they are, so the route follows the
    contour instead of cutting through the shape.
    """
    steps, which, lengths = _edge_steps(graph)
    prefer = PREFER.get()
    if prefer and tagged(graph.graph):
        # What the request prefers (TASK-601): a metre of a busy road
        # without a sidewalk costs more, one free of cars less. Nothing
        # preferred, or a graph built before its edges kept the tags: the
        # lengths as they are, the same floats as before.
        lengths = lengths * _edge_factors(graph, prefer)
    if weight > 0:
        # Edges share their ends, and each road runs both ways: every
        # distinct point once (TASK-063).
        points, rows = _distinct_samples(graph)
        xy = latlon_to_local_array(origin, points)
        distance = _distance_to_outline(outline, xy, CORRIDOR_EXACT_M + band_m)
        distance = distance[rows].reshape(-1, 3).mean(axis=1)
        excess = np.maximum(0.0, distance - band_m) / max(band_m, 1.0)
        factors = 1.0 + weight * excess
    else:
        factors = np.ones(len(lengths))
    # Parallel edges share a step, which costs the cheapest of them.
    cheapest = np.full(len(steps), math.inf)
    np.minimum.at(cheapest, which, lengths * factors)
    return dict(zip(steps, cheapest.tolist(), strict=True))


# What the engine works out once per graph and keeps while the graph stays
# as it is (TASK-203, ADR-0162): a graph is traced up to 20 times a
# search, and its edge samples, its u→v steps (TASK-063), its node ids and
# their coordinates are the same every time. NetworkX empties a graph's
# `__networkx_cache__` whenever it adds or removes a node or an edge, so a
# mark kept there says the graph is still the one the data was worked out
# for. Counting its edges to know it, as before, walked every node: 7-12 ms
# on a zone, twice a trace. Weak mappings, so nothing outlives the graph or
# ends up in a GraphML file. A change made to the attributes of an edge in
# place is not seen, as it was not before.
_MARK = "route_engine"

_T = TypeVar("_T")


def _mark(graph: Graph) -> object | None:
    """The mark of `graph` as it is now: a new one after every change
    NetworkX makes to it. None for a view of another graph, which changes
    with it unseen: nothing is kept for a view."""
    if hasattr(graph, "_graph"):  # a subgraph or reverse view
        return None
    cache: dict[str, Any] | None = getattr(graph, "__networkx_cache__", None)
    if cache is None:  # a graph pickled by a NetworkX before 3.3
        cache = {}
        graph.__networkx_cache__ = cache
    mark = cache.get(_MARK)
    if mark is None:
        mark = cache[_MARK] = object()
    return mark


def _kept(
    store: weakref.WeakKeyDictionary[Graph, tuple[object, _T]],
    graph: Graph,
    work_out: Callable[[Graph], _T],
) -> _T:
    """`work_out(graph)`, kept in `store` while `graph` keeps its mark."""
    mark = _mark(graph)
    if mark is not None:
        cached = store.get(graph)
        if cached is not None and cached[0] is mark:
            return cached[1]
    value = work_out(graph)
    if mark is not None:
        store[graph] = (mark, value)
    return value


def _same_graph(graph: Graph, mark: object | None) -> None:
    """Gives `graph` its `mark` back after a change undone, like the sink of
    `_route_through_zones`: the graph is the one the kept data was worked
    out for, node for node and edge for edge, in the same order."""
    if mark is not None:
        graph.__networkx_cache__[_MARK] = mark


_nodes_kept: weakref.WeakKeyDictionary[
    Graph, tuple[object, tuple[list[Any], np.ndarray]]
] = weakref.WeakKeyDictionary()


def _node_table(graph: Graph) -> tuple[list[Any], np.ndarray]:
    """The node ids of `graph` in its order, and their (lat, lon) rows; not
    to be changed by the caller."""
    return _kept(_nodes_kept, graph, _work_out_nodes)


def _work_out_nodes(graph: Graph) -> tuple[list[Any], np.ndarray]:
    ids = list(graph.nodes)
    return ids, np.array([_node_latlon(graph, n) for n in ids])


_samples_kept: weakref.WeakKeyDictionary[Graph, tuple[object, np.ndarray]] = (
    weakref.WeakKeyDictionary()
)


def _edge_samples(graph: Graph) -> np.ndarray:
    """(lat, lon) of both ends and the middle point of every edge, three rows
    per edge in `graph.edges()` order."""
    return _kept(_samples_kept, graph, _work_out_samples)


def _work_out_samples(graph: Graph) -> np.ndarray:
    # The points `_edge_coords` gives edge by edge (its first, the one at
    # half its count, its last), bit for bit, with every geometry read in
    # one call to shapely: a call an edge was 0.1 s of each search on the
    # graph of a 5 km route (TASK-436, ADR-0362).
    ids, latlon = _node_table(graph)
    row = {node: i for i, node in enumerate(ids)}
    first_node: list[int] = []
    last_node: list[int] = []
    drawn: list[int] = []
    geometries: list[Any] = []
    for edge, (u, v, data) in enumerate(graph.edges(data=True)):
        first_node.append(row[u])
        last_node.append(row[v])
        geometry = data.get("geometry")
        if geometry is not None:
            drawn.append(edge)
            geometries.append(geometry)
    if not first_node:
        return np.empty((0, 2))
    start, end = latlon[first_node], latlon[last_node]
    samples = np.empty((len(first_node), 3, 2))
    # Without a geometry the points are the two nodes: the one at half the
    # count is the second.
    samples[:, 0], samples[:, 1], samples[:, 2] = start, end, end
    if drawn:
        lonlat, which = shapely.get_coordinates(
            np.array(geometries, dtype=object), return_index=True
        )
        coords = lonlat[:, ::-1]
        counts = np.bincount(which, minlength=len(geometries))
        if not counts.all():
            raise IndexError("an edge with an empty geometry")
        first = np.cumsum(counts) - counts
        last = first + counts - 1
        # A geometry written from v to u is read from its last point.
        node = start[drawn]
        to_first = np.sqrt(((coords[first] - node) ** 2).sum(axis=1))
        to_last = np.sqrt(((coords[last] - node) ** 2).sum(axis=1))
        turned = to_last < to_first
        # `math.dist` rounds its own way: where the two ends are as far to
        # within the last digits (a loop, mostly) it has the last word, as
        # in `_edge_coords`.
        near = np.abs(to_last - to_first) <= 1e-9 * np.maximum(to_last, to_first)
        for i in np.flatnonzero(near):
            turned[i] = math.dist(coords[last[i]], node[i]) < math.dist(
                coords[first[i]], node[i]
            )
        middle = np.where(turned, last - counts // 2, first + counts // 2)
        samples[drawn, 0] = np.where(turned[:, None], coords[last], coords[first])
        samples[drawn, 1] = coords[middle]
        samples[drawn, 2] = np.where(turned[:, None], coords[first], coords[last])
    return samples.reshape(-1, 2)


_distinct_kept: weakref.WeakKeyDictionary[
    Graph, tuple[object, tuple[np.ndarray, np.ndarray]]
] = weakref.WeakKeyDictionary()


def _distinct_samples(graph: Graph) -> tuple[np.ndarray, np.ndarray]:
    """The distinct points of `_edge_samples`, and for each sample its row
    among them."""
    return _kept(_distinct_kept, graph, _work_out_distinct)


def _work_out_distinct(graph: Graph) -> tuple[np.ndarray, np.ndarray]:
    points, rows = np.unique(_edge_samples(graph), axis=0, return_inverse=True)
    return points, rows.reshape(-1)


# The quality factor of each edge (TASK-601), in `graph.edges()` order, for
# each set of preferences a graph was weighed with.
_factors_kept: weakref.WeakKeyDictionary[
    Graph, tuple[object, dict[frozenset[str], np.ndarray]]
] = weakref.WeakKeyDictionary()


def _edge_factors(graph: Graph, prefer: frozenset[str]) -> np.ndarray:
    """quality.factor of each edge of `graph` with `prefer`, kept while the
    graph stays as it is."""
    per_prefer = _kept(_factors_kept, graph, lambda _: {})
    if prefer not in per_prefer:
        per_prefer[prefer] = np.array(
            [factor(data, prefer) for _, _, data in graph.edges(data=True)]
        )
    return per_prefer[prefer]


# The u→v steps of each graph (TASK-063): a zone has 100 000 edges and
# more, and listing them in Python took most of the time of the corridor,
# trace after trace.
_steps_kept: weakref.WeakKeyDictionary[
    Graph, tuple[object, tuple[list[tuple[Any, Any]], np.ndarray, np.ndarray]]
] = weakref.WeakKeyDictionary()


def _edge_steps(graph: Graph) -> tuple[list[tuple[Any, Any]], np.ndarray, np.ndarray]:
    """The distinct u→v steps of `graph`, the step of each edge in
    `graph.edges()` order, and the cost of each edge: its length, WALK_COST
    times it with the bike on foot (TASK-206)."""
    return _kept(_steps_kept, graph, _work_out_steps)


def _work_out_steps(
    graph: Graph,
) -> tuple[list[tuple[Any, Any]], np.ndarray, np.ndarray]:
    index: dict[tuple[Any, Any], int] = {}
    which, lengths = [], []
    for u, v, data in graph.edges(data=True):
        which.append(index.setdefault((u, v), len(index)))
        # A metre with the bike on foot costs WALK_COST (TASK-206).
        walked = WALK_COST if on_foot_edge(data) else 1.0
        lengths.append(float(data["length"]) * walked)
    return list(index), np.array(which), np.array(lengths)


def _distance_to_outline(
    outline: np.ndarray, points: np.ndarray, exact_within_m: float
) -> np.ndarray:
    """Distance of each point from the outline, exact within `exact_within_m`
    of its bounding box; farther out, the distance from the box (a lower
    bound, already beyond any road the corridor lets the route use)."""
    low, high = outline.min(axis=0), outline.max(axis=0)
    gap = np.maximum(0.0, np.maximum(low - points, points - high))
    to_box = np.hypot(gap[:, 0], gap[:, 1])
    result = to_box.copy()
    near = to_box <= exact_within_m
    result[near] = _distance_to_polyline_pruned(outline, points[near])
    return result


# The corridor measures each road point against the sides that can be its
# nearest (TASK-553 M-b, ADR-0438): the points in cells of about this side,
# every pair at most this many at once.
CORRIDOR_CELL_M = 100.0
_CORRIDOR_PAIRS = 2**20


def _distance_to_polyline_pruned(
    polyline: np.ndarray, points: np.ndarray
) -> np.ndarray:
    """`distance_to_polyline(polyline, points)`, the same floats, measuring
    only the pairs that can give the minimum (TASK-553 M-b, ADR-0438).

    The points go in cells. For a cell, no point is farther from its
    nearest side than the middle of the cell's box is from its own nearest
    side, plus half the box's diagonal; a side whose box is farther than
    that from the cell's box, with a metre to spare for rounding, is never
    the nearest of any point in it. The pairs left are measured with the
    arithmetic of `distance_to_segments`, the same operations on the same
    numbers, and the minimum over a set that holds the nearest side is the
    same float as over all of them.
    """
    a, b = polyline[:-1], polyline[1:]
    if (
        len(a) < 2
        or len(points) == 0
        or not (np.isfinite(polyline).all() and np.isfinite(points).all())
    ):
        return distance_to_segments(a, b, points)
    # Square cells, big enough that cells × sides stays about two million.
    low_all = points.min(axis=0)
    width, height = points.max(axis=0) - low_all + CORRIDOR_CELL_M
    side = max(CORRIDOR_CELL_M, math.sqrt(width * height * len(a) / 2**21))
    cell = np.floor((points - low_all) / side).astype(np.int64)
    rows = int(cell[:, 1].max()) + 1
    key = cell[:, 0] * rows + cell[:, 1]
    used = np.flatnonzero(np.bincount(key))
    compact = np.zeros(int(used[-1]) + 1, np.int64)
    compact[used] = np.arange(len(used))
    point_cell = compact[key]
    # A point is within half a diagonal of the middle of its cell (a metre
    # spare covers the rounding of the cell it was put in): its nearest side
    # is no farther than the nearest side of the middle plus that, and any
    # side is no nearer than it is from the middle minus that.
    middle = low_all + (np.c_[used // rows, used % rows] + 0.5) * side
    mx, my = middle[:, 0][:, None], middle[:, 1][:, None]
    ab = b - a
    ab2 = np.maximum((ab**2).sum(axis=1), 1e-12)
    ax, ay, abx, aby = a[:, 0], a[:, 1], ab[:, 0], ab[:, 1]
    t = np.clip(((mx - ax) * abx + (my - ay) * aby) / ab2, 0.0, 1.0)
    from_middle = np.hypot(mx - (ax + t * abx), my - (ay + t * aby))
    reach = from_middle.min(axis=1) + side * math.sqrt(2.0) + 1.0
    candidate = from_middle <= reach[:, None]
    counts = candidate.sum(axis=1)
    per_point = counts[point_cell]
    total = np.cumsum(per_point)
    if int(total[-1]) * 2 > len(points) * len(a):
        return distance_to_segments(a, b, points)  # little to leave out
    _, sides = np.nonzero(candidate)  # cell by cell, sides in order
    first_side = np.r_[0, np.cumsum(counts)[:-1]]
    # The arithmetic of distance_to_segments, on the pairs left.
    result = np.empty(len(points))
    cuts = np.searchsorted(
        total, np.arange(_CORRIDOR_PAIRS, total[-1], _CORRIDOR_PAIRS)
    )
    bounds = np.unique(np.r_[0, cuts, len(points)])
    for s, e in zip(bounds[:-1], bounds[1:], strict=True):
        n = per_point[s:e]
        first = np.r_[0, np.cumsum(n)[:-1]]
        within = np.arange(int(n.sum())) - np.repeat(first, n)
        seg = sides[np.repeat(first_side[point_cell[s:e]], n) + within]
        point = np.repeat(np.arange(s, e), n)
        px, py = points[point, 0], points[point, 1]
        sx, sy, sbx, sby = ax[seg], ay[seg], abx[seg], aby[seg]
        t = np.clip(((px - sx) * sbx + (py - sy) * sby) / ab2[seg], 0.0, 1.0)
        d = np.hypot(px - (sx + t * sbx), py - (sy + t * sby))
        result[s:e] = np.minimum.reduceat(d, first)
    return result


_SINK = ("zone-sink",)


def _route_through_zones(
    graph: Graph,
    origin: LatLon,
    first: Any,
    anchors: Sequence[LatLon],
    radius_m: float,
    costs: dict[tuple[Any, Any], float],
    reuse_penalty: float,
    corners: Collection[int] = frozenset(),
    twice: Collection[int] = frozenset(),
    retrace: float = 1.0,
    closed: bool = True,
    finder: _NodeFinder | None = None,
) -> tuple[list[Any], list[Any], list[int], set[Any]]:
    """Closed route from `first` through a zone around each anchor, back to `first`;
    not `closed`, it ends in the zone of the last anchor (TASK-197).

    A zone is every node within `radius_m` of its anchor, or the nearest
    one if none is that close. Reaching a zone node costs, on top of the
    road, its distance from the anchor: the route takes the node that is
    cheap to reach instead of the single nearest one, which may lie across
    a river or a railway. Used roads cost `reuse_penalty` times more, except
    on the way to the anchors in `twice` (1-based, 0 for the way home),
    which the shape draws twice on purpose: there they cost `retrace` times
    as much, less than 1 to come back on the same road (TASK-050).

    Each leg adds a temporary sink node to `graph`, linked from the zone,
    and removes it afterwards. Returns the route nodes, the node reached in
    each zone, the indices of the anchors that could not be reached, and the
    nodes reached for the anchors listed in `corners` (1-based, like the
    indices of the unreached ones). `finder`, the nodes already measured
    around `origin`, saves measuring them again.
    """
    if finder is None or finder.origin != origin:
        finder = _NodeFinder(graph, origin)
    node_ids = finder.node_ids
    mark = _mark(graph)
    # Both ways of every road walked: a tuple is looked up in about half
    # the time of a frozenset made for each edge Dijkstra weighs (TASK-553).
    used: set[tuple[Any, Any]] = set()
    penalty = reuse_penalty

    def weight(u: Any, v: Any, edges: dict[Any, dict[str, Any]]) -> float:
        cost = costs[u, v]
        return cost * penalty if (u, v) in used else cost

    def walk(path: list[Any]) -> None:
        for u, v in zip(path, path[1:], strict=False):
            used.add((u, v))
            used.add((v, u))
        route_nodes.extend(path[1:])

    route_nodes = [first]
    reached = [first]
    skipped: list[int] = []
    corner_nodes: set[Any] = set()
    for index, anchor in enumerate(anchors, start=1):
        penalty = retrace if index in twice else reuse_penalty
        ax, ay = latlon_to_local(origin, anchor)
        zone, d = finder.within(ax, ay, radius_m)
        if len(zone) == 0:
            nearest, distance = finder.nearest(ax, ay)
            zone, d = np.array([nearest]), np.array([distance])
        graph.add_node(_SINK)
        try:
            for i, distance_m in zip(zone, d, strict=True):
                graph.add_edge(node_ids[i], _SINK)
                costs[(node_ids[i], _SINK)] = float(distance_m)
            path = nx.shortest_path(graph, route_nodes[-1], _SINK, weight=weight)
        except nx.NetworkXNoPath:
            skipped.append(index)
            continue
        finally:
            graph.remove_node(_SINK)
            for i in zone:
                costs.pop((node_ids[i], _SINK), None)
            _same_graph(graph, mark)
        walk(path[:-1])
        if index in corners:
            corner_nodes.add(path[-2])
        if path[-2] != reached[-1]:
            reached.append(path[-2])
    if not closed:
        return route_nodes, reached, skipped, corner_nodes
    penalty = retrace if 0 in twice else reuse_penalty
    try:
        walk(nx.shortest_path(graph, route_nodes[-1], first, weight=weight))
    except nx.NetworkXNoPath:
        skipped.append(0)
    return route_nodes, reached, skipped, corner_nodes


def first_leg(graph: Graph, route: NetworkRoute, turn: LatLon) -> NetworkRoute:
    """The way out of a route drawn out and back (TASK-041): from its start
    to the node nearest to `turn`, the far end of the shape.

    The route may pass near `turn` on its way there too, like a word that
    ends where one of its letters begins; so the node chosen is the one
    nearest to `turn` plus, weighed HALF_WAY_WEIGHT, nearest to half-way
    along the route, both in metres.
    """
    nodes = route.nodes
    xy = latlon_to_local_array(
        turn, np.array([_node_latlon(graph, node) for node in nodes])
    )
    along = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(xy, axis=0).T))])
    cost = np.hypot(xy[:, 0], xy[:, 1]) + HALF_WAY_WEIGHT * np.abs(
        along - along[-1] / 2
    )
    kept = nodes[: max(1, int(np.argmin(cost))) + 1]
    points: list[LatLon] = [_node_latlon(graph, kept[0])]
    for u, v in zip(kept, kept[1:], strict=False):
        points.extend(_edge_points(graph, u, v))
    reached = set(kept)
    return NetworkRoute(
        points=points,
        distance_m=path_length_m(points),
        warnings=list(route.warnings),
        waypoints=[node for node in route.waypoints if node in reached],
        nodes=kept,
    )


def snap_to_network(
    graph: Graph,
    shape_points: Sequence[LatLon],
    reuse_penalty: float = EDGE_REUSE_PENALTY,
    sparse_threshold_m: float = SPARSE_THRESHOLD_M,
    *,
    zone_radius: float = ZONE_RADIUS,
    corridor: float = CORRIDOR_WEIGHT,
    band: float = CORRIDOR_BAND,
    retrace: float = 1.0,
    closed: bool = True,
) -> NetworkRoute:
    """Turn a projected shape into a closed route on the road network.

    `shape_points[0]` is the user's start: the route begins and ends at the
    node nearest to it. Every other point is reached through a zone of
    nodes around it, and roads far from the outline cost more
    (docs/ROUTE_ENGINE.md §4). `zone_radius` and `band` are fractions of
    the shape perimeter, so they scale with the requested distance. Where
    the shape goes back along itself, used roads cost `retrace` times as
    much (_route_through_zones).

    Not `closed`, the points are an open line, like a letter written with
    the pen up (TASK-197): the route ends in the zone of the last point
    instead of coming back, and the perimeter is the line's own length.

    When every point has the same nearest node there is nothing to draw:
    CollapsedShapeError, a ShapeNotDrawableError (TASK-277).
    """
    warnings: list[str] = []
    finder = _NodeFinder(graph, shape_points[0])
    nodes, distances = _nearest_nodes(finder, shape_points)
    if len(set(nodes)) < 2:
        raise CollapsedShapeError()

    mean_distance = sum(distances) / len(distances)
    if mean_distance > sparse_threshold_m:
        warnings.append(
            f"sparse road network: shape points are {mean_distance:.0f} m from "
            f"the nearest road on average (threshold {sparse_threshold_m:.0f} m)"
        )
    if distances[0] > sparse_threshold_m:
        warnings.append(
            f"start is {distances[0]:.0f} m from the nearest road; "
            "the route begins there"
        )

    origin = shape_points[0]
    outline = latlon_to_local_array(origin, np.array(shape_points))
    if closed and not np.allclose(outline[0], outline[-1]):
        outline = np.vstack([outline, outline[:1]])
    drawn_twice = twice_drawn(outline)
    # Strokes have small details: finer zones and corridor (ADR-0039).
    fine = STROKE_DETAIL if drawn_twice.any() else 1.0
    perimeter = fine * float(np.hypot(*np.diff(outline, axis=0).T).sum())
    anchors = list(shape_points[1:])
    if closed and anchors and anchors[-1] == shape_points[0]:
        anchors.pop()

    costs = _corridor_costs(graph, origin, outline, corridor, band * perimeter)
    # Side i - 1 of the outline leads to anchor i; the last one leads home.
    sides = len(outline) - 1
    if closed:
        corners = set(corner_indices(outline[:-1]))
        twice = {(i + 1) % sides for i in np.flatnonzero(drawn_twice)}
    else:  # no way home, and the two ends turn nowhere
        corners = {i for i in corner_indices(outline) if 0 < i < sides}
        twice = {int(i) + 1 for i in np.flatnonzero(drawn_twice)}
    route_nodes, reached, skipped, corner_nodes = _route_through_zones(
        graph,
        origin,
        nodes[0],
        anchors,
        zone_radius * perimeter,
        costs,
        reuse_penalty,
        corners,
        twice,
        retrace,
        closed,
        finder,
    )
    for index in skipped:
        warnings.append(f"no road path to shape point {index}; skipped")

    if 0 in corners:
        corner_nodes.add(route_nodes[0])
    pruned = list(route_nodes)
    while True:  # removing one kind of spur can expose the other
        before = pruned
        pruned = prune_spurs(pruned, keep=corner_nodes)
        pruned = prune_parallel_spurs(graph, pruned, keep=corner_nodes)
        if pruned == before:
            break
    if len(set(pruned)) >= 3:  # keep it only if a loop survives
        route_nodes = pruned
    points: list[LatLon] = [_node_latlon(graph, route_nodes[0])]
    for u, v in zip(route_nodes, route_nodes[1:], strict=False):
        points.extend(_edge_points(graph, u, v))
    return NetworkRoute(
        points=points,
        distance_m=path_length_m(points),
        warnings=warnings,
        waypoints=reached,
        nodes=route_nodes,
    )
