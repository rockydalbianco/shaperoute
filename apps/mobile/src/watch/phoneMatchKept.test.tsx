import type { RunActivity } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useEffect, useState } from "react";

import { setCurrentOwner } from "../account/currentOwner";
import { recordedRun } from "../activities/recordedRun";
import {
  basketTap,
  basketWhistle,
  endBasket,
  newBasket,
  withBasketSetup,
} from "../match/basketState";
import { keepCourtMatchOfRun, loadCourtOutbox } from "../match/courtOut";
import { saveCourtMatch } from "../match/courtStore";
import { keepMatchOfRun, loadMatchOutbox } from "../match/matchOut";
import { endMatch, newMatch, tap, whistle, withSetup } from "../match/matchState";
import { saveMatch } from "../match/matchStore";
import { keepTennisMatchOfRun } from "../match/tennisOut";
import {
  endTennis,
  newTennis,
  tennisChangeGames,
  withTennisSetup,
} from "../match/tennisState";
import { saveTennisMatch } from "../match/tennisStore";
import { FREE_ROUTE, type FreeRun, pendingFreeRun } from "../navigation/freeRun";
import { startRun } from "../navigation/trackStore";
import { FreeFinishCard } from "../screens/FreeRunScreen";
import { saveSport } from "../settings/sport";
import { useWatchRuns } from "./useWatchRuns";
import type { WatchFile } from "./watchLink";
import { WatchRunCard } from "./WatchRunCard";
import { receiveWatchFile } from "./watchRuns";

// A match recorded with the phone and not saved yet, and a workout of the
// watch of the same sport opened before it is (TASK-552 part F6h): whatever
// is done with the workout, the run's own end finds its score again, and the
// workout's end shows its own. With the real files, on a disk in memory, and
// the real end cards.

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
// The matches of the wrist, on in the next build of the phone.
jest.mock("./watchMatchOn", () => ({
  ...jest.requireActual("./watchMatchOn"),
  WATCH_MATCH_ON: true,
}));

const { files: disk } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const MIN = 60_000;
const HOUR = 60 * MIN;
/** The match of the phone begins; its run goes on for 40 minutes. */
const T0 = Date.UTC(2026, 11, 26, 9, 0, 0);
const OWNER = 11;

type Game = {
  sport: "football" | "futsal" | "basketball" | "tennis" | "padel";
  /** Keeps the match of the phone, its sheet opened at `atMs`, over the run
   * that begins at T0: 3 for «Us». */
  play: (atMs: number) => void;
  /** The taps of the wrist, and what they make for «Us». */
  taps: string[];
  wrist: number;
  /** The end card shows `us` for «Us». */
  shows: (us: number) => void;
  /** «Us» changed by hand on the end card, to 4. */
  changes: () => Promise<void>;
  /** What «Save» sent for «Us», the last time. */
  sent: () => number | undefined;
};

const press = async (name: string, times: number) => {
  for (let i = 0; i < times; i += 1) {
    await fireEvent.press(screen.getByRole("button", { name }));
  }
};

const football = (sport: "football" | "futsal"): Game => ({
  sport,
  play(atMs) {
    const setup = { format: null, team: "Levico", opponent: null, position: null };
    let match = whistle(withSetup(newMatch(sport, atMs), setup), atMs + MIN);
    for (const minute of [5, 6, 7]) {
      match = tap(match, "goal", atMs + minute * MIN);
    }
    saveMatch({ ...endMatch(match, T0 + 40 * MIN), firstFixMs: T0 });
  },
  taps: ["goal"],
  wrist: 1,
  shows: (us) => expect(screen.getByLabelText(`Us: ${us}`)).toBeOnTheScreen(),
  changes: () => press("Us +", 3),
  sent: () => loadMatchOutbox().at(-1)?.request.score_us,
});

const tennis = (sport: "tennis" | "padel"): Game => ({
  sport,
  play(atMs) {
    const setup = { format: null, side: null, team: "Levico", opponent: null };
    let match = withTennisSetup(newTennis(sport, atMs), setup, atMs);
    for (let games = 0; games < 3; games += 1) {
      match = tennisChangeGames(match, 0, "us", 1);
    }
    saveTennisMatch({ ...endTennis(match, T0 + 40 * MIN), firstFixMs: T0 });
  },
  taps: ["us", "us", "us", "us"],
  wrist: 1,
  shows: (us) => expect(screen.getByLabelText(`Set 1 Us: ${us}`)).toBeOnTheScreen(),
  changes: () => press("Set 1 Us +", 3),
  sent: () => loadCourtOutbox().at(-1)?.request.sets?.[0]?.us,
});

