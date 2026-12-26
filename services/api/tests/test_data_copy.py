"""The copy of one's own data, «Download my data» (TASK-574 part A,
ADR-0447), in a real PostgreSQL: asked once a day, written by the worker,
downloaded only by its owner, gone after 7 days or with the account; never
a secret of the account, never the email, phone, token or track of
another person; every table that points at `users` classified."""

from __future__ import annotations

import io
import json
import logging
import threading
import time
import zipfile
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from psycopg import ServerCursor
from test_drawing_photos import PHOTO, SMALL, put_photo
from test_drawing_photos import sent as image_of
from test_drawings import (
    OTHER_EMAIL,
    WallClock,
    _load,
    api,
    database,  # noqa: F401  (the fixtures of the drawings' tests)
    drawn,
    other,
    public_id,
    run,
    saved,
    signed_up,
    wall,  # noqa: F401
)
from test_push import put_token

from shaperoute_api import __main__ as entry
from shaperoute_api import data_copy
from shaperoute_api.data_copy import (
    SECRET_COLUMNS,
    USER_COLUMNS,
    Archive,
    DataCopies,
    DataCopyRound,
    conditions,
    install_data_copy,
    read_catalog,
    unclassified,
)
from shaperoute_api.db import DATABASE_VARIABLE, Database
from shaperoute_api.media_files import MediaFolder
from shaperoute_api.message_media import MessageMedia, install_message_media

Headers = dict[str, str]
OWNER_EMAIL = "runner@example.com"
OTHER_PHONE_DIGITS = "3331234567"
OTHER_TOKEN = "ExponentPushToken[other-phone-0000]"
OTHER_MESSAGE = "See you at the bridge"


class Told:
    def __init__(self) -> None:
        self.copies: list[tuple[int, str]] = []

    def __call__(self, user_id: int, copy_id: str) -> None:
        self.copies.append((user_id, copy_id))


@pytest.fixture
def copies(
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    tmp_path: Path,
) -> DataCopies:
    return DataCopies(
        database, tmp_path, wall, most_bytes=50_000_000, most_all_bytes=500_000_000
    )


@pytest.fixture
def told() -> Told:
    return Told()


@pytest.fixture
def client(
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    copies: DataCopies,
    told: Told,
) -> TestClient:
    app = api(database, wall)
    install_data_copy(app.app, copies)  # type: ignore[arg-type]
    copies.ready = told
    return app


def sent(client: TestClient, who: Headers, to: Headers, text: str) -> None:
    wanted = client.get("/me", headers=to).json()["public_id"]
    answer = client.post(
        f"/conversations/{wanted}/messages", json={"text": text}, headers=who
    )
    assert answer.status_code == 201, answer.text


def made(copies: DataCopies) -> None:
    DataCopyRound(copies).once()


def zipped(client: TestClient, headers: Headers) -> zipfile.ZipFile:
    answer = client.get("/me/data-copy/file", headers=headers)
    assert answer.status_code == 200, answer.text
    assert answer.headers["content-type"] == "application/zip"
    assert "no-store" in answer.headers["cache-control"]
    return zipfile.ZipFile(io.BytesIO(answer.content))


def table(archive: zipfile.ZipFile, name: str) -> list[dict[str, Any]]:
    return list(json.loads(archive.read(f"data/{name}.json")))


def everything(archive: zipfile.ZipFile) -> bytes:
    return b"\n".join(archive.read(name) for name in archive.namelist())


# --- What goes in ---


def test_every_column_on_users_is_classified(database: Database) -> None:  # noqa: F811
    """A table that gains a column on `users` must say whose rows it holds
    (USER_COLUMNS) or why it is left out (SKIPPED_TABLES)."""
    with database.connect() as conn:
        catalog = read_catalog(conn)
    assert unclassified(catalog) == []
    on_users = {(k.table, k.column) for k in catalog.keys if k.parent == "users"}
    assert set(USER_COLUMNS) <= on_users, "a column named that is not there"


