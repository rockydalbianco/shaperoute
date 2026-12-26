import { isRecord } from "../api/guards";
import type { LiveApiOptions } from "../liveShare/liveShareApi";
import { keptDocument, type KeptValue } from "../storage/keptValue";
import { removeLiveVideo } from "./liveVideoApi";

/**
 * The video goes when the activity ends (TASK-667 part B). A live that is
 * «finished» is seen for an hour more; its owner has no «Remove video» left
 * by then, and a broadcast forgotten on would go on showing where they are.
 * So the phone takes the video off when the live ends, and also when the
 * app was closed in the middle of a live that nobody sends any more.
 *
 * The end of a live never waits for its video: «finished» goes as it always
 * did, and the removal is asked on its own, again later when no answer
 * came, by who tells the ends (`useLiveEnds.ts`).
 *
 * The phone writes down the lives it sent a link for, as the link leaves:
 * the answer may be lost with the video on. Only those are asked about, so
 * a live without a video costs no request.
 *
 * Ids of lives only: never a link, a position or an account. A removal
 * asked with another account signed in is answered «not here» and
 * forgotten: who watches hides the video of a live that ended all the same.
 */

export const LIVE_VIDEO_ENDS_FILE = "live-video-ends.json";
/** Past it the oldest go: a live lasts a day. */
export const MAX_LIVE_VIDEO_ENDS = 10;

/** A live that may have a video; `over` once its activity ended. */
type Line = { id: string; over: boolean };

let kept: KeptValue | null = null;

function file(): KeptValue {
  kept ??= keptDocument(LIVE_VIDEO_ENDS_FILE);
  return kept;
}

function isLine(value: unknown): value is Line {
  return (
    isRecord(value) && typeof value.id === "string" && typeof value.over === "boolean"
  );
}

function lines(store: KeptValue): Line[] {
  try {
    const value: unknown = store.load();
    return Array.isArray(value) ? value.filter(isLine) : [];
  } catch {
    return [];
  }
}

function write(store: KeptValue, next: Line[]): void {
  try {
    store.save(next);
  } catch {
    // A phone that cannot write: the video is hidden by who watches too.
  }
}

/** A link is about to leave for this live: it may have a video from now. */
export function videoMayBeOn(shareId: string, store: KeptValue = file()): void {
  const others = lines(store).filter((line) => line.id !== shareId);
  write(store, [...others, { id: shareId, over: false }].slice(-MAX_LIVE_VIDEO_ENDS));
}

/** The server said the video is off, or the live is over. */
export function videoIsOff(shareId: string, store: KeptValue = file()): void {
  const before = lines(store);
  const next = before.filter((line) => line.id !== shareId);
  if (next.length !== before.length) {
    write(store, next);
  }
}

/** Whether this phone sent a link for this live and heard of no removal. */
export function videoToRemove(shareId: string, store: KeptValue = file()): boolean {
  return lines(store).some((line) => line.id === shareId);
}

/** The activity of this live ended. True when it may have a video: it is
 * to take off, by `videosOver`. */
export function videoOver(shareId: string, store: KeptValue = file()): boolean {
  const before = lines(store);
  if (!before.some((line) => line.id === shareId)) {
    return false;
  }
  write(
    store,
    before.map((line) => (line.id === shareId ? { ...line, over: true } : line)),
  );
  return true;
}

/** The lives that ended and whose video the server may still have. */
export function videosOver(store: KeptValue = file()): string[] {
  return lines(store)
    .filter((line) => line.over)
    .map((line) => line.id);
}

/**
 * Takes the video of a live off the server. «done»: off, never there, or
 * nothing more this phone can do now (the live is over, the session too);
 * «later»: no answer, or the server in trouble: asked again.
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
