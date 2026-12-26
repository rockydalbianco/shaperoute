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
import {
  hasPlaceToEmpty,
  hasRestToSend,
  sendAllAgain,
  type Synced,
  syncPhotos,
} from "./drawingPhotos";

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
export type DrawingKept = DrawingWaiting & {
  taken?: Taken;
  /** Which one it is, of those kept for its run: one made again after another
   * is not the first, whose answer may still be on its way (TASK-705). */
  stamp?: number;
};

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
    ...(typeof item.stamp === "number" ? { stamp: item.stamp } : {}),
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
  return loadKept().map(({ taken: _taken, stamp: _stamp, ...choice }) => choice);
}

function saveDrawingOutbox(list: DrawingKept[]): boolean {
  return kept.save(list);
}

function sameRun(a: DrawingWaiting, owner: number, key: string): boolean {
  return a.owner === owner && a.key === key;
}

/** Whether `a` is `b`, not only a choice like it. */
function sameKept(a: DrawingKept, b: DrawingKept): boolean {
  return sameRun(a, b.owner, b.key) && a.stamp === b.stamp && sameChoice(a, b);
}

let lastStamp = 0;

/** A number later than any given, by the app before too. */
function nextStamp(): number {
  lastStamp = Math.max(lastStamp + 1, Date.now());
  return lastStamp;
}

/** Without one more than the phone holds: of those before the last, the
 * oldest the API has already, then the oldest for everyone. Only then one
 * the others see more of until it goes: a run narrowed to the followers, or
 * one with a photo to take off. Never one to hide a run (TASK-705). */
function withinLimit(list: DrawingKept[]): DrawingKept[] {
  if (list.length <= MAX_DRAWINGS_WAITING) {
    return list;
  }
  const before = list.slice(0, -1).filter((item) => isSeen(item.visibility));
  const calm = before.filter((item) => !hasPlaceToEmpty(item.owner, item.key));
  const drop =
    calm.find((item) => item.taken !== undefined) ??
    calm.find((item) => item.visibility === "everyone") ??
    before.find((item) => item.taken !== undefined) ??
    before[0];
  return drop === undefined ? list : withinLimit(list.filter((item) => item !== drop));
}

/** Adds `choice` in place of any earlier one for its run; false when the
 * file could not be written. `taken` when the API has it already, and what
 * goes after it is left. */
export function keepForDrawing(choice: DrawingWaiting, taken?: Taken): boolean {
  const others = loadKept().filter((item) => !sameRun(item, choice.owner, choice.key));
  return saveDrawingOutbox(
    withinLimit([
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
        stamp: nextStamp(),
      },
    ]),
  );
}

/** The choice for the run `key` of `owner` still waiting; null when none. */
export function waitingDrawing(owner: number, key: string): DrawingWaiting | null {
  return loadDrawingOutbox().find((item) => sameRun(item, owner, key)) ?? null;
}

/** The same with its mark: with `taken` the API has it, and only what goes
 * after it is left; another phone may have changed it since. */
export function keptDrawing(owner: number, key: string): DrawingKept | null {
  return loadKept().find((item) => sameRun(item, owner, key)) ?? null;
}

/** Takes `item` out of the file, unless a newer one took its place. */
export function dropForDrawing(item: DrawingKept): void {
  const list = loadKept();
  const next = list.filter((other) => !sameKept(other, item));
  if (next.length !== list.length) {
    saveDrawingOutbox(next);
  }
}

/** Keeps `choice` for what goes after it: with it in the file a round sends
 * that, should the app be closed first. `taken` when the API has it, or is not
 * to have it from here. Only with room for it; the item kept, or null. */
export function keepForRest(choice: DrawingWaiting, taken?: Taken): DrawingKept | null {
  const { owner, key } = choice;
  const list = loadKept();
  const hasRoom =
    list.length < MAX_DRAWINGS_WAITING ||
    list.some((item) => sameRun(item, owner, key));
  return isSeen(choice.visibility) &&
    hasRestToSend(owner, key) &&
    hasRoom &&
    keepForDrawing(choice, taken)
    ? keptDrawing(owner, key)
    : null;
}

/** The runs the form is sending now: a round beside it leaves them to it, or
 * their photos would go twice, and a choice the form is told is refused would
 * go again without its tag. */
