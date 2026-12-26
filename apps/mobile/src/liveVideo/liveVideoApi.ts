import type {
  LiveShareVideo,
  LiveVideoRequest,
  LiveVideoState,
} from "@shaperoute/shared-types";

import { isRecord } from "../api/guards";
import {
  CREATE_TIMEOUT_MS,
  type LiveAnswer,
  type LiveApiOptions,
  send,
  UPDATE_TIMEOUT_MS,
} from "../liveShare/liveShareApi";
import { type LiveVideo, TWITCH_CHANNEL, YOUTUBE_VIDEO_ID } from "./liveVideoLink";

/**
 * The video of a live share on the API (TASK-667 part B, ADR-0486;
 * docs/API.md «Il video di una live»): what the owner's sheet reads, the
 * link it sends and the video taken off. The server reads the link again
 * with the same rules (`liveVideoOf`, the shared cases) and keeps only the
 * platform and the id.
 */

/** A video as the API gives it, as the player takes it: null for anything
 * that is not a platform and an id of its shape, so nothing else ever
 * reaches the player's page. */
export function videoFrom(value: unknown): LiveVideo | null {
  if (!isRecord(value) || typeof value.id !== "string") {
    return null;
  }
  if (value.platform === "youtube" && YOUTUBE_VIDEO_ID.test(value.id)) {
    return { platform: "youtube", videoId: value.id };
  }
  if (value.platform === "twitch" && TWITCH_CHANNEL.test(value.id)) {
    return { platform: "twitch", channel: value.id };
  }
  return null;
}

function isVideo(value: unknown): value is LiveShareVideo {
  return videoFrom(value) !== null;
}

export function isVideoState(value: unknown): value is LiveVideoState {
  return (
    isRecord(value) &&
    typeof value.adult_confirmed === "boolean" &&
    (value.video === null || isVideo(value.video))
  );
}

function isNothing(value: unknown): value is null {
  return value === null;
}

function path(shareId: string): string {
  return `/me/live-shares/${encodeURIComponent(shareId)}/video`;
}

/** GET /me/live-shares/{id}/video: the video on now, and whether the
 * account has said «I am 18 or older». */
export function fetchLiveVideo(
  options: LiveApiOptions,
  shareId: string,
): Promise<LiveAnswer<LiveVideoState>> {
  return send(
    options,
    "GET",
    path(shareId),
    undefined,
    UPDATE_TIMEOUT_MS,
    isVideoState,
  );
}

/** PUT /me/live-shares/{id}/video: the pasted link; `adult` when «I am 18
 * or older» is said now. «rejected» (422): a link the server does not
 * take, or the word still missing. */
export function putLiveVideo(
  options: LiveApiOptions,
  shareId: string,
  url: string,
  adult: boolean,
): Promise<LiveAnswer<LiveVideoState>> {
  const body: LiveVideoRequest = adult ? { url, adult: true } : { url };
  return send(options, "PUT", path(shareId), body, CREATE_TIMEOUT_MS, isVideoState);
}

/** DELETE /me/live-shares/{id}/video: the video off the share. */
export function removeLiveVideo(
  options: LiveApiOptions,
  shareId: string,
): Promise<LiveAnswer<null>> {
  return send(
    options,
    "DELETE",
    path(shareId),
    undefined,
    UPDATE_TIMEOUT_MS,
    isNothing,
  );
}
