import { sessionEnded } from "../account/messages";
import {
  choiceFrom,
  type DrawingChoice,
  isChosen,
  isSeen,
  sameChoice,
  saveDrawing,
} from "../api/drawings";
import { isRecord } from "../api/guards";
import { type NotNow, notNow } from "../api/notNow";
import { sendEntry } from "../contest/sendEntry";
import { tiePlannedPost } from "../liveShare/plannedPost";
import { keptList } from "../storage/keptList";
import { nextTurn } from "./drawingCounts";
import { syncOrder } from "./drawingOrder";
import { type Synced, syncPhotos } from "./drawingPhotos";

/**
 * The choices for the drawings still to reach the API (TASK-117, TASK-208),
 * in a file of the app's documents, like the runs still to go to Strava
 * (strava/stravaOutbox.ts): a run saved with something chosen joins it
 * once the API has the run; a choice made on a run of «My activities»
 * without a network joins it at once. Only the latest choice for a run
 * waits: it is the choice whole, and sending it again changes nothing.
 * After the choice go the run's photos (drawingPhotos.ts), while others
 * see the drawing, then its entry in a monthly challenge (TASK-343 part B).
 */

export const DRAWING_OUTBOX_FILE = "drawings-outbox.json";
/** As many as the runs that can wait for the API. */
export const MAX_DRAWINGS_WAITING = 20;

export type DrawingWaiting = DrawingChoice & {
  /** The id of the account the run belongs to (User.id). */
  owner: number;
  /** The run's key in «My activities». */
  key: string;
};

/** The drawing as the API answered: null, one with no id yet. */
type Taken = { id: string | null };

/** A choice in the file. With `taken` the API has it, and only its photos,
 * their order or its entry are left: it is not sent again, or it would undo
 * a change made since on another phone (TASK-705). */
type DrawingKept = DrawingWaiting & { taken?: Taken };

function isTaken(value: unknown): value is Taken {
  return isRecord(value) && (value.id === null || typeof value.id === "string");
}

/** An item of the file; a choice of before TASK-208 is made whole. */
function drawingKeptFrom(value: unknown): DrawingKept | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Record<string, unknown>;
  const choice = choiceFrom(item);
  if (
    choice === null ||
    typeof item.owner !== "number" ||
    typeof item.key !== "string"
  ) {
    return null;
  }
  return {
    owner: item.owner,
    key: item.key,
    ...choice,
    ...(isTaken(item.taken) ? { taken: { id: item.taken.id } } : {}),
  };
}

function isDrawingKept(value: unknown): value is DrawingKept {
  return drawingKeptFrom(value) !== null;
}

// Written so that a write cut short loses nothing that waited (TASK-252).
const kept = keptList(DRAWING_OUTBOX_FILE, isDrawingKept);

function loadKept(): DrawingKept[] {
  return kept
    .load()
    .map(drawingKeptFrom)
    .filter((item): item is DrawingKept => item !== null);
}

/** The choices in the file, the oldest first; none when it cannot be read. */
export function loadDrawingOutbox(): DrawingWaiting[] {
  return loadKept().map(({ taken: _taken, ...choice }) => choice);
}

function saveDrawingOutbox(list: DrawingKept[]): boolean {
  return kept.save(list);
}

function sameRun(a: DrawingWaiting, owner: number, key: string): boolean {
  return a.owner === owner && a.key === key;
}

/** Adds `choice` in place of any earlier one for its run; false when the
 * file could not be written. `taken` when the API has it already, and what
 * goes after it is left. */
export function keepForDrawing(choice: DrawingWaiting, taken?: Taken): boolean {
  const others = loadKept().filter((item) => !sameRun(item, choice.owner, choice.key));
  return saveDrawingOutbox(
    [
      ...others,
      {
        owner: choice.owner,
        key: choice.key,
        title: choice.title,
        description: choice.description,
        activity: choice.activity,
        tags: choice.tags.map((tag) => ({
          public_id: tag.public_id,
          username: tag.username,
        })),
        visibility: choice.visibility,
        ...(choice.entry === undefined ? {} : { entry: choice.entry }),
        ...(taken === undefined ? {} : { taken }),
      },
    ].slice(-MAX_DRAWINGS_WAITING),
  );
}