const inForm = new Map<string, number>();

/** Says that the form sends the run, until the function returned is called. */
export function sendingFromForm(owner: number, key: string): () => void {
  const run = `${owner}/${key}`;
  inForm.set(run, (inForm.get(run) ?? 0) + 1);
  return () => {
    const left = (inForm.get(run) ?? 1) - 1;
    if (left === 0) {
      inForm.delete(run);
    } else {
      inForm.set(run, left);
    }
  };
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
 * others or narrow it, then the oldest first, each followed by the photos of
 * its run (drawingPhotos.ts). With no network, or the API silent or busy, they
 * wait on; an answer that is not a «no» for one alone (notNow.ts) leaves that
 * one, and the next go. A choice whose photos still wait stays too, and one
 * whose entry in a monthly challenge could not go yet: marked as taken, it is
 * not sent again before them. A choice the API refuses leaves the file: sending
 * it again would change nothing; so does an entry refused, the drawing stays
 * published. A run too short to publish keeps the rest of its choice, for its
 * owner only (ADR-0159, point 4), and one to hide is never let go
 * (`insteadOf`). "session_ended" when the token opens no session any more. A
 * round in which the API took a drawing others see is told once, at its end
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

/** Marks `sent` in the file as taken by the API, unless a newer one took its
 * place. */
function markTaken(sent: DrawingKept, taken: Taken): void {
  saveDrawingOutbox(
    loadKept().map((item) => (sameKept(item, sent) ? { ...item, taken } : item)),
  );
}

/** Whether `sent` is still the one in the file for its run. */
function isStillKept(sent: DrawingKept): boolean {
  return loadKept().some((item) => sameKept(item, sent));
}

/** What goes first: a run to hide, one to narrow to the followers, then a
 * photo to take off. The others see each until it has gone, and no upload of
 * another run is to hold it (TASK-705). One the API has already hides and
 * narrows nothing more. */
function turnOf(item: DrawingKept): number {
  if (item.taken === undefined && item.visibility !== "everyone") {
    return item.visibility === "only_me" ? 0 : 1;
  }
  return hasPlaceToEmpty(item.owner, item.key) ? 2 : LAST_TURN;
}
const LAST_TURN = 3;

/** The choices of one run a round sends: the last of them goes, and somebody
 * tapping without rest does not keep the round going for ever. */
const MAX_TRIES_OF_A_RUN = 6;

/** The round; `onSeen` for each drawing others see that the API took, and
 * again once what it waited for is there too. */
async function sendRound(
  baseUrl: string,
  token: string,
  owner: number,
  options: Options,
  onSeen: () => void,
): Promise<"done" | "session_ended"> {
  // What this round has tried of each run: its last choice, whether that was
  // to send what goes after it, and how many times.
  const tried = new Map<string, { sent: DrawingKept; rest: boolean; n: number }>();
  const isLeft = (item: DrawingKept): boolean => {
    if (inForm.has(`${owner}/${item.key}`)) {
      return false;
    }
    const last = tried.get(item.key);
    return (
      last === undefined ||
      (last.n < MAX_TRIES_OF_A_RUN &&
        (!sameKept(last.sent, item) || (!last.rest && item.taken !== undefined)))
    );
  };
  for (;;) {
    // Read again each time: a run hidden while another went is not to be
    // shown by what the file had before, and goes next if it waits here.
    const left = loadKept()
      .filter((item) => item.owner === owner && isLeft(item))
      .map((item) => ({ item, turn: turnOf(item) }))
      .sort((a, b) => a.turn - b.turn);
    const next = left[0]?.item;
    if (next === undefined) {
      return "done";
    }
    const { taken: before, ...choice } = next;
    // With others to hide, to narrow or with a photo to take off behind it,
    // its own photos wait for those.
    const rest =
      before !== undefined || !left.slice(1).some(({ turn }) => turn < LAST_TURN);
    tried.set(choice.key, {
      sent: choice,
      rest,
      n: (tried.get(choice.key)?.n ?? 0) + 1,
    });
    const sent =
      before === undefined
        ? await sendChoice(baseUrl, token, choice, options)
        : { kind: "taken" as const, taken: before };
    if (sent.kind === "session_ended") {
      return "session_ended";
    }
    if (sent.kind === "all_wait") {
      return "done";
    }
    if (sent.kind === "this_waits") {
      continue;
    }
    if (sent.kind === "taken") {
      if (before === undefined && isSeen(choice.visibility)) {
        onSeen();
      }
      if (!isStillKept(choice)) {
        // Chosen anew while it went: its photos follow the new one, those
        // taken off since too.
        continue;
      }
      if (!rest && isSeen(choice.visibility)) {
        continue;
      }
      const after = await sendRest(baseUrl, token, sent.taken, choice, options);
      if (after === "session_ended") {
        return "session_ended";
      }
      if (after === "waits") {
        return "done";
      }
      if (after === "not_seen") {
        sendAllAgain(owner, choice.key);
      }
      // Hidden, or its run deleted, from another phone since: nothing of it is
      // left to do, and its photos stay here.
      if (after === "this_waits" || (after === "not_seen" && before === undefined)) {
        continue;
      }
      if (
        after === "done" &&
        isSeen(choice.visibility) &&
        hasRestToSend(owner, choice.key)
      ) {
        // Put or taken off during the last call: the choice is to carry it.
        continue;
      }
      if (after === "done" && before !== undefined) {
        // What it waited for is there too now.
        onSeen();
      }
    }
    dropForDrawing(choice);
  }
}

type ChoiceSent =
  /** The API has it, now marked so in the file. */
  | { kind: "taken"; taken: Taken }
  /** Refused, or kept for its owner only: nothing goes after it. */
  | { kind: "let_go" }
  | { kind: NotNow | "session_ended" };

/** What to send, in turn, for a choice the API will not take as it is
 * (422). First the same without the tags, as one may be of an account since
 * deleted: a run narrowed to the followers would stay open to everyone. Then
 * one others were to see, a run too short to publish, keeps the rest for its
 * owner only; and one to hide its run goes all the same, without its texts. */
function insteadOf(choice: DrawingWaiting): DrawingWaiting[] {
  const tagged = choice.tags.length > 0;
  const untagged = tagged ? [{ ...choice, tags: [] }] : [];
  if (isSeen(choice.visibility)) {
    const own = { ...choice, visibility: "only_me" as const };
    const rest = tagged ? [own, { ...own, tags: [] }] : [own];
    return [...untagged, ...rest.filter(isChosen)];
  }
  return [
    ...untagged,
    ...(choice.title !== null || choice.description !== null
      ? [{ ...choice, tags: [], title: null, description: null }]
      : []),
  ];
}

/** Sends a choice whole, or what of it the API takes. */
async function sendChoice(
  baseUrl: string,
  token: string,
  choice: DrawingKept,
  options: Options,
): Promise<ChoiceSent> {
  if (!isSeen(choice.visibility)) {
    // Whatever its answer, the API may take it.
    sendAllAgain(choice.owner, choice.key);
  }
  for (const one of [choice, ...insteadOf(choice)]) {
    const outcome = await saveDrawing(baseUrl, token, one.key, one, options);
    if (outcome.kind === "ok") {
      if (one.visibility !== choice.visibility) {
        return { kind: "let_go" };
      }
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
    if (outcome.kind !== "api_error" || outcome.code !== "invalid_request") {
      return { kind: "let_go" };
    }
    if (!isStillKept(choice)) {
      // Chosen anew while it was refused: the new one goes, not a part of it.
      return { kind: "let_go" };
    }
  }
  // Refused every way: one to hide its run is never let go.
  return { kind: isSeen(choice.visibility) ? "let_go" : "this_waits" };
}

/** What goes after a choice the API has: the photos of its run, where the
 * map stands among them (TASK-348), its entry in a monthly challenge. */
async function sendRest(
  baseUrl: string,
  token: string,
  taken: Taken,
  choice: DrawingKept,
  options: Options,
): Promise<Synced> {
  const { owner, key, visibility } = choice;
  const isCurrent = () => isStillKept(choice);
  const photos = await syncPhotos(
    baseUrl,
    token,
    owner,
    key,
    visibility,
    options,
    isCurrent,
  );
  if (photos !== "done") {
    return photos;
  }
  const order = await syncOrder(
    baseUrl,
    token,
    owner,
    key,
    visibility,
    options,
    isCurrent,
  );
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