# A value of each type a copy writes as it is; a photo (bytea) and a track
# (geometry, geography) are written in their own way.
SAMPLES = {
    "_int4": "'{1,2}'",
    "_text": "'{a,b}'",
    "bool": "true",
    "date": "'2026-12-26'",
    "float4": "1.5",
    "float8": "1.5",
    "int2": "1",
    "int4": "1",
    "int8": "1",
    "jsonb": "'{}'",
    "numeric": "1.5",
    "text": "'a'",
    "time": "'18:30'",
    "timestamptz": "now()",
    "uuid": "gen_random_uuid()",
}


def test_every_type_a_copy_meets_can_be_written(
    database: Database,  # noqa: F811
) -> None:
    """A type the JSON does not know stops the copy of whoever has a row
    with it, and nothing arrives: until TASK-706 the `time` of a group's
    repeated outing did. A new type needs its sample here."""
    with database.connect() as conn:
        catalog = read_catalog(conn)
        kinds = {
            column.kind
            for name in conditions(catalog)
            for column in catalog.columns[name]
            if column.name not in SECRET_COLUMNS.get(name, frozenset())
        } - {"bytea", "geometry", "geography"}
        assert kinds <= SAMPLES.keys()
        for kind in sorted(kinds):
            row = conn.execute(f"SELECT {SAMPLES[kind]}::{kind} AS value").fetchone()
            assert json.dumps(row, default=data_copy._plain), kind


# --- Asking, waiting, downloading ---


def test_a_copy_is_asked_made_told_and_downloaded(
    client: TestClient, copies: DataCopies, told: Told
) -> None:
    me = signed_up(client)
    assert client.get("/me/data-copy", headers=me).json() == {
        "state": "none",
        "bytes": None,
        "expires_at": None,
    }
    saved(client, me)
    drawn(client, me)
    asked = client.post("/me/data-copy", headers=me)
    assert asked.status_code == 202, asked.text
    assert asked.json()["state"] == "preparing"
    assert client.get("/me/data-copy", headers=me).json()["state"] == "preparing"
    assert client.get("/me/data-copy/file", headers=me).status_code == 404
    made(copies)
    assert len(told.copies) == 1
    state = client.get("/me/data-copy", headers=me).json()
    assert state["state"] == "ready"
    assert state["bytes"] > 0
    archive = zipped(client, me)
    users = table(archive, "users")
    assert [row["email"] for row in users] == [OWNER_EMAIL]
    assert "password_hash" not in users[0]
    assert len(table(archive, "runs")) == 1
    assert len(table(archive, "drawings")) == 1
    (gpx,) = [name for name in archive.namelist() if name.startswith("runs/")]
    assert b"<trkpt" in archive.read(gpx)
    manifest = json.loads(archive.read("manifest.json"))
    assert manifest["runs"] == 1
    assert manifest["left_out"] == []


def test_the_contacts_of_one_s_safety_check_ins_are_in_the_copy(
    client: TestClient,
    copies: DataCopies,
    database: Database,  # noqa: F811
) -> None:
    # TASK-597 part A3: the addresses typed for each check-in are the
    # owner's, though the table's only column on users is a contact's.
    me = signed_up(client)
    stranger = signed_up(client, email=OTHER_EMAIL, username="other_one")
    with database.connect() as conn:
        mine = conn.execute(
            "INSERT INTO live_shares (user_id, activity, created_at, expires_at)"
            " SELECT id, 'running', now(), now() + interval '1 hour' FROM users"
            " WHERE email = %s RETURNING id",
            (OWNER_EMAIL,),
        ).fetchone()
        theirs = conn.execute(
            "INSERT INTO live_shares (user_id, activity, created_at, expires_at)"
            " SELECT id, 'running', now(), now() + interval '1 hour' FROM users"
            " WHERE email = %s RETURNING id",
            (OTHER_EMAIL,),
        ).fetchone()
        assert mine is not None and theirs is not None
        for share, address in (
            (mine["id"], "anna@example.com"),
            (theirs["id"], "zoe@example.com"),
        ):
            conn.execute(
                "INSERT INTO safety_checkins (share_id, back_by, utc_offset_min,"
                " language, quiet_from, armed_at, updated_at)"
                " VALUES (%s, now() + interval '30 minutes', 60, 'it', now(),"
                " now(), now())",
                (share,),
            )
            conn.execute(
                "INSERT INTO safety_checkin_contacts (share_id, n, email)"
                " VALUES (%s, 1, %s)",
                (share, address),
            )
    assert stranger
    assert client.post("/me/data-copy", headers=me).status_code == 202
    made(copies)
    rows = table(zipped(client, me), "safety_checkin_contacts")
    assert [row["email"] for row in rows] == ["anna@example.com"]
    assert not {"bell_at", "ok_told_at"} & rows[0].keys()


