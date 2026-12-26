import type {
  Drawing,
  DrawingDetail,
  DrawingPhoto,
  DrawingsPage,
  MyDrawing,
  ResortSnow,
  SkiDay,
  SkiDayNotes,
  SkiDayRequest,
  SkiEveningsBoard,
  SkiNames,
  SkiResort,
  SkiResortBoard,
  SkiResortLines,
  SkiResortMine,
  SkiSeason,
  SkiSeasonDays,
  Visibility,
} from "@shaperoute/shared-types";
import { DRAWING_PHOTO_PLACES } from "@shaperoute/shared-types";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";

import { sessionEnded } from "../account/messages";
import type { Account } from "../account/useAccount";
import type { AccountOutcome } from "../api/accounts";
import { apiKey } from "../api/apiUrl";
import {
  choiceOf as choiceOfDrawing,
  type DrawingChoice,
  drawingPhotoSource,
  drawingProblem,
  drawingThumbSource,
  fetchDrawing,
  fetchMyDrawing,
  fetchMyDrawings,
  fetchUserDrawings,
  isSeen,
  saveDrawing,
} from "../api/drawings";
import { notNow } from "../api/notNow";
import {
  fetchFollowedResorts,
  fetchResortPosts,
  followResort,
  type ResortPostsPage,
} from "../api/resortFollows";
import {
  fetchResortSnow,
  fetchSkiDay,
  keepSkiDay,
  type SkiDaySent,
  sentOf,
} from "../api/skiDays";
import {
  fetchSkiEveningsBoard,
  notesSentOf,
  shareSkiNotes,
  unshareSkiNotes,
} from "../api/skiEveningsBoard";
import { fetchSkiNames } from "../api/skiNames";
import {
  fetchSkiResortBoard,
  fetchSkiResortLines,
  fetchSkiResortMine,
} from "../api/skiResortMine";
import { fetchSkiSeason } from "../api/skiSeason";
import { fetchSkiSeasonDays } from "../api/skiSeasonDays";
import { themedOf } from "../contest/contestApi";
import { enteredIn, keptContest } from "../contest/contestKept";
import { sendEntry } from "../contest/sendEntry";
import { t } from "../i18n";
import { keepOrder, orderOnPhone, syncOrder } from "./drawingOrder";
import {
  type DrawingWaiting,
  dropForDrawing,
  forgetForDrawing,
  keptDrawing,
  keepForDrawing,
  keepForRest,
  sendingFromForm,
  tellDrawingsPublished,
  waitingDrawing,
} from "./drawingOutbox";
import {
  hasRestToSend,
  keepPhoto,
  loadDrawingPhotos,
  phonePhotoUri,
  photosOnPhone,
  removePhoto,
  sendAllAgain,
  syncPhotos,
} from "./drawingPhotos";

/** For «Feed» (TASK-679): a drawing chosen here, or left on the phone, is out. */
export { onDrawingsPublished } from "./drawingOutbox";

/** How many see a run: a choice with less than another hides or narrows it. */
function seenBy(visibility: Visibility): number {
  return { only_me: 0, followers: 1, everyone: 2 }[visibility];
}

/** The last choice made here for each run, whichever form made it: a form
 * closed while its choice goes and opened again makes another beside it. */
const turns = new Map<string, number>();

/** Makes the choice of now the latest of the run; says later if it still is. */
function takeTurn(owner: number, runKey: string): () => boolean {
  const run = `${owner}/${runKey}`;
  const turn = (turns.get(run) ?? 0) + 1;
  turns.set(run, turn);
  return () => turns.get(run) === turn;
}

/** What the owner chose for a run, as a run of «My activities» shows it. */
export type ChoiceShown =
  /** `waiting`: chosen on this phone, not on the API yet. `photos`: the
   * API's, for the places this phone has no photo of. */
  | {
      kind: "known";
      choice: DrawingChoice;
      waiting: boolean;
      photos: DrawingPhoto[];
      /** The API's order of the post (TASK-348); null or absent: never
       * ordered, or not known yet. */
      order?: string[] | null;
    }
  /** An API from before drawings: nothing to choose. */
  | { kind: "off" }
  | { kind: "failed"; problem: string };

/** What came of a choice. */
export type Chosen =
  /** `entryProblem`: the drawing was saved, its entry in a monthly challenge
   * was refused (TASK-343 part B). */
  | { kind: "saved"; drawing: MyDrawing; entryProblem?: string }
  /** No network: on the phone, it goes with the next one. */
  | { kind: "waiting" }
  | { kind: "failed"; problem: string };

/** A photo of a run as the form shows it: from this phone, or from the API. */
export type PhotoShown = {
  n: number;
  source: { uri: string; headers?: Record<string, string> };
  onPhone: boolean;
};

/**
 * The drawings of the account as the whole app reaches them (TASK-117,
 * ADR-0159; TASK-208): what was chosen for a run of «My activities» and
 * its photos, which of its runs others see, the drawings of a profile,
 * and the drawing opened from one, which the map shows.
 */