const GAMES: Game[] = [
  football("football"),
  football("futsal"),
  {
    sport: "basketball",
    play(atMs) {
      const setup = { team: "Levico", opponent: null, position: null };
      const match = basketWhistle(withBasketSetup(newBasket(atMs), setup), atMs + MIN);
      const played = basketTap(match, "three", atMs + 5 * MIN);
      saveCourtMatch({ ...endBasket(played, T0 + 40 * MIN), firstFixMs: T0 });
    },
    taps: ["two"],
    wrist: 2,
    shows: (us) =>
      expect(screen.getByTestId("basket-score-Us").props.value).toBe(String(us)),
    changes: async () => {
      await fireEvent.changeText(screen.getByTestId("basket-score-Us"), "4");
    },
    sent: () => loadCourtOutbox().at(-1)?.request.score_us ?? undefined,
  },
  tennis("tennis"),
  tennis("padel"),
];

let clock = T0;

/** The phone records the match of `game`, and its end is left unsaved. */
function phonePlays(game: Game, sheetMs = T0): void {
  saveSport(game.sport);
  const run = startRun(FREE_ROUTE, T0);
  for (let minute = 0; minute <= 40; minute += 10) {
    const point: [number, number] = [46.0122 + minute / 10_000, 11.2986];
    run.onFix({ point, timeMs: T0 + minute * MIN, accuracyM: 5 }, false);
  }
  run.stop();
  game.play(sheetMs);
}

/** A workout of the watch begun at `atMs`, half an hour long, comes. */
async function comes(
  id: string,
  game: Game,
  atMs: number,
  { taps = game.taps, gps = true }: { taps?: string[]; gps?: boolean } = {},
): Promise<void> {
  const url = `file:///${id}`;
  disk.set(
    url,
    JSON.stringify({
      v: 1,
      activity: game.sport,
      startedAtMs: atMs,
      endedAtMs: atMs + 30 * MIN,
      status: "stopped",
      route: null,
      fixes: (gps ? [0, 1, 2] : []).map((i) => [
        46.067 + i * 0.001,
        11.1215,
        atMs + 5_000 + i * MIN,
        5,
        null,
      ]),
      pauses: [],
      distanceM: 2000,
      movingMs: 29 * MIN,
      kcal: null,
      heartAvgBpm: null,
      matchTaps: taps.map((key, i) => ({
        id: `${id}-${i}`,
        key,
        atMs: atMs + (i + 1) * MIN,
      })),
    }),
  );
  const { PHONE_WATCH_RUN_DOORS } =
    jest.requireActual<typeof import("./watchRuns")>("./watchRuns");
  const file: WatchFile = { id, url, metadata: { type: "track", v: 1 } };
  await receiveWatchFile(
    file,
    { done: jest.fn() },
    {
      ...PHONE_WATCH_RUN_DOORS,
      read: (from) => disk.get(from) ?? null,
      remove: (from) => void disk.delete(from),
      notify: async () => {},
    },
  );
}

/** When the matches in the files begin, end, and have their first fix. */
const matchFiles = () =>
  [...disk]
    .filter(([name]) => /match\.json$/.test(name))
    .flatMap(([, text]) => JSON.parse(text) as Record<string, unknown>[])
    .map(({ startedMs, endedMs, firstFixMs }) => [startedMs, endedMs, firstFixMs]);

type End = { run: FreeRun; sport?: RunActivity; letGo?: () => void };
let end: End | null = null;
let show: (next: End | null) => void = () => {};

/** What App.tsx does with the two ends: the workout's, opened from its card
 * with the sport it came with, and the phone's, read from its file. */
function Phone() {
  const [shown, setShown] = useState<End | null>(null);
  useEffect(() => {
    end = shown;
    show = setShown;
  }, [shown]);
  useWatchRuns(
    (watch, letGo) =>
      setShown({
        run: watch.run as FreeRun,
        sport: watch.run.activity as RunActivity,
        letGo,
      }),
    { files: null },
  );
  return shown === null ? (
    <WatchRunCard />
  ) : (
    <FreeFinishCard run={shown.run} sport={shown.sport} />
  );
}

/** «Open» on the `n`th card, the newest come first. */
async function open(n = 0): Promise<void> {
  await fireEvent.press(screen.getAllByRole("button", { name: /^Open, / })[n]);
  expect(end).not.toBeNull();
}

const leave = () => act(async () => show(null));

/** «Record»: the end of the phone's run, waiting in its file. */
async function record(): Promise<void> {
  const run = pendingFreeRun();
  expect(run).not.toBeNull();
  await act(async () => show(run === null ? null : { run }));
}

/** «Save» of the end on screen (activitiesDoor.ts), its match with it. */
async function save(game: Game): Promise<void> {
  const shown = end;
  const recorded = shown === null ? null : recordedRun(shown.run, null);
  if (recorded === null) {
    throw new Error("nothing to save");
  }
  const { track } = recorded.request;
  keepMatchOfRun(OWNER, recorded.id, game.sport, track);
  keepCourtMatchOfRun(OWNER, recorded.id, game.sport, track);
  keepTennisMatchOfRun(OWNER, recorded.id, game.sport, track);
  await act(async () => shown?.letGo?.());
  await leave();
}

const discard = async () => {
  await act(async () => end?.letGo?.());
  await leave();
};

