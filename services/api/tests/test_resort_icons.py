"""The icons of the ski resorts' websites (TASK-549 part C, ADR-0433,
migration 0099): what a page declares, what an icon is, which addresses are
asked, the command run by hand, and the icons on the API only while
SHAPEROUTE_RESORT_ICONS is on. No network: the sites are fakes."""

from __future__ import annotations

import json
import re
import socket
import struct
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from route_engine.network import FileSource
from test_personal_bests import (
    FAST_HASHER,
    FIXTURES,
    WallClock,
    database,  # noqa: F401  (the fixture of the bests' tests)
)
from test_resort_weather import Clock, FakeMet
from test_ski_resorts_api import NOW, _resorts

from shaperoute_api import resort_icons
from shaperoute_api.accounts import Accounts
from shaperoute_api.activities import PlaceNames
from shaperoute_api.app import create_app
from shaperoute_api.db import DATABASE_VARIABLE, Database
from shaperoute_api.resort_icons import (
    MAX_ICON_BYTES,
    MIN_ICON_PX,
    Fetched,
    Refused,
    find_icon,
    icon_links,
    image_of,
    public_url,
    web_fetch,
)
from shaperoute_api.resort_weather import ResortWeather
from shaperoute_api.ski_resorts import save_resorts
from shaperoute_api.ski_resorts_api import (
    ICONS_VARIABLE,
    SkiResortsBody,
    icons_on,
    install_ski_resorts,
)


def png(width: int, height: int, size: int = 100) -> bytes:
    """A PNG's signature and header, padded to `size` bytes."""
    head = b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\x0dIHDR"
    head += struct.pack(">II", width, height) + b"\x08\x06\x00\x00\x00"
    return head + b"\x00" * max(0, size - len(head))


def jpeg(width: int, height: int) -> bytes:
    app0 = b"\xff\xe0" + struct.pack(">H", 16) + b"JFIF\x00" + b"\x00" * 9
    sof0 = b"\xff\xc0" + struct.pack(">HBHH", 17, 8, height, width) + b"\x00" * 10
    return b"\xff\xd8" + app0 + sof0 + b"\xff\xd9"


def ico(*sizes: int) -> bytes:
    out = b"\x00\x00\x01\x00" + struct.pack("<H", len(sizes))
    for px in sizes:
        out += bytes([px % 256, px % 256]) + b"\x00" * 14
    return out


def test_what_an_icon_is_by_its_first_bytes() -> None:
    assert image_of(png(180, 180)) == resort_icons.Image("image/png", 180)
    assert image_of(png(200, 120)) == resort_icons.Image("image/png", 120)
    assert image_of(jpeg(256, 128)) == resort_icons.Image("image/jpeg", 128)
    # 0 is 256 in an ICO's list; the largest counts.
    assert image_of(ico(16, 32, 0)) == resort_icons.Image("image/x-icon", 256)
    assert image_of(ico(16, 32)) == resort_icons.Image("image/x-icon", 32)
    for other in (b"<svg xmlns='http://www.w3.org/2000/svg'/>", b"<html>", b""):
        assert image_of(other) is None


PAGE = """<html><head>
<link rel="icon" href="/favicon-32.png" sizes="32x32">
<link rel="icon" type="image/png" href="/favicon-192.png" sizes="192x192">
<link rel="mask-icon" href="/mask.svg">
<link rel="icon" href="/logo.svg">
<link rel="apple-touch-icon" href="https://cdn.example/apple.png">
</head><body>Snow</body></html>"""


def test_the_declared_apple_icon_first_then_the_largest_then_the_usual() -> None:
    links = icon_links(PAGE, "https://valley.example/it/")
    assert [link.url for link in links] == [
        "https://cdn.example/apple.png",
        "https://valley.example/favicon-192.png",
        "https://valley.example/favicon-32.png",
        "https://valley.example/apple-touch-icon.png",
        "https://valley.example/favicon.ico",
    ]
    # A page that declares none: the usual paths.
    assert [link.url for link in icon_links("<p>", "https://a.example/x")] == [
        "https://a.example/apple-touch-icon.png",
        "https://a.example/favicon.ico",
    ]


def _resolver(addresses: dict[str, str]) -> Any:
    def resolve(host: str, port: int, **_: Any) -> list[tuple[Any, ...]]:
        if host not in addresses:
            raise socket.gaierror("unknown")
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (addresses[host], port))]

    return resolve