export type DrawingsDoor = {
  /** The keys of the account's runs others see; empty until the API says. */
  publicKeys: ReadonlySet<string>;
  /** The titles of the account's posts, by the run's key, for the runs that
   * have one (TASK-456): from the same answer as `publicKeys`. Without it
   * (a door of a test made before) no run has a title. */
  postTitles?: ReadonlyMap<string, string>;
  /** Asks the API which runs others see: «My activities» does when it shows. */
  refreshMine: () => void;
  /** What the owner chose for the run `key`; null with nobody signed in. */
  choiceOf: (key: string) => Promise<ChoiceShown | null>;
  /** Makes `choice` the run's, now or when there is a network, and the
   * run's photos the API's after it; null with nobody signed in. */
  choose: (key: string, choice: DrawingChoice) => Promise<Chosen | null>;
  /** The photos of the run `key` to show: this phone's, and `fromApi` for
   * the places it has none of (TASK-208). */
  photosOf: (key: string, fromApi: readonly DrawingPhoto[]) => PhotoShown[];
  /** Keeps `base64` as the photo `n` of the run `key` on this phone; false
   * when the phone refused. `choose` then sends it, while others see the run. */
  keepPhotoOf: (key: string, n: number, base64: string) => boolean;
  /** Takes the photo `n` of the run `key` off this phone; `onApi` when it is
   * one of the API's. `choose` then empties the place there. */
  removePhotoOf: (key: string, n: number, onApi: boolean) => void;
  /** The order of the post of the run `key`: this phone's, or `fromApi`
   * (TASK-348); null when none was chosen. */
  orderOf: (key: string, fromApi: readonly string[] | null) => readonly string[] | null;
  /** Keeps `order` for the run `key` on this phone; false when the phone
   * refused. `choose` then sends it, while others see the run. */
  keepOrderOf: (key: string, order: readonly string[]) => boolean;
  /** What an `Image` shows of a photo on the API; null with nobody signed in. */
  photoSource: (photo: DrawingPhoto) => PhotoShown["source"] | null;
  /** The same photo as its thumbnail, for a small square (TASK-557 part D);
   * null with nobody signed in. Without it, the photo itself. */
  thumbSource?: (photo: DrawingPhoto) => PhotoShown["source"] | null;
  /** A page of the drawings of a profile; null with nobody signed in. */
  pageOf: (
    publicId: string,
    cursor: string | null,
  ) => Promise<AccountOutcome<DrawingsPage> | null>;
  /** The drawing being fetched whole, by id; null when none. */
  opening: string | null;
  /** Why the last drawing asked for did not open; null when it did. */
  openProblem: string | null;
  /** Fetches the drawing whole and shows it on the map. */
  open: (drawing: Pick<Drawing, "id">) => void;
  /** The drawing on the map; null when none. */
  opened: DrawingDetail | null;
  /** From the map back to «Profile», where it was opened. */
  back: () => void;
  /** From the map elsewhere, «Profile» left closed: «Draw it near me»
   * goes to «Draw» (TASK-313). */
  leave: () => void;
  /** The lifts and pistes of a day of skiing (TASK-375 part D); null with
   * nobody signed in, or when the API did not give them. Without it (a
   * door of a test made before it) there are no names. */
  skiNamesOf?: (drawingId: string) => Promise<SkiNames | null>;
  /** The resort, snow and gear of a day of skiing (TASK-406 part D2); null
   * as skiNamesOf. Without it there are none. */
  skiDayOf?: (drawingId: string) => Promise<SkiDay | null>;
  /** Sends the skier's choices of a day saved (useSkiDayOutbox); "later"
   * with nobody signed in. Without it nothing is sent. */
  keepSkiDay?: (key: string, request: SkiDayRequest) => Promise<SkiDaySent>;
  /** The page of a ski resort (TASK-406 part D3): the members' snow of the
   * last 24 hours, the posts of the days skied there, and «Your resorts».
   * Null with nobody signed in, or when the API did not give them; without
   * them (a door of a test made before) the page shows none of it. */
  resortSnowOf?: (resortId: string) => Promise<ResortSnow | null>;
  resortPostsOf?: (
    resortId: string,
    cursor: string | null,
  ) => Promise<ResortPostsPage | null>;
  followedResortsOf?: () => Promise<SkiResort[] | null>;
  /** Follows the resort, or no more; false when it did not go. */
  followResortOf?: (resortId: string, on: boolean) => Promise<boolean>;
  /** The account's season of skiing between two days (TASK-429 part C);
   * null with nobody signed in, or when the API did not give it. Without
   * it (a door of a test made before) there is no season. */
  skiSeasonOf?: (from: string, to: string) => Promise<SkiSeason | null>;
  /** Every day of skiing between two days, published or not (TASK-549
   * part D); null as skiSeasonOf: «Days» then says they could not load. */
  skiDaysOf?: (from: string, to: string) => Promise<SkiSeasonDays | null>;
  /** The post of one's own day of skiing, whole, to open it from «Days»
   * (TASK-549 part D); null when it did not come. */
  skiDayDrawingOf?: (drawingId: string) => Promise<Drawing | null>;
  /** One's own days at a resort, its pistes and lifts done (TASK-549 part
   * F2); null with nobody signed in, or when the API did not give it. */
  skiResortMineOf?: (resortId: string) => Promise<SkiResortMine | null>;
  /** The resort's pistes and lifts, each said done or not, for its map
   * (TASK-549 part F3); null as skiResortMineOf. */
  skiResortLinesOf?: (resortId: string) => Promise<SkiResortLines | null>;
  /** The resort's leaderboard between two days (TASK-549 part F3); null as
   * skiResortMineOf. */
  skiResortBoardOf?: (
    resortId: string,
    from: string,
    to: string,
  ) => Promise<SkiResortBoard | null>;
  /** Shares a day's rating and après-ski, or no more (TASK-549 part G,
   * dayNotesStore's sendShares); "later" with nobody signed in. Without
   * them nothing is sent. */
  shareSkiNotesOf?: (key: string, notes: SkiDayNotes) => Promise<SkiDaySent>;
  unshareSkiNotesOf?: (key: string) => Promise<SkiDaySent>;
  /** The evenings' leaderboard between two days (TASK-549 part G); null as
   * skiResortMineOf. */
  skiEveningsBoardOf?: (from: string, to: string) => Promise<SkiEveningsBoard | null>;
};

