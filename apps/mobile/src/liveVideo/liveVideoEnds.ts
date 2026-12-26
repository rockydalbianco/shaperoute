import type { LiveApiOptions } from "../liveShare/liveShareApi";
import { keptDocument, type KeptValue } from "../storage/keptValue";
import { removeLiveVideo } from "./liveVideoApi";

/**
 * The video goes when the activity ends (TASK-667 part B). A live that is
 * «finished» is seen for an hour more, and the server gives its video in
 * that hour too; its owner has no «Remove video» left by then, and a
 * broadcast forgotten on would go on showing where they are. So the phone
 * takes the video off as it tells the end, before «finished» goes.
 *
 * The phone writes down the lives it sent a link for, as the link leaves:
 * the answer may be lost with the video on. Only those are asked about, so
 * a live without a video costs no request. Without network the end waits,
 * with the live's own, in the hands of who tells it (`liveSharer.ts`, then
 * `useLiveEnds.ts`).
 *
 * Ids of lives only: never a link, a position or an account.
 */

export const LIVE_VIDEO_ENDS_FILE = "live-video-ends.json";
/** Past it the oldest go: a live lasts a day. */
export const MAX_LIVE_VIDEO_ENDS = 10;

let kept: KeptValue | null = null;

function file(): KeptValue {
  kept ??= keptDocument(LIVE_VIDEO_ENDS_FILE);
  return kept;
}

function ids(store: KeptValue): string[] {
  try {
    const value: unknown = store.load();
    return Array.isArray(value)
      ? value.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

function write(store: KeptValue, next: string[]): void {
  try {
    store.save(next);
  } catch {
    // A phone that cannot write: the video is hidden by who watches too.
  }
}

/** A link is about to leave for this live: it may have a video from now. */
export function videoMayBeOn(shareId: string, store: KeptValue = file()): void {
  const others = ids(store).filter((id) => id !== shareId);
  write(store, [...others, shareId].slice(-MAX_LIVE_VIDEO_ENDS));
}

/** The server said the video is off, or the live is over. */
export function videoIsOff(shareId: string, store: KeptValue = file()): void {
  const before = ids(store);
  const next = before.filter((id) => id !== shareId);
  if (next.length !== before.length) {
    write(store, next);
  }
}

/** Whether this phone sent a link for this live and heard of no removal. */
export function videoToRemove(shareId: string, store: KeptValue = file()): boolean {
  return ids(store).includes(shareId);
}

/**
 * Takes the video of a live that ends off the server. «done»: off, never
 * there, or nothing more this phone can do (the live is over, the session
 * too); «later»: no answer, or the server in trouble: the end waits and
 * this is asked again with it.
 */
export async function removeVideoAtEnd(
  api: LiveApiOptions,
  shareId: string,
  store: KeptValue = file(),
): Promise<"done" | "later"> {
  if (!videoToRemove(shareId, store)) {
    return "done";
  }
  const answer = await removeLiveVideo(api, shareId);
  if (
    answer.kind === "offline" ||
    answer.kind === "failed" ||
    answer.kind === "too_many"
  ) {
    return "later";
  }
  if (answer.kind === "ok" || answer.kind === "ended") {
    videoIsOff(shareId, store);
  }
  return "done";
}