/** The choice for the run `key` of `owner` still waiting; null when none. */
export function waitingDrawing(owner: number, key: string): DrawingWaiting | null {
  return loadDrawingOutbox().find((item) => sameRun(item, owner, key)) ?? null;
}

/** Takes `choice` out of the file, unless a newer one took its place. */
export function dropForDrawing(choice: DrawingWaiting): void {
  const list = loadKept();
  const next = list.filter(
    (item) => !(sameRun(item, choice.owner, choice.key) && sameChoice(item, choice)),
  );
  if (next.length !== list.length) {
    saveDrawingOutbox(next);
  }
}

/** Takes whatever waits for the run `key` of `owner` out of the file: the
 * API has answered a later choice, and an older one sent after it would
 * undo it (TASK-252). */
export function forgetForDrawing(owner: number, key: string): void {
  const list = loadKept();
  const next = list.filter((item) => !sameRun(item, owner, key));
  if (next.length !== list.length) {
    saveDrawingOutbox(next);
  }
}

/** Takes every choice of `owner` out of the file: the account is deleted
 * (TASK-252). */
export function forgetDrawingsOf(owner: number): void {
  const list = loadKept();
  const next = list.filter((item) => item.owner !== owner);
  if (next.length !== list.length) {
    saveDrawingOutbox(next);
  }
}

type Listener = () => void;
const listeners = new Set<Listener>();

/**
 * Called once the API has taken a drawing others see (TASK-679), new or
 * changed: chosen now (`DrawingsDoor.choose`, which tells of one hidden from
 * them too) or sent from the file, as a run saved at its end is. «Feed» then
 * reads again, as after a post of photos (`onPhotoPostsSent`). Returns the
 * way to stop.
 */