const NO_KEYS: ReadonlySet<string> = new Set();
const NO_TITLES: ReadonlyMap<string, string> = new Map();

const NOTHING: DrawingsDoor = {
  publicKeys: NO_KEYS,
  refreshMine: () => {},
  choiceOf: async () => null,
  choose: async () => null,
  photosOf: () => [],
  keepPhotoOf: () => false,
  removePhotoOf: () => {},
  orderOf: (_key, fromApi) => fromApi,
  keepOrderOf: () => false,
  photoSource: () => null,
  thumbSource: () => null,
  pageOf: async () => null,
  opening: null,
  openProblem: null,
  open: () => {},
  opened: null,
  back: () => {},
  leave: () => {},
  skiNamesOf: async () => null,
  skiDayOf: async () => null,
  keepSkiDay: async () => "later",
  resortSnowOf: async () => null,
  resortPostsOf: async () => null,
  followedResortsOf: async () => null,
  followResortOf: async () => false,
  skiSeasonOf: async () => null,
  skiDaysOf: async () => null,
  skiDayDrawingOf: async () => null,
  skiResortMineOf: async () => null,
  skiResortLinesOf: async () => null,
  skiResortBoardOf: async () => null,
  shareSkiNotesOf: async () => "later",
  unshareSkiNotesOf: async () => "later",
  skiEveningsBoardOf: async () => null,
};

/** Without «Profile» around it (a test of one screen): no drawings. */
export const DrawingsContext = createContext<DrawingsDoor>(NOTHING);

// ── The drawing of the post open, asked once (TASK-501, O11) ─────────────

type DrawingAnswer = Promise<AccountOutcome<DrawingDetail>>;
type Asking = { fetchFn?: typeof fetch; key?: string | null };

/** GET /drawings/{id} of the post whose page is open, with how it was
 * asked: only the same asking reads it. */
type Shared = {
  baseUrl: string;
  token: string;
  id: string;
  fetchFn: typeof fetch | undefined;
  key: string | null;
  answer: DrawingAnswer;
  holders: number;
};

let shared: Shared | null = null;

function sameAsking(
  one: Shared,
  baseUrl: string,
  token: string,
  id: string,
  { fetchFn, key }: Asking,
): boolean {
  return (
    one.baseUrl === baseUrl &&
    one.token === token &&
    one.id === id &&
    one.fetchFn === fetchFn &&
    one.key === (key === undefined ? apiKey() : key)
  );
}

/**
 * The drawing `id` for the page of its post (TASK-501): the page's figures
 * (feed/usePostStats) and the map it opens (`open`) read this one answer,
 * asked once. Held while the page is open and let go when it closes; an
 * answer that is not the drawing is let go at once, so the map asks again.
 */
export function holdDrawing(
  baseUrl: string,
  token: string,
  id: string,
  asking: Asking = {},
): { answer: DrawingAnswer; release: () => void } {
  if (shared === null || !sameAsking(shared, baseUrl, token, id, asking)) {
    const key = asking.key === undefined ? apiKey() : asking.key;
    const one: Shared = {
      baseUrl,
      token,
      id,
      fetchFn: asking.fetchFn,
      key,
      answer: fetchDrawing(baseUrl, token, id, { fetchFn: asking.fetchFn, key }),
      holders: 0,
    };
    void one.answer.then((outcome) => {
      if (outcome.kind !== "ok" && shared === one) {
        shared = null;
      }
    });
    shared = one;
  }
  const held = shared;
  held.holders += 1;
  let released = false;
  return {
    answer: held.answer,
    release: () => {
      if (released) {
        return;
      }
      released = true;
      held.holders -= 1;
      if (held.holders <= 0 && shared === held) {
        shared = null;
      }
    },
  };
}

/** The answer a page holds for the drawing `id`, asked the same way; null
 * when no page holds it. */
function heldDrawing(
  baseUrl: string,
  token: string,
  id: string,
  asking: Asking,
): DrawingAnswer | null {
  return shared !== null && sameAsking(shared, baseUrl, token, id, asking)
    ? shared.answer
    : null;
}