def test_the_gallery_consents_are_in_the_copy(
    client: TestClient, copies: DataCopies
) -> None:
    """«Public gallery» (TASK-596 part A): when it was turned on, and a
    drawing taken out, are the account's own columns: copied with no line
    in USER_COLUMNS."""
    me = signed_up(client)
    saved(client, me)
    drawing_id = drawn(client, me)["id"]
    on = client.put("/me/gallery", json={"gallery": True, "adult": True}, headers=me)
    assert on.status_code == 200, on.text
    out = client.put(
        f"/drawings/{drawing_id}/gallery", json={"in_gallery": False}, headers=me
    )
    assert out.json() == {"gallery": "out"}
    assert client.post("/me/data-copy", headers=me).status_code == 202
    made(copies)
    archive = zipped(client, me)
    (user,) = table(archive, "users")
    assert user["gallery_since"] is not None
    (drawing,) = table(archive, "drawings")
    assert drawing["gallery_out"] is True
    assert drawing["gallery_review"] is None


def test_a_cheer_in_the_copy_says_nothing_of_the_live_or_of_its_alert(
    client: TestClient,
    copies: DataCopies,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """A cheer on the Live map (TASK-592): who sent it has whom, which and
    when. Not the live's id, which the map never gave to a stranger, nor
    when the owner was told, which would say whether the cheers were
    muted."""
    me, them = signed_up(client), other(client)
    live = "0b6f6d0e-6c1b-4f0e-9a51-7f3f0c9f2a11"
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO live_cheers"
            " (id, share_id, to_user_id, from_user_id, cheer, created_at, alerted_at)"
            " SELECT gen_random_uuid(), %s, t.id, f.id, 'bravo', %s, %s"
            " FROM users f, users t WHERE f.email = %s AND t.email = %s",
            (live, wall.t, wall.t, OWNER_EMAIL, OTHER_EMAIL),
        )
    for who in (me, them):
        assert client.post("/me/data-copy", headers=who).status_code == 202
    made(copies)
    for who in (me, them):
        archive = zipped(client, who)
        (cheer,) = table(archive, "live_cheers")
        assert cheer["cheer"] == "bravo"
        assert cheer["created_at"] is not None
        assert "share_id" not in cheer and "alerted_at" not in cheer
        assert live.encode() not in everything(archive)