export function onDrawingsPublished(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// The turn of the last one told, for a «Feed» not built then: a run at its
// end has the screen for itself.
let lastPublished = 0;

/** Tells who listens to `onDrawingsPublished`. */
export function tellDrawingsPublished(): void {
  lastPublished = nextTurn();
  for (const listener of [...listeners]) {
    listener();
  }
}

/** Whether a drawing was told after `turn` (drawingCounts.ts): a page of
 * «Feed» asked then may not have it. */
export function publishedSince(turn: number): boolean {
  return lastPublished > turn;
}

type Options = { fetchFn?: typeof fetch; key?: string | null };

/**
 * Sends the choices of `owner` that wait: first those that hide a run from the
 * others, which no photo of another is to hold (TASK-705), then the oldest
 * first, each followed by the photos of its run (drawingPhotos.ts). With no
 * network, or the API silent or busy, they wait on; an answer that is not a
 * «no» for one alone (notNow.ts) leaves that one, and the next go. A choice
 * whose photos still wait stays too, and one whose entry in a monthly challenge
 * could not go yet: marked as taken, it is not sent again before them. A choice
 * the API refuses leaves the file: sending it again would change nothing; so
 * does an entry refused, the drawing stays published. A run too short to
 * publish keeps the rest of its choice, for its owner only (ADR-0159, point 4).
 * "session_ended" when the token opens no session any more. A round in which
 * the API took a drawing others see is told once, at its end
 * (`onDrawingsPublished`); one left in the file for its photos is not told
 * again until they have gone.
 */
export async function sendWaitingDrawings(
  baseUrl: string,
  token: string,
  owner: number,
  options: Options = {},
): Promise<"done" | "session_ended"> {
  let published = false;
  const round = await sendRound(baseUrl, token, owner, options, () => {
    published = true;
  });
  if (published && round === "done") {
    tellDrawingsPublished();
  }
  return round;
}

/** Marks `choice` in the file as taken by the API, unless a newer one took
 * its place. */
function markTaken(choice: DrawingWaiting, taken: Taken): void {
  saveDrawingOutbox(
    loadKept().map((item) =>
      sameRun(item, choice.owner, choice.key) && sameChoice(item, choice)
        ? { ...item, taken }
        : item,
    ),
  );
}

/** The round; `onSeen` for each drawing others see that the API took, and
 * again once what it waited for is there too. */
async function sendRound(
  baseUrl: string,
  token: string,
  owner: number,
  options: Options,
  onSeen: () => void,
): Promise<"done" | "session_ended"> {
  const mine = loadKept()
    .filter((item) => item.owner === owner)
    .sort((a, b) => Number(isSeen(a.visibility)) - Number(isSeen(b.visibility)));
  for (const { taken: before, ...choice } of mine) {
    const sent =
      before === undefined
        ? await sendChoice(baseUrl, token, choice, options)
        : { kind: "taken" as const, taken: before };
    if (sent.kind === "session_ended") {
      return "session_ended";
    }
    if (sent.kind === "all_wait") {
      break;
    }
    if (sent.kind === "this_waits") {
      continue;
    }
    if (sent.kind === "taken") {
      if (before === undefined && isSeen(choice.visibility)) {
        onSeen();
      }
      const rest = await sendRest(baseUrl, token, sent.taken, choice, options);
      if (rest === "session_ended") {
        return "session_ended";
      }
      if (rest === "waits") {
        break;
      }
      // Hidden, or its run deleted, from another phone since: nothing of it is
      // left to do, and its photos stay here as with «Only me».
      if (rest === "this_waits" || (rest === "not_seen" && before === undefined)) {
        continue;
      }
      if (rest === "done" && before !== undefined) {
        // What it waited for is there too now.
        onSeen();
      }
    }
    dropForDrawing(choice);
  }
  return "done";
}

type ChoiceSent =
  /** The API has it, now marked so in the file. */
  | { kind: "taken"; taken: Taken }
  /** Refused, or kept for its owner only: nothing goes after it. */
  | { kind: "let_go" }
  | { kind: NotNow | "session_ended" };

/** Sends a choice whole. */
async function sendChoice(
  baseUrl: string,
  token: string,
  choice: DrawingWaiting,
  options: Options,
): Promise<ChoiceSent> {
  const outcome = await saveDrawing(baseUrl, token, choice.key, choice, options);
  if (outcome.kind === "ok") {
    const taken = { id: outcome.value.id };
    markTaken(choice, taken);
    // A planned live that was to become this post (TASK-468 part B2b2).
    void tiePlannedPost(
      { baseUrl, token, ...options },
      outcome.value.id,
      isSeen(choice.visibility),
    );
    return { kind: "taken", taken };
  }
  if (sessionEnded(outcome)) {
    return { kind: "session_ended" };
  }
  const waits = notNow(outcome);
  if (waits !== null) {
    return { kind: waits };
  }
  if (
    outcome.kind === "api_error" &&
    outcome.code === "invalid_request" &&
    isSeen(choice.visibility) &&
    isChosen({ ...choice, visibility: "only_me" })
  ) {
    const own = await saveDrawing(
      baseUrl,
      token,
      choice.key,
      { ...choice, visibility: "only_me" },
      options,
    );
    if (sessionEnded(own)) {
      return { kind: "session_ended" };
    }
    const ownWaits = notNow(own);
    if (ownWaits !== null) {
      return { kind: ownWaits };
    }
  }
  return { kind: "let_go" };
}

/** What goes after a choice the API has: the photos of its run, where the
 * map stands among them (TASK-348), its entry in a monthly challenge. */
async function sendRest(
  baseUrl: string,
  token: string,
  taken: Taken,
  choice: DrawingWaiting,
  options: Options,
): Promise<Synced> {
  const { owner, key, visibility } = choice;
  const photos = await syncPhotos(baseUrl, token, owner, key, visibility, options);
  if (photos !== "done") {
    return photos;
  }
  const order = await syncOrder(baseUrl, token, owner, key, visibility, options);
  if (order !== "done") {
    return order;
  }
  const entry = await sendEntry(baseUrl, token, taken.id, choice, options);
  if (entry.kind === "refused") {
    return entry.later === null
      ? "done"
      : entry.later === "all_wait"
        ? "waits"
        : "this_waits";
  }
  return entry.kind;
}
