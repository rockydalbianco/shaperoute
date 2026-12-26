"""A live video on another platform, read from the link its owner pasted
(TASK-667 part B1, ADR-0486 point 7, docs/API.md, «The video of a live
share»).

The server keeps the platform and the id of the video or the name of the
channel, never the link: the app builds the player's address from those, so
no address of somebody's choice is ever opened in the app.

The same rules as the app's `apps/mobile/src/liveVideo/liveVideoLink.ts`,
and the same cases: both read
`packages/shared-types/fixtures/live-video-links.json`. A change here is a
change there. No network, no database: text in, platform and id out.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Literal

LiveVideoPlatform = Literal["youtube", "twitch"]

# The platforms' names: names, not translated.
PLATFORM_NAME: dict[LiveVideoPlatform, str] = {
    "youtube": "YouTube",
    "twitch": "Twitch",
}

# A video of YouTube: eleven letters, digits, «-» or «_». Read with
# `fullmatch`: `$` alone would take a line break after it. Not the two
# names of YouTube's own player that are as long as an id and sit where one
# does: «/embed/live_stream» (the live of a channel) and
# «/embed/videoseries» (a playlist) are not a video.
YOUTUBE_VIDEO_ID = re.compile(r"(?!live_stream$|videoseries$)[A-Za-z0-9_-]{11}")
# A channel of Twitch, in small letters: 4 to 25 letters, digits or «_»,
# not «_» first.
TWITCH_CHANNEL = re.compile(r"[a-z0-9][a-z0-9_]{3,24}")
# The longest link read, counted as the app counts it (UTF-16 units): a
# longer text is not a link to a video.
MAX_LINK_LENGTH = 500

YOUTUBE_HOSTS = frozenset({"youtube.com", "www.youtube.com", "m.youtube.com"})
YOUTUBE_SHORT_HOST = "youtu.be"
TWITCH_HOSTS = frozenset({"twitch.tv", "www.twitch.tv", "m.twitch.tv"})

# Pages of Twitch that sit where a channel's name does.
TWITCH_NOT_CHANNELS = frozenset(
    {
        "directory",
        "downloads",
        "drops",
        "friends",
        "inventory",
        "jobs",
        "login",
        "moderator",
        "popout",
        "prime",
        "privacy",
        "search",
        "settings",
        "signup",
        "store",
        "subscriptions",
        "team",
        "turbo",
        "videos",
        "wallet",
    }
)

# What JavaScript calls white space (`\s`, and what `trim` takes away): the
# app's rules are written with it, and Python's own `\s` and `strip` differ
# by a few characters.
_SPACE = (
    "\t\n\x0b\x0c\r \xa0\u1680"
    "\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a"
    "\u2028\u2029\u202f\u205f\u3000\ufeff"
)
_S = re.escape(_SPACE)
# «https://» or «http://» (or neither, as people type it), the host with no
# «user@» before it and no port after it, the path, the question, the rest.
# The letters of «http» one by one: with IGNORECASE Python would also take
# «ſ» for «s», which the app does not.
_LINK = re.compile(
    r"(?:[Hh][Tt][Tt][Pp][Ss]?://)?"
    rf"([^/?#@:{_S}]+)"
    rf"(/[^?#{_S}]*)?"
    rf"(?:\?([^#{_S}]*))?"
    rf"(?:#[^{_S}]*)?"
)


@dataclass(frozen=True)
class LiveVideo:
    """Where a live video is: `id` is the video's id on YouTube, the
    channel's name on Twitch."""

    platform: LiveVideoPlatform
    id: str


def _asked(query: str | None, name: str) -> str | None:
    for part in (query or "").split("&"):
        at = part.find("=")
        if at > 0 and part[:at] == name:
            return part[at + 1 :]
    return None


def _youtube_id(host: str, steps: list[str], query: str | None) -> str | None:
    if host == YOUTUBE_SHORT_HOST:
        return steps[0] if len(steps) == 1 else None
    if len(steps) == 1 and steps[0] == "watch":
        return _asked(query, "v")
    if len(steps) == 2 and steps[0] in ("live", "embed"):
        return steps[1]
    return None


def _units(text: str) -> int:
    """The length as JavaScript counts it."""
    return len(text.encode("utf-16-le", "surrogatepass")) // 2


def live_video_of(link: str) -> LiveVideo | None:
    """The video a pasted link is about, or None when it is not a link to a
    video of YouTube or to a channel of Twitch.

    Only `youtube.com`, `youtu.be` and `twitch.tv` (with «www.» or «m.»):
    every other host is refused, as is a link with a user or a port in it.
    The id must look like one (YOUTUBE_VIDEO_ID, TWITCH_CHANNEL), so that
    nothing of the link but letters, digits, «-» and «_» is ever kept. A
    channel of YouTube («/@name/live») is not taken: the player wants the
    video's own link."""
    text = link.strip(_SPACE)
    if len(text) == 0 or _units(text) > MAX_LINK_LENGTH:
        return None
    found = _LINK.fullmatch(text)
    if found is None:
        return None
    host = found.group(1).lower()
    steps = [step for step in (found.group(2) or "").split("/") if step]
    if host in YOUTUBE_HOSTS or host == YOUTUBE_SHORT_HOST:
        video_id = _youtube_id(host, steps, found.group(3))
        if video_id is not None and YOUTUBE_VIDEO_ID.fullmatch(video_id):
            return LiveVideo("youtube", video_id)
        return None
    if host in TWITCH_HOSTS and len(steps) == 1:
        channel = steps[0].lower()
        if TWITCH_CHANNEL.fullmatch(channel) and channel not in TWITCH_NOT_CHANNELS:
            return LiveVideo("twitch", channel)
    return None


def is_live_video(platform: str, video_id: str) -> bool:
    """Whether the two are a video as live_video_of gives it."""
    if platform == "youtube":
        return YOUTUBE_VIDEO_ID.fullmatch(video_id) is not None
    if platform == "twitch":
        return TWITCH_CHANNEL.fullmatch(video_id) is not None
    return False


def live_video_url(video: LiveVideo) -> str | None:
    """The video's page on its own platform, built from the id, never the
    pasted link; None when the id is not one."""
    if not is_live_video(video.platform, video.id):
        return None
    if video.platform == "youtube":
        return f"https://www.youtube.com/watch?v={video.id}"
    return f"https://www.twitch.tv/{video.id}"