beforeEach(() => {
  disk.clear();
  setCurrentOwner(OWNER);
  clock = T0 + 50 * MIN;
  jest.spyOn(Date, "now").mockImplementation(() => clock);
  jest.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe.each(GAMES)("$sport", (game) => {
  describe.each([
    ["older", T0 - 5 * HOUR],
    ["newer", T0 + 2 * HOUR],
  ])("a workout %s than the phone's match", (_, atMs) => {
    beforeEach(() => {
      clock = Math.max(clock, atMs + 45 * MIN);
    });

    test.each([
      ["left", leave],
      ["saved", () => save(game)],
      ["discarded", discard],
    ])("%s: both ends show their own score", async (done, finish) => {
      phonePlays(game);
      await comes("w", game, atMs);
      await render(<Phone />);
      await open();
      game.shows(game.wrist);
      await finish();
      expect(game.sent()).toBe(done === "saved" ? game.wrist : undefined);
      await record();
      game.shows(3);
      await save(game);
      expect(game.sent()).toBe(3);
    });

    test("without a tap, left: the phone's score is still there", async () => {
      phonePlays(game);
      await comes("w", game, atMs, { taps: [] });
      await render(<Phone />);
      await open();
      game.shows(0);
      await leave();
      await record();
      game.shows(3);
    });
  });

  test("without the GPS, the phone's run just stopped: never its score", async () => {
    phonePlays(game);
    await comes("w", game, T0 - 5 * HOUR, { gps: false });
    await render(<Phone />);
    await open();
    game.shows(0);
    await leave();
    clock += MIN;
    await record();
    game.shows(3);
  });

  test("the app closed with both waiting: each finds its own", async () => {
    phonePlays(game);
    await comes("w", game, T0 - 5 * HOUR);
    const app = await render(<Phone />);
    await open();
    await app.unmount();
    await render(<Phone />);
    await record();
    game.shows(3);
    await leave();
    await open();
    game.shows(game.wrist);
    await leave();
    await record();
    game.shows(3);
  });

  test("its end left and shown again, the phone signed in meanwhile", async () => {
    setCurrentOwner(null);
    phonePlays(game);
    await comes("w", game, T0 - 5 * HOUR);
    await render(<Phone />);
    await open();
    await game.changes();
    game.shows(4);
    // «Sign up or log in», then back to the same end (App.tsx).
    const same = end;
    await leave();
    setCurrentOwner(OWNER);
    await act(async () => show(same));
    game.shows(4);
    await leave();
    await record();
    game.shows(3);
  });

  test("the same match recorded with both, begun together: one, the phone's", async () => {
    phonePlays(game);
    await comes("w", game, T0 - MIN);
    await render(<Phone />);
    await open();
    game.shows(3);
    await discard();
    await record();
    game.shows(3);
  });

  test("in a hall, the first fix late: the workout's end leaves the phone's as it was", async () => {
    // The watch began with the sheet; the phone's first fix came at T0.
    phonePlays(game, T0 - 12 * MIN);
    const before = matchFiles();
    await comes("w", game, T0 - 13 * MIN);
    await render(<Phone />);
    await open();
    game.shows(3);
    expect(matchFiles()).toEqual(before);
    await discard();
    await record();
    game.shows(3);
    await save(game);
    expect(game.sent()).toBe(3);
  });

  test("the phone's sheet opened well before the watch: each end its own", async () => {
    phonePlays(game, T0 - 15 * MIN);
    await comes("w", game, T0 + 2 * MIN);
    await render(<Phone />);
    await open();
    game.shows(game.wrist);
    await discard();
    await record();
    game.shows(3);
    await save(game);
    expect(game.sent()).toBe(3);
  });

  test("opened without a tap, then sent again with them: they are there", async () => {
    await comes("w", game, T0 - 5 * HOUR, { taps: [] });
    await render(<Phone />);
    await open();
    game.shows(0);
    await leave();
    await act(() => comes("again", game, T0 - 5 * HOUR));
    await open();
    game.shows(game.wrist);
  });

  test("a workout stopped at once, then the right one: each has its own taps", async () => {
    await comes("wrong", game, T0 - 5 * HOUR, { taps: [...game.taps, ...game.taps] });
    await comes("right", game, T0 - 5 * HOUR + 3 * MIN);
    await render(<Phone />);
    await open(1);
    game.shows(2 * game.wrist);
    await leave();
    await open(0);
    game.shows(game.wrist);
    await leave();
    await open(1);
    game.shows(2 * game.wrist);
  });

  test.each([
    ["before", -2],
    ["after", 1],
  ])(
    "a 0–0 never touched hides no taps of a workout recorded %s it",
    async (_, hours) => {
      // Opened without the GPS, and left: its end begins a match of its own.
      await comes("empty", game, T0 - 5 * HOUR, { gps: false });
      await render(<Phone />);
      await open();
      game.shows(0);
      await leave();
      const atMs = clock + hours * HOUR;
      clock = Math.max(clock, atMs + 45 * MIN);
      await act(() => comes("played", game, atMs));
      await open();
      game.shows(game.wrist);
    },
  );
});