export function useDrawingsDoor(): DrawingsDoor {
  return useContext(DrawingsContext);
}

type Doors = {
  /** A drawing is on the map: «Profile» gets out of its way. */
  onOpened: () => void;
  /** Back from the map: «Profile» again, as it was. */
  onBack: () => void;
  /** Off the map elsewhere: what «Profile» kept behind it is let go. */
  onLeave?: () => void;
};

type Options = { fetchFn?: typeof fetch; key?: string | null };

/** The public keys of one account, and the titles of its posts: another
 * token's are nobody's. */
type Held = {
  token: string;
  keys: ReadonlySet<string>;
  titles: ReadonlyMap<string, string>;
};

/** A post's title as a list shows it: null for none, or an empty one. */
function titleOf(title: string | null): string | null {
  return title === null || title.trim() === "" ? null : title;
}

/** The drawings of the account, for «Profile» to hand to the app. */
export function useDrawingsOf(
  baseUrl: string | null,
  account: Account,
  { onOpened, onBack, onLeave }: Doors,
  options: Options = {},
): DrawingsDoor {
  const { state, sessionEnded: endSession } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const owner = state.status === "signedIn" ? state.session.user.id : null;
  const publicId =
    state.status === "signedIn" ? (state.session.user.public_id ?? null) : null;
  const { fetchFn, key } = options;
  const [held, setHeld] = useState<Held | null>(null);

  /** Ends the session the API says is over; true when it did. */
  const ended = useCallback(
    (asking: string, outcome: AccountOutcome<unknown>) => {
      if (sessionEnded(outcome)) {
        endSession(asking);
        return true;
      }
      return false;
    },
    [endSession],
  );

  const refreshMine = useCallback(() => {
    if (token === null || baseUrl === null) {
      return;
    }
    void fetchMyDrawings(baseUrl, token, { fetchFn, key }).then((outcome) => {
      if (outcome.kind === "ok") {
        setHeld({
          token,
          keys: new Set(
            outcome.value
              .filter((d) => isSeen(choiceOfDrawing(d).visibility))
              .map((d) => d.key),
          ),
          titles: new Map(
            outcome.value.flatMap((d): [string, string][] => {
              const title = titleOf(d.title);
              return title === null ? [] : [[d.key, title]];
            }),
          ),
        });
      } else {
        ended(token, outcome);
      }
    });
  }, [baseUrl, ended, fetchFn, key, token]);

  /** The run `key` is seen by others, or not, and has this title, as
   * chosen. */
  const mark = useCallback(
    (of: string, runKey: string, on: boolean, title: string | null) => {
      setHeld((was) => {
        const mine = was !== null && was.token === of;
        const keys = new Set(mine ? was.keys : NO_KEYS);
        if (on) {
          keys.add(runKey);
        } else {
          keys.delete(runKey);
        }
        const titles = new Map(mine ? was.titles : NO_TITLES);
        const shown = titleOf(title);
        if (shown === null) {
          titles.delete(runKey);
        } else {
          titles.set(runKey, shown);
        }
        return { token: of, keys, titles };
      });
    },
    [],
  );

  // Whether others saw each run when its form asked for it (TASK-679): one
  // hidden from them leaves «Feed» too.
  const saw = useRef(new Map<string, boolean>());

  const choiceOf = useCallback(
    async (runKey: string): Promise<ChoiceShown | null> => {
      if (token === null || owner === null || baseUrl === null) {
        return null;
      }
      // What this phone chose and could not send yet is the choice.
      const waiting = waitingDrawing(owner, runKey);
      const taken = keptDrawing(owner, runKey)?.taken;
      const shownHere = (one: DrawingWaiting): ChoiceShown => {
        // The API may still show them the one before.
        saw.current.set(runKey, true);
        const { owner: _owner, key: _key, ...choice } = one;
        return { kind: "known", choice, waiting: true, photos: [] };
      };
      // One the API has, with a photo left to send, is asked: hidden since from
      // another phone, the form would show it to the others again (TASK-705).
      if (waiting !== null && taken === undefined) {
        return shownHere(waiting);
      }
      const outcome = await fetchMyDrawing(baseUrl, token, runKey, { fetchFn, key });
      if (waiting !== null && notNow(outcome) !== null && !sessionEnded(outcome)) {
        return shownHere(waiting);
      }
      if (outcome.kind === "ok") {
        saw.current.set(runKey, isSeen(choiceOfDrawing(outcome.value).visibility));
        // Entered in the monthly challenge: the switch of the form starts on.
        const kept = keptContest();
        const contest = kept === null ? null : themedOf(kept.contest);
        const entered =
          contest !== null &&
          outcome.value.id !== null &&
          enteredIn(kept, publicId).includes(outcome.value.id);
        return {
          kind: "known",
          choice: {
            ...choiceOfDrawing(outcome.value),
            ...(entered ? { entry: { contest: contest.id, entered: true } } : {}),
            // One still to go is the choice of this phone.
            ...(waiting?.entry === undefined ? {} : { entry: waiting.entry }),
          },
          waiting: false,
          photos: outcome.value.photos ?? [],
          order: outcome.value.order ?? null,
        };
      }
      if (ended(token, outcome)) {
        return { kind: "failed", problem: drawingProblem(outcome) ?? "" };
      }
      // An API from before drawings, or a run deleted from another phone.
      if (outcome.kind === "api_error" && outcome.code === "http_error") {
        return { kind: "off" };
      }
      return { kind: "failed", problem: drawingProblem(outcome) ?? "" };
    },
    [baseUrl, ended, fetchFn, key, owner, publicId, token],
  );

  const chooseNow = useCallback(
    async (runKey: string, choice: DrawingChoice): Promise<Chosen | null> => {
      if (token === null || owner === null || baseUrl === null) {
        return null;
      }
      const isLatest = takeTurn(owner, runKey);
      const mine = { owner, key: runKey, ...choice };
      // What waits for the run leaves its place before this one goes: a round,
      // or the app opened again, would send it after this one, and show again
      // a run hidden (TASK-705). Not with nothing there: the file may be full.
      const before = keptDrawing(owner, runKey);
      const inPlace = before !== null && keepForDrawing(mine);
      if (before === null) {
        // With nothing there, one with a photo to send or to take off: that
        // would be forgotten with the app closed now, and still seen.
        keepForRest(mine);
      }
      if (!isSeen(choice.visibility)) {
        // Whatever its answer, the API may take it and let the photos go.
        sendAllAgain(owner, runKey);
      }
      const outcome = await saveDrawing(baseUrl, token, runKey, choice, {
        fetchFn,
        key,
      });
      if (outcome.kind === "ok") {
        const kept = choiceOfDrawing(outcome.value);
        if (!isLatest()) {
          // Another was chosen since: the photos and the order are that one's
          // to send, as it finds them (TASK-705). It may not know of the entry.
          await sendEntry(baseUrl, token, outcome.value.id, choice, { fetchFn, key });
          return { kind: "saved", drawing: outcome.value };
        }
        // The API has this choice: an older one still waiting on the phone
        // would undo it when it is sent (TASK-252). With photos to go it stays
        // there as taken until they went: the app may be closed first.
        const left = {
          owner,
          key: runKey,
          ...kept,
          ...(choice.entry === undefined ? {} : { entry: choice.entry }),
        };
        const taken = { id: outcome.value.id };
        const resting = keepForRest(left, taken);
        if (resting === null) {
          forgetForDrawing(owner, runKey);
        }
        mark(token, runKey, isSeen(kept.visibility), kept.title);
        // Then the photos (TASK-208): those the phone has and the API has
        // not, while others see the run, and the places emptied here. A
        // photo that cannot go now goes with the next round of what waits.
        const emptied = new Set(
          loadDrawingPhotos()
            .filter(
              (item) => item.owner === owner && item.key === runKey && item.removed,
            )
            .map((item) => item.n),
        );
        const photos = await syncPhotos(
          baseUrl,
          token,
          owner,
          runKey,
          kept.visibility,
          {
            fetchFn,
            key,
          },
          isLatest,
        );
        // What of it cannot go now waits with the choice, which the API has.
        // Anything the file has for the run by then was chosen after: a run
        // hidden meanwhile is not to be shown again by this one.
        const keepLeft = () => {
          if (isLatest() && waitingDrawing(owner, runKey) === null) {
            keepForDrawing(left, taken);
          }
        };
        // Then where the map stands among them (TASK-348), once they went.
        const order =
          photos === "done"
            ? await syncOrder(
                baseUrl,
                token,
                owner,
                runKey,
                kept.visibility,
                { fetchFn, key },
                isLatest,
              )
            : photos;
        if (
          resting !== null &&
          (order === "not_seen" || (order === "done" && !hasRestToSend(owner, runKey)))
        ) {
          dropForDrawing(resting);
        }
        if (order === "not_seen") {
          sendAllAgain(owner, runKey);
        } else if (order !== "done") {
          // With the session over too: they go once signed in again.
          keepLeft();
        }
        if (order === "session_ended") {
          endSession(token);
        }
        // Others see it, or did until now: told with its photos gone, or
        // left to wait (TASK-679).
        const seen = isSeen(kept.visibility);
        if (order !== "session_ended" && (seen || saw.current.get(runKey) === true)) {
          tellDrawingsPublished();
        }
        if (isLatest()) {
          saw.current.set(runKey, seen);
        }
        // The answer came before the photos went: without the places
        // emptied since, which the API has let go or will.
        const drawing: MyDrawing = {
          ...outcome.value,
          photos: (outcome.value.photos ?? []).filter((photo) => !emptied.has(photo.n)),
        };
        // And its entry in a monthly challenge (TASK-343 part B), once the
        // drawing is there: one that cannot go now waits with the choice.
        const entry = await sendEntry(baseUrl, token, drawing.id, choice, {
          fetchFn,
          key,
        });
        if (entry.kind === "session_ended" || entry.kind === "waits") {
          keepLeft();
          if (entry.kind === "session_ended") {
            endSession(token);
          }
        } else if (entry.kind === "refused") {
          return { kind: "saved", drawing, entryProblem: entry.problem };
        }
        return { kind: "saved", drawing };
      }
      const failed: Chosen = {
        kind: "failed",
        problem: drawingProblem(outcome) ?? "",
      };
      const sessionOver = ended(token, outcome);
      if (!isLatest()) {
        // Another was chosen since: the file is that one's.
        return failed;
      }
      if (sessionOver) {
        // Told that it failed, the form goes back to the one before: so does
        // the file, but for one that fewer see, which goes at the next sign-in.
        if (before === null) {
          // What goes after it stays, as of one the API has: it shows the run
          // to nobody else.
          forgetForDrawing(owner, runKey);
          keepForRest(mine, { id: null });
        } else if (seenBy(choice.visibility) >= seenBy(before.visibility)) {
          keepForDrawing(before, before.taken);
        }
        return failed;
      }
      if (notNow(outcome) !== null) {
        // Not a «no»: one to hide the run is not to be lost for it.
        if (inPlace || keepForDrawing(mine)) {
          mark(token, runKey, isSeen(choice.visibility), choice.title);
          return { kind: "waiting" };
        }
      } else if (
        choice.visibility === "only_me" &&
        before?.visibility !== "only_me" &&
        outcome.kind === "api_error" &&
        outcome.code === "invalid_request"
      ) {
        // For its texts or a tag: the run is to be hidden all the same, and the
        // next round does so without them (drawingOutbox.ts, `insteadOf`).
        if (inPlace || keepForDrawing(mine)) {
          mark(token, runKey, false, choice.title);
          return { kind: "waiting" };
        }
      } else if (
        before !== null &&
        (before.taken !== undefined ||
          (before.visibility !== "everyone" &&
            seenBy(choice.visibility) >= seenBy(before.visibility)))
      ) {
        // Refused, for its title or a tag: the run is still to be hidden, or
        // narrowed. Not after one that fewer were to see: that would open it.
        // One the API has shows it to nobody else, and carries its photos.
        keepForDrawing(before, before.taken);
      } else {
        // Refused, and told so: the older choice does not go behind it, but a
        // photo taken off still does.
        forgetForDrawing(owner, runKey);
        keepForRest(mine, { id: null });
      }
      return failed;
    },
    [baseUrl, endSession, ended, fetchFn, key, mark, owner, token],
  );

  const choose = useCallback(
    async (runKey: string, choice: DrawingChoice): Promise<Chosen | null> => {
      if (owner === null) {
        return null;
      }
      const sent = sendingFromForm(owner, runKey);
      try {
        return await chooseNow(runKey, choice);
      } finally {
        sent();
      }
    },
    [chooseNow, owner],
  );

  const photoSource = useCallback(
    (photo: DrawingPhoto) =>
      token === null || baseUrl === null
        ? null
        : drawingPhotoSource(baseUrl, token, photo),
    [baseUrl, token],
  );

  const thumbSource = useCallback(
    (photo: DrawingPhoto) =>
      token === null || baseUrl === null
        ? null
        : drawingThumbSource(baseUrl, token, photo),
    [baseUrl, token],
  );

  const photosOf = useCallback(
    (runKey: string, fromApi: readonly DrawingPhoto[]): PhotoShown[] => {
      if (owner === null) {
        return [];
      }
      const onPhone = photosOnPhone(owner, runKey);
      // A place emptied here is empty, whatever the API still holds there.
      const removed = new Set(
        loadDrawingPhotos()
          .filter((item) => item.owner === owner && item.key === runKey && item.removed)
          .map((item) => item.n),
      );
      const shown: PhotoShown[] = [];
      // Every place the API keeps: a workout at the gym has one photo more
      // than a run (TASK-385 part D).
      for (let n = 1; n <= DRAWING_PHOTO_PLACES; n += 1) {
        const mine = onPhone.find((photo) => photo.n === n);
        if (mine !== undefined) {
          shown.push({ n, source: { uri: phonePhotoUri(mine.base64) }, onPhone: true });
          continue;
        }
        const theirs = fromApi.find((photo) => photo.n === n);
        const source = theirs === undefined ? null : photoSource(theirs);
        if (source !== null && !removed.has(n)) {
          shown.push({ n, source, onPhone: false });
        }
      }
      return shown;
    },
    [owner, photoSource],
  );

  const keepPhotoOf = useCallback(
    (runKey: string, n: number, base64: string) =>
      owner !== null && keepPhoto(owner, runKey, n, base64),
    [owner],
  );

  const removePhotoOf = useCallback(
    (runKey: string, n: number) => {
      if (owner !== null) {
        removePhoto(owner, runKey, n);
      }
    },
    [owner],
  );

  const orderOf = useCallback(
    (runKey: string, fromApi: readonly string[] | null) =>
      (owner === null ? null : orderOnPhone(owner, runKey)) ?? fromApi,
    [owner],
  );

  const keepOrderOf = useCallback(
    (runKey: string, order: readonly string[]) =>
      owner !== null && keepOrder(owner, runKey, order),
    [owner],
  );

  const pageOf = useCallback(
    async (publicId: string, cursor: string | null) => {
      if (token === null || baseUrl === null) {
        return null;
      }
      const outcome = await fetchUserDrawings(baseUrl, token, publicId, cursor, {
        fetchFn,
        key,
      });
      ended(token, outcome);
      return outcome;
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  const skiNamesOf = useCallback(
    async (drawingId: string) => {
      if (token === null || baseUrl === null) {
        return null;
      }
      const outcome = await fetchSkiNames(baseUrl, token, drawingId, { fetchFn, key });
      if (outcome.kind === "ok") {
        return outcome.value;
      }
      ended(token, outcome);
      return null;
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  const skiDayOf = useCallback(
    async (drawingId: string) => {
      if (token === null || baseUrl === null) {
        return null;
      }
      const outcome = await fetchSkiDay(baseUrl, token, drawingId, { fetchFn, key });
      if (outcome.kind === "ok") {
        return outcome.value;
      }
      ended(token, outcome);
      return null;
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  const skiSeasonOf = useCallback(
    async (from: string, to: string) => {
      if (token === null || baseUrl === null) {
        return null;
      }
      const outcome = await fetchSkiSeason(baseUrl, token, from, to, { fetchFn, key });
      if (outcome.kind === "ok") {
        return outcome.value;
      }
      ended(token, outcome);
      return null;
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  // TASK-549 part D: every day of the season, and the post of one to open.
  const skiDaysOf = useCallback(
    async (from: string, to: string) => {
      if (token === null || baseUrl === null) {
        return null;
      }
      const outcome = await fetchSkiSeasonDays(baseUrl, token, from, to, {
        fetchFn,
        key,
      });
      if (outcome.kind === "ok") {
        return outcome.value;
      }
      ended(token, outcome);
      return null;
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  const skiDayDrawingOf = useCallback(
    async (drawingId: string): Promise<Drawing | null> => {
      if (token === null || baseUrl === null) {
        return null;
      }
      const outcome = await fetchDrawing(baseUrl, token, drawingId, { fetchFn, key });
      if (outcome.kind !== "ok") {
        ended(token, outcome);
        return null;
      }
      // «Days» opens a Drawing: the whole track stands for its preview.
      return { ...outcome.value, track_preview: outcome.value.track };
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  // TASK-549 parts F2 and F3: one's own story at a resort.
  const skiResortMineOf = useCallback(
    async (resortId: string) => {
      if (token === null || baseUrl === null) {
        return null;
      }
      const outcome = await fetchSkiResortMine(baseUrl, token, resortId, {
        fetchFn,
        key,
      });
      if (outcome.kind === "ok") {
        return outcome.value;
      }
      ended(token, outcome);
      return null;
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  const skiResortLinesOf = useCallback(
    async (resortId: string) => {
      if (token === null || baseUrl === null) {
        return null;
      }
      const outcome = await fetchSkiResortLines(baseUrl, token, resortId, {
        fetchFn,
        key,
      });
      if (outcome.kind === "ok") {
        return outcome.value;
      }
      ended(token, outcome);
      return null;
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  const skiResortBoardOf = useCallback(
    async (resortId: string, from: string, to: string) => {
      if (token === null || baseUrl === null) {
        return null;
      }
      const outcome = await fetchSkiResortBoard(baseUrl, token, resortId, from, to, {
        fetchFn,
        key,
      });
      if (outcome.kind === "ok") {
        return outcome.value;
      }
      ended(token, outcome);
      return null;
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  // A day's rating and après-ski, shared (TASK-549 part G): as the day's
  // snow and gear, with the token.
  const shareSkiNotesOf = useCallback(
    async (runKey: string, notes: SkiDayNotes): Promise<SkiDaySent> => {
      if (token === null || baseUrl === null) {
        return "later";
      }
      const outcome = await shareSkiNotes(baseUrl, token, runKey, notes, {
        fetchFn,
        key,
      });
      return ended(token, outcome) ? "later" : notesSentOf(outcome);
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  const unshareSkiNotesOf = useCallback(
    async (runKey: string): Promise<SkiDaySent> => {
      if (token === null || baseUrl === null) {
        return "later";
      }
      const outcome = await unshareSkiNotes(baseUrl, token, runKey, { fetchFn, key });
      return ended(token, outcome) ? "later" : notesSentOf(outcome);
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  const skiEveningsBoardOf = useCallback(
    async (from: string, to: string) => {
      if (token === null || baseUrl === null) {
        return null;
      }
      const outcome = await fetchSkiEveningsBoard(baseUrl, token, from, to, {
        fetchFn,
        key,
      });
      if (outcome.kind === "ok") {
        return outcome.value;
      }
      ended(token, outcome);
      return null;
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  const keepSkiDayOf = useCallback(
    async (runKey: string, request: SkiDayRequest): Promise<SkiDaySent> => {
      if (token === null || baseUrl === null) {
        return "later";
      }
      const outcome = await keepSkiDay(baseUrl, token, runKey, request, {
        fetchFn,
        key,
      });
      return ended(token, outcome) ? "later" : sentOf(outcome);
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  // The page of a ski resort (TASK-406 part D3): read with the token, as
  // the names of a day of skiing.
  const resortSnowOf = useCallback(
    async (resortId: string) => {
      if (token === null || baseUrl === null) {
        return null;
      }
      const outcome = await fetchResortSnow(baseUrl, token, resortId, { fetchFn, key });
      if (outcome.kind === "ok") {
        return outcome.value;
      }
      ended(token, outcome);
      return null;
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  const resortPostsOf = useCallback(
    async (resortId: string, cursor: string | null) => {
      if (token === null || baseUrl === null) {
        return null;
      }
      const outcome = await fetchResortPosts(baseUrl, token, resortId, cursor, {
        fetchFn,
        key,
      });
      if (outcome.kind === "ok") {
        return outcome.value;
      }
      ended(token, outcome);
      return null;
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  const followedResortsOf = useCallback(async () => {
    if (token === null || baseUrl === null) {
      return null;
    }
    const outcome = await fetchFollowedResorts(baseUrl, token, { fetchFn, key });
    if (outcome.kind === "ok") {
      return outcome.value.resorts;
    }
    ended(token, outcome);
    return null;
  }, [baseUrl, ended, fetchFn, key, token]);

  const followResortOf = useCallback(
    async (resortId: string, on: boolean) => {
      if (token === null || baseUrl === null) {
        return false;
      }
      const outcome = await followResort(baseUrl, token, resortId, on, {
        fetchFn,
        key,
      });
      ended(token, outcome);
      return outcome.kind === "ok";
    },
    [baseUrl, ended, fetchFn, key, token],
  );

  const [opening, setOpening] = useState<string | null>(null);
  // With the token it was opened with: nobody else's drawing on the map.
  const [opened, setOpened] = useState<{
    token: string;
    drawing: DrawingDetail;
  } | null>(null);
  const [openProblem, setOpenProblem] = useState<string | null>(null);
  // The last drawing asked for wins.
  const asked = useRef<string | null>(null);
  const open = useCallback(
    (drawing: Pick<Drawing, "id">) => {
      if (token === null || baseUrl === null) {
        return;
      }
      asked.current = drawing.id;
      setOpening(drawing.id);
      setOpenProblem(null);
      // The page of its post may have it already (TASK-501).
      const answer =
        heldDrawing(baseUrl, token, drawing.id, { fetchFn, key }) ??
        fetchDrawing(baseUrl, token, drawing.id, { fetchFn, key });
      void answer.then((outcome) => {
        if (asked.current !== drawing.id) {
          return;
        }
        asked.current = null;
        setOpening(null);
        if (outcome.kind === "ok") {
          setOpened({ token, drawing: outcome.value });
          onOpened();
          return;
        }
        ended(token, outcome);
        setOpenProblem(
          // Made private, or deleted, since the page came.
          outcome.kind === "api_error" && outcome.code === "http_error"
            ? t("This drawing is no longer public.")
            : (drawingProblem(outcome) ?? ""),
        );
      });
    },
    [baseUrl, ended, fetchFn, key, onOpened, token],
  );
  const back = useCallback(() => {
    asked.current = null;
    setOpening(null);
    setOpened(null);
    onBack();
  }, [onBack]);
  const leave = useCallback(() => {
    asked.current = null;
    setOpening(null);
    setOpened(null);
    onLeave?.();
  }, [onLeave]);

  const publicKeys = held !== null && held.token === token ? held.keys : NO_KEYS;
  const postTitles = held !== null && held.token === token ? held.titles : NO_TITLES;
  return useMemo(
    () => ({
      publicKeys,
      postTitles,
      refreshMine,
      choiceOf,
      choose,
      photosOf,
      keepPhotoOf,
      removePhotoOf,
      orderOf,
      keepOrderOf,
      photoSource,
      thumbSource,
      pageOf,
      opening: token === null ? null : opening,
      openProblem,
      open,
      opened: opened !== null && opened.token === token ? opened.drawing : null,
      back,
      leave,
      skiNamesOf,
      skiDayOf,
      keepSkiDay: keepSkiDayOf,
      resortSnowOf,
      resortPostsOf,
      followedResortsOf,
      followResortOf,
      skiSeasonOf,
      skiDaysOf,
      skiDayDrawingOf,
      skiResortMineOf,
      skiResortLinesOf,
      skiResortBoardOf,
      shareSkiNotesOf,
      unshareSkiNotesOf,
      skiEveningsBoardOf,
    }),
    [
      publicKeys,
      postTitles,
      refreshMine,
      choiceOf,
      choose,
      photosOf,
      keepPhotoOf,
      removePhotoOf,
      orderOf,
      keepOrderOf,
      photoSource,
      thumbSource,
      pageOf,
      opening,
      openProblem,
      open,
      token,
      opened,
      back,
      leave,
      skiNamesOf,
      skiDayOf,
      keepSkiDayOf,
      resortSnowOf,
      resortPostsOf,
      followedResortsOf,
      followResortOf,
      skiSeasonOf,
      skiDaysOf,
      skiDayDrawingOf,
      skiResortMineOf,
      skiResortLinesOf,
      skiResortBoardOf,
      shareSkiNotesOf,
      unshareSkiNotesOf,
      skiEveningsBoardOf,
    ],
  );
}
