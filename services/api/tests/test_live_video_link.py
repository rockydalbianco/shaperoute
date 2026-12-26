"""From a pasted link to the video MuW keeps (TASK-667 part B1, ADR-0486
point 7): the cases the app reads too, and the two readers' own lists side
by side, so neither changes alone."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from shaperoute_api.live_video_link import (
    MAX_LINK_LENGTH,
    TWITCH_CHANNEL,
    TWITCH_HOSTS,
    TWITCH_NOT_CHANNELS,
    YOUTUBE_HOSTS,
    YOUTUBE_SHORT_HOST,
    YOUTUBE_VIDEO_ID,
    LiveVideo,
    is_live_video,
    live_video_of,
    live_video_url,
)

REPO = Path(__file__).resolve().parents[3]
CASES_FILE = REPO / "packages" / "shared-types" / "fixtures" / "live-video-links.json"
# The app's reader, read here as text: its lists are compared with ours.
APP_READER = REPO / "apps" / "mobile" / "src" / "liveVideo" / "liveVideoLink.ts"

ID = "dQw4w9WgXcQ"


def cases() -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = json.loads(CASES_FILE.read_text(encoding="utf-8"))[
        "cases"
    ]
    return found


def read(link: str) -> dict[str, str] | None:
    video = live_video_of(link)
    return None if video is None else {"platform": video.platform, "id": video.id}


def test_every_shared_case_reads_as_written() -> None:
    different = [
        (case["link"], read(case["link"]), case["video"])
        for case in cases()
        if read(case["link"]) != case["video"]
    ]
    assert different == []


def test_the_shared_cases_have_both_answers_and_no_link_twice() -> None:
    all_cases = cases()
    links = [case["link"] for case in all_cases]
    assert len(links) == len(set(links))
    taken = [case for case in all_cases if case["video"] is not None]
    refused = [case for case in all_cases if case["video"] is None]
    assert len(taken) >= 25 and len(refused) >= 50
    assert {case["video"]["platform"] for case in taken} == {"youtube", "twitch"}


def test_only_the_id_is_kept_never_the_link() -> None:
    video = live_video_of(f"https://www.youtube.com/watch?feature=share&v={ID}&t=42s")
    assert video == LiveVideo("youtube", ID)
    channel = live_video_of("https://www.twitch.tv/MuW_Live?sr=a")
    assert channel == LiveVideo("twitch", "muw_live")
    for case in cases():
        kept = case["video"]
        if kept is not None:
            assert is_live_video(kept["platform"], kept["id"])
            assert re.fullmatch(r"[A-Za-z0-9_-]+", kept["id"])


def test_a_line_break_after_an_id_is_not_part_of_it() -> None:
    # `$` alone would take it: the patterns are read whole.
    assert not is_live_video("youtube", ID + "\n")
    assert not is_live_video("twitch", "muw_live\n")
    assert not is_live_video("vimeo", ID)


def test_the_player_of_a_channel_or_of_a_playlist_is_not_a_video() -> None:
    """«/embed/live_stream?channel=…» and «/embed/videoseries?list=…» are
    YouTube's own, and their names are as long as an id."""
    for name in ("live_stream", "videoseries"):
        assert len(name) == 11
        assert not is_live_video("youtube", name)
        assert live_video_of(f"https://www.youtube.com/embed/{name}") is None
        assert live_video_of(f"https://www.youtube.com/live/{name}") is None
        assert live_video_of(f"https://youtu.be/{name}") is None
        assert live_video_of(f"https://www.youtube.com/watch?v={name}") is None
        assert live_video_url(LiveVideo("youtube", name)) is None
    # One letter away, it is an id as any other.
    assert is_live_video("youtube", "live_strean")
    assert is_live_video("youtube", "Live_stream")


def test_the_page_outside_is_built_from_the_id() -> None:
    assert (
        live_video_url(LiveVideo("youtube", ID))
        == f"https://www.youtube.com/watch?v={ID}"
    )
    assert (
        live_video_url(LiveVideo("twitch", "muw_live"))
        == "https://www.twitch.tv/muw_live"
    )
    assert live_video_url(LiveVideo("youtube", "x&list=evil")) is None
    assert live_video_url(LiveVideo("twitch", "../evil")) is None


def app_set(source: str, name: str) -> frozenset[str]:
    block = re.search(
        rf"const {name}: ReadonlySet<string> = new Set\(\[(.*?)\]\);", source, re.S
    )
    assert block is not None, name
    return frozenset(re.findall(r'"([^"]+)"', block.group(1)))


def app_pattern(source: str, name: str) -> str:
    found = re.search(rf"export const {name} = /\^(.+)\$/;", source)
    assert found is not None, name
    return found.group(1)


def test_the_app_s_reader_has_the_same_lists() -> None:
    source = APP_READER.read_text(encoding="utf-8")
    assert app_set(source, "YOUTUBE_HOSTS") == YOUTUBE_HOSTS
    assert app_set(source, "TWITCH_HOSTS") == TWITCH_HOSTS
    assert app_set(source, "TWITCH_NOT_CHANNELS") == TWITCH_NOT_CHANNELS
    assert f'const YOUTUBE_SHORT_HOST = "{YOUTUBE_SHORT_HOST}";' in source
    assert app_pattern(source, "YOUTUBE_VIDEO_ID") == YOUTUBE_VIDEO_ID.pattern
    assert app_pattern(source, "TWITCH_CHANNEL") == TWITCH_CHANNEL.pattern
    assert f"export const MAX_LINK_LENGTH = {MAX_LINK_LENGTH};" in source