def test_only_public_http_addresses_are_asked() -> None:
    resolve = _resolver(
        {
            "valley.example": "93.184.216.34",
            "inside.example": "10.0.0.5",
            "localhost": "127.0.0.1",
            "metadata.example": "169.254.169.254",
        }
    )
    assert public_url("https://valley.example/", resolve)
    assert public_url("http://valley.example:80/a", resolve)
    for url in (
        "https://inside.example/",
        "http://localhost/",
        "http://metadata.example/latest",
        "ftp://valley.example/",
        "file:///etc/passwd",
        "https://valley.example:8443/",
        "https://unknown.example/",
        "https://93.184.216.34:99999/",
    ):
        assert not public_url(url, resolve), url
    with pytest.raises(Refused):
        web_fetch("https://inside.example/", 10, resolve)


def _site(answers: dict[str, tuple[str, bytes]]) -> Any:
    """A fake web: url → (content type, body); anything else fails."""
    asked: list[str] = []

    def fetch(url: str, max_bytes: int) -> Fetched:
        asked.append(url)
        if url not in answers:
            raise OSError("no answer")
        kind, body = answers[url]
        return Fetched(url, kind, body[: max_bytes + 1])

    fetch.asked = asked  # type: ignore[attr-defined]
    return fetch


def test_the_first_icon_that_fits_is_kept() -> None:
    small, big = png(32, 32), png(180, 180, MAX_ICON_BYTES + 10)
    fetch = _site(
        {
            "https://valley.example/": ("text/html", PAGE.encode()),
            # Too big, then not an image, then too small, then one that fits.
            "https://cdn.example/apple.png": ("image/png", big),
            "https://valley.example/favicon-192.png": ("text/html", b"<html>"),
            "https://valley.example/favicon-32.png": ("image/png", small),
            "https://valley.example/apple-touch-icon.png": ("image/png", png(180, 180)),
        }
    )
    found = find_icon("https://valley.example/", fetch)
    assert (found.why, found.media_type, found.icon) == (
        "found",
        "image/png",
        png(180, 180),
    )
    assert MIN_ICON_PX > 32
    # No page and nothing on the usual paths: none.
    nothing = find_icon("https://gone.example/", _site({}))
    assert (nothing.icon, nothing.why) == (None, "no page")
    # A page, and only a favicon of 16 px.
    tiny = _site(
        {
            "https://hill.example/": ("text/html", b"<html></html>"),
            "https://hill.example/favicon.ico": ("image/x-icon", ico(16)),
        }
    )
    assert find_icon("https://hill.example/", tiny).why == "none fit"


def test_the_switch_is_off_unless_said_on() -> None:
    assert not icons_on({})
    assert not icons_on({ICONS_VARIABLE: "0"})
    assert not icons_on({ICONS_VARIABLE: "no"})
    assert icons_on({ICONS_VARIABLE: "1"})
    assert icons_on({ICONS_VARIABLE: " ON "})


def test_no_module_of_the_api_runs_the_command() -> None:
    """The command runs only by hand: no module of the API imports it."""
    package = Path(resort_icons.__file__).parent
    imports = re.compile(r"^\s*(from|import)\s.*resort_icons", re.MULTILINE)
    for module in package.glob("*.py"):
        if module.name != "resort_icons.py":
            assert not imports.search(module.read_text("utf-8")), module.name


# --- With the database ---


def _client(database: Database, icons: bool | None) -> TestClient:  # noqa: F811
    app = create_app(
        FileSource(Path("unused.graphml")),
        accounts=Accounts(database, now=WallClock(), hasher=FAST_HASHER),
        run_places=PlaceNames(None),
    )
    install_ski_resorts(app, ResortWeather(FakeMet(), now=Clock()), icons=icons)
    return TestClient(app)


ICON_AT = datetime(2026, 12, 3, 10, 0, tzinfo=UTC)


def _with_icon(
    database: Database, resort_id: str, off: bool = False  # noqa: F811
) -> None:
    with database.connect() as conn:
        conn.execute(
            "UPDATE ski_resorts SET icon = %s, icon_type = 'image/png',"
            " icon_at = %s, icon_off = %s WHERE id = %s",
            (png(180, 180), ICON_AT, off, resort_id),
        )


@pytest.fixture
def saved(database: Database) -> Database:  # noqa: F811
    with database.connect() as conn:
        save_resorts(conn, _resorts(), NOW)
    _with_icon(database, "aaa1")
    _with_icon(database, "bbb2", off=True)
    return database


def _everywhere(client: TestClient) -> list[dict[str, Any]]:
    """The resorts as every route gives them."""
    out = list(client.get("/ski-resorts", params={"q": "l"}).json()["resorts"])
    near = {"lat": 46.07, "lon": 11.12, "limit": 5}
    out += client.get("/ski-resorts", params=near).json()["resorts"]
    out += [client.get(f"/ski-resorts/{i}").json() for i in ("aaa1", "bbb2")]
    return out


