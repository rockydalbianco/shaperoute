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

/**
 * How a request about the video ended, as the owner's sheet says it. The
 * share's own answers put 401, 404 and 410 together («ended»): here they
 * are told apart, because a video believed off while it is still shown
 * tells where somebody is.
 */
export type VideoAnswer<T> =
  | { kind: "ok"; value: T }
  /** 401: the session is over; nothing was changed. */
  | { kind: "signed_out" }
  /** 404 or 410: the share is over, or not this account's. */
  | { kind: "ended" }
  /** 422: a link the server does not take, or the word still missing. */
  | { kind: "rejected" }
  /** 429: too many changes in a minute. */
  | { kind: "too_many" }
  /** No answer came: nobody knows whether the server took it. */
  | { kind: "offline" }
  /** A 5xx, or an answer that cannot be read. */
  | { kind: "failed" };

function path(shareId: string): string {
  return `/me/live-shares/${encodeURIComponent(shareId)}/video`;
}

/** `send`, with the status kept: what its «ended» and «retry» hide. */
async function ask<T>(
  options: LiveApiOptions,
  method: "GET" | "PUT" | "DELETE",
  shareId: string,
  body: unknown,
  timeoutMs: number,
  accept: (answer: unknown) => answer is T,
): Promise<VideoAnswer<T>> {
  // In an object: it is written from inside the fetch.
  const seen: { status: number | null } = { status: null };
  const fetchFn = options.fetchFn ?? fetch;
  const told: typeof fetch = async (input, init) => {
    const response = await fetchFn(input, init);
    seen.status = response.status;
    return response;
  };
  const answer: LiveAnswer<T> = await send(
    { ...options, fetchFn: told },
    method,
    path(shareId),
    body,
    timeoutMs,
    accept,
  );
  if (answer.kind === "ok") {
    return answer;
  }
  const { status } = seen;
  if (status === null) {
    return { kind: "offline" };
  }
  if (status === 401) {
    return { kind: "signed_out" };
  }
  if (status === 429) {
    return { kind: "too_many" };
  }
  if (answer.kind === "ended") {
    return { kind: "ended" };
  }
  return answer.kind === "rejected" ? { kind: "rejected" } : { kind: "failed" };
}

/** GET /me/live-shares/{id}/video: the video on now, and whether the
 * account has said «I am 18 or older». */
export function fetchLiveVideo(
  options: LiveApiOptions,
  shareId: string,
): Promise<VideoAnswer<LiveVideoState>> {
  return ask(options, "GET", shareId, undefined, UPDATE_TIMEOUT_MS, isVideoState);
}

/** PUT /me/live-shares/{id}/video: the pasted link; `adult` when «I am 18
 * or older» is said now. */
export function putLiveVideo(
  options: LiveApiOptions,
  shareId: string,
  url: string,
  adult: boolean,
): Promise<VideoAnswer<LiveVideoState>> {
  const body: LiveVideoRequest = adult ? { url, adult: true } : { url };
  return ask(options, "PUT", shareId, body, CREATE_TIMEOUT_MS, isVideoState);
}

/** DELETE /me/live-shares/{id}/video: the video off the share. Only «ok»
 * is a video taken off. */
export function removeLiveVideo(
  options: LiveApiOptions,
  shareId: string,
): Promise<VideoAnswer<null>> {
  return ask(options, "DELETE", shareId, undefined, UPDATE_TIMEOUT_MS, isNothing);
}