def test_a_safety_contact_s_no_is_not_in_the_copy(
    client: TestClient,
    copies: DataCopies,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """TASK-597 part A5: who said no reads as not answered yet, here as in
    the app, and one the owner took away is not there at all."""
    me, _ = signed_up(client), other(client)

    def copied() -> list[dict[str, Any]]:
        assert client.post("/me/data-copy", headers=me).status_code == 202
        made(copies)
        return table(zipped(client, me), "safety_contacts")

    with database.connect() as conn:
        conn.execute(
            "INSERT INTO safety_contacts"
            " (owner_id, contact_user_id, created_at, declined_at)"
            " SELECT o.id, c.id, %s, %s FROM users o, users c"
            " WHERE o.email = %s AND c.email = %s",
            (wall.t, wall.t, OWNER_EMAIL, OTHER_EMAIL),
        )
    (contact,) = copied()
    assert contact["accepted_at"] is None
    assert "declined_at" not in contact and "removed_at" not in contact
    with database.connect() as conn:
        conn.execute("UPDATE safety_contacts SET removed_at = %s", (wall.t,))
    wall.t += timedelta(days=1, seconds=1)
    assert copied() == []


def test_a_safety_contact_s_no_does_not_change_the_order_of_the_copy(
    client: TestClient,
    copies: DataCopies,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """A no rewrites its row, which PostgreSQL then gives after the later
    ones: the copy lists them as they were added, as the app does."""
    me, _ = signed_up(client), other(client)
    signed_up(client, email="eve@example.com", username="eve")
    people = (OTHER_EMAIL, "eve@example.com")
    with database.connect() as conn:
        for n, email in enumerate(people):
            conn.execute(
                "INSERT INTO safety_contacts"
                " (owner_id, contact_user_id, created_at)"
                " SELECT o.id, c.id, %s FROM users o, users c"
                " WHERE o.email = %s AND c.email = %s",
                (wall.t + timedelta(minutes=n), OWNER_EMAIL, email),
            )
        conn.execute(
            "UPDATE safety_contacts SET declined_at = %s"
            " WHERE contact_user_id = (SELECT id FROM users WHERE email = %s)",
            (wall.t + timedelta(minutes=5), OTHER_EMAIL),
        )
        # Known to be small, the table is read as it lies, not by its index:
        # without the copy's own order, eve comes first.
        conn.execute("ANALYZE safety_contacts")
        plain = conn.execute(
            "SELECT u.username FROM safety_contacts sc"
            " JOIN users u ON u.id = sc.contact_user_id ORDER BY sc.ctid"
        ).fetchall()
        plan = conn.execute(
            "EXPLAIN SELECT * FROM safety_contacts WHERE owner_id = 1"
        ).fetchall()
    assert [row["username"] for row in plain] == ["eve", "other_runner"]
    assert "Seq Scan" in str(plan)
    assert client.post("/me/data-copy", headers=me).status_code == 202
    made(copies)
    rows = table(zipped(client, me), "safety_contacts")
    assert [row["contact_user_id"] for row in rows] == ["other_runner", "eve"]


def test_one_copy_a_day(client: TestClient, wall: WallClock) -> None:  # noqa: F811
    me = signed_up(client)
    assert client.post("/me/data-copy", headers=me).status_code == 202
    again = client.post("/me/data-copy", headers=me)
    assert again.status_code == 429
    assert again.json()["error"]["code"] == "too_many_requests"
    wall.t += timedelta(days=1, seconds=1)
    assert client.post("/me/data-copy", headers=me).status_code == 202


def test_only_the_owner_downloads_it(client: TestClient, copies: DataCopies) -> None:
    me = signed_up(client)
    someone = other(client)
    assert client.post("/me/data-copy", headers=me).status_code == 202
    made(copies)
    assert client.get("/me/data-copy/file", headers=someone).status_code == 404
    assert client.get("/me/data-copy", headers=someone).json()["state"] == "none"
    assert client.get("/me/data-copy/file").status_code == 401


def test_no_other_route_reaches_the_copies(
    client: TestClient,
    copies: DataCopies,
    told: Told,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    tmp_path: Path,
) -> None:
    """The messages' photos and videos share --media-dir: a name made by
    the client, the copy's own id or a path to copies/, answers 404 even
    to the copy's owner."""
    install_message_media(
        client.app,  # type: ignore[arg-type]
        MessageMedia(database, MediaFolder(tmp_path / "messages"), 10**9, wall),
    )
    me = signed_up(client)
    client.post("/me/data-copy", headers=me)
    made(copies)
    ((_, copy_id),) = told.copies
    assert copies.path(copy_id).is_file()
    for name in (
        copy_id,
        f"{copy_id}.zip",
        f"..%2Fcopies%2F{copy_id}.zip",
        f"%2E%2E%2Fcopies%2F{copy_id}.zip",
    ):
        for path in (f"/message-media/{name}", f"/message-media/{name}/poster"):
            assert client.get(path, headers=me).status_code == 404, path
    assert (
        client.get(f"/message-media/../copies/{copy_id}.zip", headers=me).status_code
        == 404
    )


def test_gone_after_seven_days(
    client: TestClient, copies: DataCopies, wall: WallClock  # noqa: F811
) -> None:
    me = signed_up(client)
    client.post("/me/data-copy", headers=me)
    made(copies)
    assert client.get("/me/data-copy", headers=me).json()["state"] == "ready"
    wall.t += timedelta(days=7)
    assert client.get("/me/data-copy", headers=me).json()["state"] == "none"
    assert client.get("/me/data-copy/file", headers=me).status_code == 404
    copies.sweep()
    with copies.database.connect() as conn:
        assert conn.execute("SELECT count(*) FROM data_copies").fetchone()["count"] == 0
    assert [name for name, _ in copies.folder.names()] == []


def test_gone_with_the_account(client: TestClient, copies: DataCopies) -> None:
    me = signed_up(client)
    client.post("/me/data-copy", headers=me)
    made(copies)
    assert len(list(copies.folder.names())) == 1
    assert client.delete("/me", headers=me).status_code == 204
    assert list(copies.folder.names()) == []


# --- What never goes in ---


def test_others_only_by_their_text_date_and_username(
    client: TestClient, copies: DataCopies
) -> None:
    """The other's message is there with their username; their email,
    phone, phone's token and run are not, nor any key of the account."""
    me = signed_up(client)
    someone = other(client)
    assert client.put(
        "/me/phone", json={"phone": "+39 333 123 4567"}, headers=someone
    ).is_success
    assert put_token(client, someone, OTHER_TOKEN).is_success
    # The other's run, far from the owner's (Trento): a degree north.
    far = run()
    for fix in far["track"]:
        fix["point"] = [fix["point"][0] + 1.0, fix["point"][1]]
    assert (
        client.put(
            "/me/activities/0123456789abcdef", json=far, headers=someone
        ).status_code
        == 201
    )
    saved(client, me)
    sent(client, me, someone, "Running tomorrow?")
    sent(client, someone, me, OTHER_MESSAGE)
    client.post("/me/data-copy", headers=me)
    made(copies)
    archive = zipped(client, me)
    data = everything(archive)
    messages = table(archive, "messages")
    assert {m["text"] for m in messages} == {"Running tomorrow?", OTHER_MESSAGE}
    assert {m["sender_id"] for m in messages} == {"Runner_42", "other_runner"}
    assert OTHER_EMAIL.encode() not in data
    assert OTHER_PHONE_DIGITS.encode() not in data
    assert b"333 123 4567" not in data
    assert OTHER_TOKEN.encode() not in data
    assert len(table(archive, "runs")) == 1
    assert "push_tokens" not in {n.split("/")[-1][:-5] for n in archive.namelist()}
    assert "sessions" not in {n.split("/")[-1][:-5] for n in archive.namelist()}
    assert me["Authorization"].split()[1].encode() not in data
    assert b"$argon2" not in data and b"password_hash" not in data


def test_photos_past_the_cap_are_left_out(tmp_path: Path) -> None:
    archive = Archive(tmp_path / "copy.zip", most_bytes=10_000)
    assert archive.add_file("photos/small.jpg", b"x" * 1_000)
    assert not archive.add_file("photos/large.jpg", b"x" * 20_000)
    archive.finish()
    with zipfile.ZipFile(tmp_path / "copy.zip") as written:
        assert "photos/small.jpg" in written.namelist()
        assert "photos/large.jpg" not in written.namelist()
        manifest = json.loads(written.read("manifest.json"))
    assert manifest["left_out"] == ["photos/large.jpg"]


# --- The photos, beside the JSON that names them (TASK-706) ---


def photos_named(archive: zipfile.ZipFile) -> list[str]:
    """Every photo the JSON of a table names."""
    return [
        value
        for name in archive.namelist()
        if name.startswith("data/")
        for row in json.loads(archive.read(name))
        for value in row.values()
        if isinstance(value, str) and value.startswith("photos/")
    ]


def group_of(client: TestClient, admin: Headers) -> str:
    body = {**_load("group-request.json"), "access": "public"}
    answer = client.post("/groups", json=body, headers=admin)
    assert answer.status_code == 201, answer.text
    return str(answer.json()["id"])


def test_photos_go_in_while_the_json_that_names_them_is_written(
    tmp_path: Path,
) -> None:
    archive = Archive(tmp_path / "copy.zip", most_bytes=10_000)
    with archive.beside("data/photos.json") as out:
        out.write(b"[")
        assert archive.add_file("photos/1.jpg", b"x" * 1_000)
        out.write(b"]")
    archive.finish()
    with zipfile.ZipFile(tmp_path / "copy.zip") as written:
        assert written.testzip() is None
        assert written.read("data/photos.json") == b"[]"
        assert written.read("photos/1.jpg") == b"x" * 1_000
    assert [p.name for p in tmp_path.iterdir()] == ["copy.zip"]


def test_an_account_with_photos_gets_its_copy(
    client: TestClient,
    copies: DataCopies,
    told: Told,
    database: Database,  # noqa: F811
) -> None:
    """A photo of the profile, six of a post (two reads of the database),
    one of gear, one of a group one is only a member of. Until TASK-706 the
    first of them stopped the copy, and nothing arrived."""
    me, ada = signed_up(client), other(client)
    assert client.put("/me/photo", json=image_of(PHOTO), headers=me).is_success
    saved(client, me)
    drawn(client, me)
    for n in range(1, 7):
        put_photo(client, me, n, PHOTO if n == 6 else SMALL)
    gear = client.post("/me/gear", json=_load("gear-request.json"), headers=me)
    group = group_of(client, ada)
    assert client.put(f"/groups/{group}/membership", headers=me).is_success
    for path, who in (
        (f"/me/gear/{gear.json()['id']}/photo", me),
        (f"/groups/{group}/photo", ada),
    ):
        answer = client.put(path, json=image_of(PHOTO), headers=who)
        assert answer.is_success, answer.text
    assert client.post("/me/data-copy", headers=me).status_code == 202
    made(copies)
    assert client.get("/me/data-copy", headers=me).json()["state"] == "ready"
    assert len(told.copies) == 1
    archive = zipped(client, me)
    assert archive.testzip() is None
    # Each photo named is there, once, and no other.
    named = photos_named(archive)
    assert sorted(named) == sorted(
        name for name in archive.namelist() if name.startswith("photos/")
    )
    tables = [name.split("/")[1] for name in named]
    assert {one: tables.count(one) for one in tables} == {
        "drawing_photos": 12,  # the photo and its thumbnail
        "gear_photos": 1,
        "group_photos": 1,
        "profile_photos": 1,
    }
    manifest = json.loads(archive.read("manifest.json"))
    assert manifest["files"] == len(named) and manifest["left_out"] == []
    # And it is the photo of its row.
    with database.connect() as conn:
        kept = conn.execute("SELECT n, jpeg, thumb FROM drawing_photos").fetchall()
        (face,) = conn.execute("SELECT jpeg FROM profile_photos").fetchall()
    in_copy = {row["n"]: row for row in table(archive, "drawing_photos")}
    assert sorted(in_copy) == [1, 2, 3, 4, 5, 6]
    assert len(in_copy) > data_copy.HEAVY_ROWS
    for row in kept:
        for column in ("jpeg", "thumb"):
            assert archive.read(in_copy[row["n"]][column]) == row[column]
    (mine,) = table(archive, "profile_photos")
    assert archive.read(mine["jpeg"]) == face["jpeg"]


def test_a_photo_past_the_cap_is_null_and_the_copy_arrives(
    client: TestClient,
    copies: DataCopies,
    database: Database,  # noqa: F811
) -> None:
    me = signed_up(client)
    saved(client, me)
    drawn(client, me)
    for n in (1, 2):
        put_photo(client, me, n, SMALL)
    with database.connect() as conn:
        conn.execute(
            "UPDATE drawing_photos SET jpeg = %s WHERE n = 2", (bytes(1_000_000),)
        )
    copies.most_bytes = 500_000
    assert client.post("/me/data-copy", headers=me).status_code == 202
    made(copies)
    assert client.get("/me/data-copy", headers=me).json()["state"] == "ready"
    archive = zipped(client, me)
    small, large = sorted(table(archive, "drawing_photos"), key=lambda row: row["n"])
    assert small["jpeg"] in archive.namelist()
    assert large["thumb"] in archive.namelist()
    assert large["jpeg"] is None
    (left_out,) = json.loads(archive.read("manifest.json"))["left_out"]
    assert left_out.startswith("photos/drawing_photos/")
    assert left_out not in archive.namelist()


def test_rows_with_a_photo_or_a_route_are_read_a_few_at_a_time(
    client: TestClient, copies: DataCopies, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A batch is in memory whole: 500 photos, long rides or routes sent in
    the messages would take hundreds of MB from a server without swap."""
    reads: dict[str, set[int]] = {}
    fetchmany = ServerCursor.fetchmany

    def counted(cursor: Any, size: int = 0) -> list[Any]:
        reads.setdefault(cursor.name, set()).add(size)
        return fetchmany(cursor, size)

    monkeypatch.setattr(ServerCursor, "fetchmany", counted)
    me = signed_up(client)
    saved(client, me)
    drawn(client, me)
    put_photo(client, me, 1, SMALL)
    assert client.post("/me/data-copy", headers=me).status_code == 202
    made(copies)
    assert client.get("/me/data-copy", headers=me).json()["state"] == "ready"
    for one in ("drawing_photos", "drawings", "messages", "runs"):
        assert reads[f"copy_{one}"] == {data_copy.HEAVY_ROWS}, one
    assert reads["copy_comments"] == {data_copy.BATCH_ROWS}


# --- The chats of the groups (TASK-706) ---


def test_of_a_group_s_chat_only_what_one_reads_there(
    client: TestClient,
    copies: DataCopies,
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
) -> None:
    """The copy has the messages of others that the chat shows the account
    (docs/GRUPPI.md §15): since it joined, none hidden from a report, none
    of somebody it blocked or who blocked it, none of a group whose admin is
    one of them, nor of a group it left. Its own are there, always."""
    me = signed_up(client)
    ada, cleo, dan, eve = (
        signed_up(client, email=f"{name}@example.com", username=name)
        for name in ("ada", "cleo", "dan", "eve")
    )

    def joins(who: Headers, group: str) -> None:
        wall.t += timedelta(minutes=1)
        answer = client.put(f"/groups/{group}/membership", headers=who)
        assert answer.is_success, answer.text

    def says(who: Headers, group: str, text: str) -> None:
        wall.t += timedelta(minutes=1)
        answer = client.post(
            f"/groups/{group}/messages", json={"text": text}, headers=who
        )
        assert answer.status_code == 201, answer.text

    hikers, runners, climbers = (group_of(client, one) for one in (ada, ada, eve))
    says(ada, hikers, "before you joined")
    for who in (me, cleo, dan):
        joins(who, hikers)
    says(ada, hikers, "welcome")
    says(ada, hikers, "Ada, hidden")
    says(cleo, hikers, "Cleo, blocked")
    says(dan, hikers, "Dan, who blocked me")
    says(me, hikers, "mine")
    says(me, hikers, "mine, hidden")
    joins(me, runners)
    says(ada, runners, "Ada, in a group I left")
    says(me, runners, "mine, in a group I left")
    assert client.delete(f"/groups/{runners}/membership", headers=me).is_success
    for who in (me, ada):
        joins(who, climbers)
    says(ada, climbers, "Ada, in a blocked admin's group")
    says(me, climbers, "mine, in a blocked admin's group")
    with database.connect() as conn:
        conn.execute(
            "UPDATE group_messages SET hidden_at = %s WHERE text LIKE %s",
            (wall.t, "%, hidden"),
        )
    for who, whom in ((me, cleo), (dan, me), (me, eve)):
        blocked = client.put(f"/users/{public_id(client, whom)}/block", headers=who)
        assert blocked.is_success, blocked.text
    assert client.post("/me/data-copy", headers=me).status_code == 202
    made(copies)
    rows = table(zipped(client, me), "group_messages")
    assert sorted((row["sender_id"], row["text"]) for row in rows) == [
        ("Runner_42", "mine"),
        ("Runner_42", "mine, hidden"),
        ("Runner_42", "mine, in a blocked admin's group"),
        ("Runner_42", "mine, in a group I left"),
        ("ada", "welcome"),
    ]
    # What the chat itself answers, in the group one is still in.
    page = client.get(f"/groups/{hikers}/messages", headers=me).json()["messages"]
    assert {m["text"] for m in page} == {
        row["text"] for row in rows if row["group_id"] == hikers
    }
    for group in (runners, climbers):
        answer = client.get(f"/groups/{group}/messages", headers=me)
        assert answer.status_code in (403, 404)


# --- The round and the app's life (TASK-606 part C) ---


def not_quiet(caplog: pytest.LogCaptureFixture) -> list[str]:
    return [
        r.getMessage()
        for r in caplog.records
        if r.name == "shaperoute_api.data_copy" and r.levelno >= logging.WARNING
    ]


def test_the_round_lives_and_ends_with_the_app(
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    copies: DataCopies,
    caplog: pytest.LogCaptureFixture,
) -> None:
    app = FastAPI()
    install_data_copy(app, copies)
    worker = DataCopyRound(copies)
    worker.run_with(app)
    with caplog.at_level(logging.DEBUG, logger="shaperoute_api.data_copy"):
        # No thread before the app serves: an app built and never served
        # (the start's own tests) leaves nothing behind.
        assert worker._thread is None
        with TestClient(app):
            assert worker._thread is not None and worker._thread.is_alive()
            thread = worker._thread
        # Stopped before what the app opened is closed.
        assert worker._thread is None
        assert not thread.is_alive()
    assert not_quiet(caplog) == []


def test_after_the_stop_not_one_more_look(
    database: Database,  # noqa: F811
    copies: DataCopies,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(data_copy, "LOOK_EVERY_S", 0.02)
    app = FastAPI()
    install_data_copy(app, copies)
    worker = DataCopyRound(copies)
    looks: list[int] = []
    real = worker.once

    def once() -> bool:
        looks.append(1)
        return real()

    monkeypatch.setattr(worker, "once", once)
    worker.run_with(app)
    with TestClient(app):
        deadline = time.monotonic() + 10
        while len(looks) < 3 and time.monotonic() < deadline:
            time.sleep(0.02)
        assert len(looks) >= 3
    seen = len(looks)
    time.sleep(0.2)
    assert len(looks) == seen


def test_a_start_without_serving_leaves_no_round(
    database_url: str,
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    # The start's own tests fake uvicorn: no lifespan, so no thread.
    monkeypatch.setattr(entry.uvicorn, "run", lambda app, host, port, **_: None)
    monkeypatch.setenv(DATABASE_VARIABLE, database_url)
    before = {t.ident for t in threading.enumerate() if t.name == "data-copies"}
    entry.main(["--no-insights", "--media-dir", str(tmp_path)])
    after = {t.ident for t in threading.enumerate() if t.name == "data-copies"}
    assert after == before


def test_any_other_failure_is_still_an_error(
    copies: DataCopies,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    def broken() -> bool:
        raise RuntimeError("a disk full")

    monkeypatch.setattr(copies, "make_next", broken)
    with caplog.at_level(logging.DEBUG, logger="shaperoute_api.data_copy"):
        assert DataCopyRound(copies).once() is True
    assert not_quiet(caplog) == ["data copies: the round failed"]


def test_a_pool_closed_under_the_round_ends_it_quietly(
    database: Database,  # noqa: F811
    wall: WallClock,  # noqa: F811
    tmp_path: Path,
    caplog: pytest.LogCaptureFixture,
) -> None:
    # An app stopped without its lifespan: the pool closes, the round sees it.
    pooled = Database(database.url).pooled(min_size=1, max_size=1)
    closed = DataCopies(pooled, tmp_path, wall)
    pooled.close()
    worker = DataCopyRound(closed)
    with caplog.at_level(logging.DEBUG, logger="shaperoute_api.data_copy"):
        assert worker.once() is False
        worker.start()
        assert worker._thread is not None
        worker._thread.join(timeout=10)
        assert not worker._thread.is_alive()
    assert not_quiet(caplog) == []
    assert "the round ends" in caplog.text