@pytest.mark.parametrize("icons", [False, None])
def test_icons_off_or_not_set_no_icon_url_and_every_icon_404(
    saved: Database, monkeypatch: pytest.MonkeyPatch, icons: bool | None
) -> None:
    monkeypatch.delenv(ICONS_VARIABLE, raising=False)
    client = _client(saved, icons)
    resorts = _everywhere(client)
    assert len(resorts) >= 6
    assert all("icon_url" not in resort for resort in resorts)
    for resort_id in ("aaa1", "bbb2", "nope"):
        answer = client.get(f"/ski-resorts/{resort_id}/icon")
        assert answer.status_code == 404, resort_id
        assert answer.json()["error"]["message"] == "This ski resort has no icon."


def test_icons_on_the_resorts_icon_unless_taken_away(
    saved: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv(ICONS_VARIABLE, "1")
    client = _client(saved, None)
    version = int(ICON_AT.timestamp())
    valley = client.get("/ski-resorts/aaa1").json()
    assert valley["icon_url"] == f"/ski-resorts/aaa1/icon?v={version}"
    # Taken away, or none: no icon_url, and no other key changes.
    assert "icon_url" not in client.get("/ski-resorts/bbb2").json()
    assert "icon_url" not in client.get("/ski-resorts/ccc3").json()
    answer = client.get(valley["icon_url"])
    assert answer.status_code == 200
    assert answer.content == png(180, 180)
    assert answer.headers["content-type"] == "image/png"
    assert answer.headers["x-content-type-options"] == "nosniff"
    assert "max-age" in answer.headers["cache-control"]
    assert client.get("/ski-resorts/bbb2/icon").status_code == 404
    assert client.get("/ski-resorts/ccc3/icon").status_code == 404
    missing = client.get("/ski-resorts/nope/icon")
    assert missing.status_code == 404
    assert missing.json()["error"]["message"] == "No ski resort with this id."
    # In a search too, only where there is one to show.
    found = client.get("/ski-resorts", params={"q": "l"}).json()["resorts"]
    assert [r["id"] for r in found if "icon_url" in r] == ["aaa1"]


def _icons(database: Database) -> dict[str, tuple[bool, bool, bool]]:  # noqa: F811
    """id → (has an icon, tried, taken away)."""
    with database.connect() as conn:
        rows = conn.execute(
            "SELECT id, icon IS NOT NULL AS has, icon_at IS NOT NULL AS tried,"
            " icon_off FROM ski_resorts ORDER BY id"
        ).fetchall()
    return {row["id"]: (row["has"], row["tried"], row["icon_off"]) for row in rows}


def test_the_command_by_hand_finds_writes_and_takes_away(
    database: Database,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    with database.connect() as conn:
        save_resorts(conn, _resorts(), NOW)
    monkeypatch.setenv(DATABASE_VARIABLE, database.url)
    # Three of the sample have a website; only the valley's answers.
    fetch = _site(
        {
            "https://valley.example/": ("text/html", PAGE.encode()),
            "https://cdn.example/apple.png": ("image/png", png(180, 180)),
        }
    )
    assert resort_icons.main(["--workers", "2"], fetch) == 0
    said = capsys.readouterr().out
    assert "Tried 3 ski resorts: 1 icons" in said
    assert "2 without an answer" in said
    icons = _icons(database)
    assert icons["aaa1"] == (True, True, False)
    assert icons["bbb2"] == (False, False, False)
    # Tried already: --only-new asks nothing.
    assert resort_icons.main(["--only-new"], _site({})) == 0
    assert "Tried 0 ski resorts" in capsys.readouterr().out
    # Taken away: kept off, never asked again, and the icon stays unshown.
    assert resort_icons.main(["--off", "aaa1"]) == 0
    assert resort_icons.main(["--resort", "aaa1"], _site({})) == 0
    assert "Tried 0 ski resorts" in capsys.readouterr().out
    assert _icons(database)["aaa1"] == (True, True, True)
    assert resort_icons.main(["--on", "aaa1"]) == 0
    assert _icons(database)["aaa1"] == (True, True, False)
    assert resort_icons.main(["--off", "nope"]) == 1
    # A site whose icon is gone: the old one is replaced by none.
    assert resort_icons.main(["--resort", "aaa1"], _site({})) == 0
    assert _icons(database)["aaa1"] == (False, True, False)


def test_without_a_database_the_command_stops(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv(DATABASE_VARIABLE, raising=False)
    assert resort_icons.main([]) == 1
    assert DATABASE_VARIABLE in capsys.readouterr().err


def test_the_example_is_the_body_icon_url_only_where_there_is_one() -> None:
    example = json.loads((FIXTURES / "ski-resorts.json").read_text("utf-8"))
    body = SkiResortsBody.model_validate(example)
    assert body.model_dump(mode="json") == example
    first, bare = example["resorts"]
    assert re.fullmatch(rf"/ski-resorts/{first['id']}/icon\?v=\d+", first["icon_url"])
    assert "icon_url" not in bare
