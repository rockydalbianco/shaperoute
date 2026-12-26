import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { keepWaiting, loadOutbox, saveOutbox } from "../activities/outbox";
import { recordedRun } from "../activities/recordedRun";
import { keepCourtMatchOfRun } from "../match/courtOut";
import { loadCourtMatch, saveCourtMatch } from "../match/courtStore";
import { keepMatchOfRun, loadMatchOutbox } from "../match/matchOut";
import { countOf, newMatch, tap } from "../match/matchState";
import { loadMatch, saveMatch } from "../match/matchStore";
import { keepTennisMatchOfRun } from "../match/tennisOut";
import { loadTennisMatch } from "../match/tennisStore";
import { loadRun, saveRun } from "../navigation/trackStore";
import { useWatchRuns } from "./useWatchRuns";
import type { WatchFile } from "./watchLink";
import type { WatchRun } from "./watchRun";
import { WatchRunCard } from "./WatchRunCard";
import {
  forgetWatchRunsOf,
  pendingWatchRuns,
  receiveWatchFile,
  WATCH_RUNS_FILE,
  WATCH_RUNS_KEPT,
} from "./watchRuns";

// A workout of the watch leaves its file only once saved or discarded
// (TASK-702): the app closed at any moment in between offers it again. With
// the real files, on a disk in memory that outlives the app. The whole app:
// __tests__/AppWatchRunKept.test.tsx.

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
// The matches of the wrist, on in the next build of the phone.
jest.mock("./watchMatchOn", () => ({
  ...jest.requireActual("./watchMatchOn"),
  WATCH_MATCH_ON: true,
}));

const { files: disk } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const WAITING = `file:///documents/${WATCH_RUNS_FILE}`;
const T0 = Date.UTC(2026, 11, 26, 9, 0, 0);
const MIN = 60_000;
const A = 11;
const B = 22;

type Extra = { activity?: string; taps?: string[]; fixes?: number; endMin?: number };

/** The file of a workout begun at `atMs`, as the watch writes it. */
function workout(
  atMs: number,
  { activity = "running", taps, fixes = 3, endMin = 30 }: Extra = {},
) {
  return {
    v: 1,
    activity,
    startedAtMs: atMs,
    endedAtMs: atMs + endMin * MIN,
    status: "stopped",
    route: null,
    fixes: Array.from({ length: fixes }, (_, i) => [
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
    ...(taps === undefined
      ? {}
      : {
          matchTaps: taps.map((key, i) => ({
            id: `${atMs}-${i}`,
            key,
            atMs: atMs + (i + 1) * MIN,
          })),
        }),
  };
}

/** The workout comes from the watch. */
async function comes(
  id: string,
  json: unknown,
  { notify = async () => {}, done = jest.fn() } = {},
): Promise<boolean> {
  const url = `file:///${id}`;
  disk.set(url, JSON.stringify(json));
  const { PHONE_WATCH_RUN_DOORS } =
    jest.requireActual<typeof import("./watchRuns")>("./watchRuns");
  const file: WatchFile = { id, url, metadata: { type: "track", v: 1 } };
  return receiveWatchFile(
    file,
    { done },
    {
      ...PHONE_WATCH_RUN_DOORS,
      read: (from) => disk.get(from) ?? null,
      remove: (from) => void disk.delete(from),
      notify,
    },
  );
}

type Shown = { run: WatchRun; letGo: () => void };
let shown: Shown | null = null;

function Phone() {
  useWatchRuns((run, letGo) => (shown = { run, letGo }), { files: null });
  return <WatchRunCard />;
}

/** The app opened; closing it drops all but the disk. */
async function openApp() {
  shown = null;
  const app = await render(<Phone />);
  return async () => {
    await app.unmount();
    shown = null;
  };
}

/** «Open» on the `n`th card. */
async function open(n = 0): Promise<Shown> {
  await fireEvent.press(screen.getAllByRole("button", { name: /^Open, / })[n]);
  if (shown === null) {
    throw new Error("nothing opened");
  }
  return shown;
}

/** What «Save» does (activitiesDoor.ts): the run, then its match. */
function save({ run }: Shown, owner = A): void {
  const recorded = recordedRun(run.run, null);
  if (recorded === null) {
    throw new Error("no line to save");
  }
  expect(keepWaiting({ ...recorded, owner })).toBe("kept");
  const activity = run.run.activity ?? null;
  const { track } = recorded.request;
  keepMatchOfRun(owner, recorded.id, activity, track);
  keepCourtMatchOfRun(owner, recorded.id, activity, track);
  keepTennisMatchOfRun(owner, recorded.id, activity, track);
}

const cards = () => screen.queryAllByTestId("watch-run");
const ids = () => pendingWatchRuns().map((run) => run.id);

beforeEach(() => {
  disk.clear();
  setCurrentOwner(A);
});

test("opened, then the app closed: offered again, as many times as it takes", async () => {
  await comes("w", workout(T0));
  for (let i = 0; i < 3; i += 1) {
    const close = await openApp();
    expect(cards()).toHaveLength(1);
    await open();
    await close();
  }
  expect(ids()).toEqual(["w"]);
});

test("saved: gone at once, and at the next opening", async () => {
  await comes("w", workout(T0));
  const close = await openApp();
  const end = await open();
  save(end);
  await act(async () => end.letGo());
  expect(cards()).toHaveLength(0);
  await close();
  await openApp();
  expect(cards()).toHaveLength(0);
});

test("saved and the app closed before the file let it go: not offered again", async () => {
  await comes("w", workout(T0));
  await comes("other", workout(T0 + 60 * MIN));
  const close = await openApp();
  save(await open(1));
  await close();
  expect(ids()).toEqual(["other", "w"]);
  await openApp();
  expect(ids()).toEqual(["other"]);
  expect(cards()).toHaveLength(1);
  expect(loadOutbox()).toHaveLength(1);
});

test("saved by another account, or less of it saved: still offered", async () => {
  await comes("w", workout(T0));
  const close = await openApp();
  save(await open(), B);
  await close();
  let again = await openApp();
  expect(cards()).toHaveLength(1);
  await again();

  // The part of it the watch had sent before (ADR-0455).
  const [whole] = loadOutbox();
  const { track } = whole.request;
  saveOutbox([
    { ...whole, owner: A, request: { ...whole.request, track: track.slice(0, 2) } },
  ]);
  again = await openApp();
  expect(cards()).toHaveLength(1);
});

test("a workout with no line is never taken for a saved one", async () => {
  await comes("w", workout(T0));
  await comes("gym", workout(T0 + 60 * MIN, { activity: "gym", fixes: 0 }));
  const close = await openApp();
  save(await open(1));
  await close();
  await openApp();
  expect(ids()).toEqual(["gym"]);
});

test("discarded on its card after the app was closed: gone, its match too", async () => {
  await comes("w", workout(T0, { activity: "football", taps: ["goal"] }));
  const close = await openApp();
  await open();
  expect(loadMatch()).not.toBeNull();
  await close();
  await openApp();
  await fireEvent.press(screen.getByRole("button", { name: /^Discard, / }));
  expect(cards()).toHaveLength(0);
  expect(loadMatch()).toBeNull();
});

test("two waiting: one saved or discarded leaves the other as it was", async () => {
  const two = workout(T0 + 60 * MIN);
  await comes("one", workout(T0));
  await comes("two", two);
  await openApp();
  const end = await open(1);
  save(end);
  await act(async () => end.letGo());
  expect(ids()).toEqual(["two"]);
  const [kept] = JSON.parse(disk.get(WAITING) ?? "[]") as { file: unknown }[];
  expect(kept.file).toEqual(two);
});

test("sent again by the watch with its end on screen: gone under its new name", async () => {
  await comes("w", workout(T0));
  await openApp();
  const end = await open();
  await act(() => comes("left-w", workout(T0)));
  expect(ids()).toEqual(["left-w"]);
  save(end);
  await act(async () => end.letGo());
  expect(ids()).toEqual([]);
});

test("sent again with more of it: what was not on screen still waits", async () => {
  await comes("w", workout(T0));
  await openApp();
  const end = await open();
  await act(() => comes("w", workout(T0, { fixes: 5 })));
  save(end);
  await act(async () => end.letGo());
  expect(ids()).toEqual(["w"]);
  expect(cards()).toHaveLength(1);
});

describe("over the ten that wait", () => {
  const gym = (min: number) =>
    workout(T0 + min * MIN, { activity: "gym", fixes: 0, endMin: 20 });

  test("ten at the gym, opened and left, never push out a run not seen", async () => {
    await comes("run", workout(T0));
    for (let i = 1; i <= WATCH_RUNS_KEPT; i += 1) {
      await comes(`gym${i}`, gym(i * 60));
    }
    expect(ids()).toHaveLength(WATCH_RUNS_KEPT);
    // The oldest without a line has gone, not the run.
    expect(ids()).toContain("run");
    expect(ids()).not.toContain("gym1");
    expect(ids()).toContain("gym2");
  });

  test("with a line all of them: the oldest goes, as before", async () => {
    for (let i = 0; i <= WATCH_RUNS_KEPT; i += 1) {
      await comes(`run${i}`, workout(T0 + i * 60 * MIN));
    }
    expect(ids()).toHaveLength(WATCH_RUNS_KEPT);
    expect(ids()).not.toContain("run0");
  });

  test("ten runs wait and one at the gym comes: the runs stay, it is not told", async () => {
    for (let i = 0; i < WATCH_RUNS_KEPT; i += 1) {
      await comes(`run${i}`, workout(T0 + i * 60 * MIN));
    }
    const notify = jest.fn(async () => {});
    const done = jest.fn();
    expect(await comes("gym", gym(1200), { notify, done })).toBe(false);
    expect(ids()).toHaveLength(WATCH_RUNS_KEPT);
    expect(ids()).not.toContain("gym");
    expect(notify).not.toHaveBeenCalled();
    // Given back: it would come again at every opening.
    expect(done).toHaveBeenCalledWith("gym");
  });
});

test("came with nobody signed in, sent again to an account: gone both", async () => {
  setCurrentOwner(null);
  await comes("w", workout(T0));
  setCurrentOwner(A);
  await openApp();
  const end = await open();
  await act(() => comes("again", workout(T0)));
  expect(ids()).toHaveLength(2);
  save(end);
  await act(async () => end.letGo());
  expect(ids()).toEqual([]);
});

test("of the account it came to: hidden from another, let go with its own", async () => {
  await comes("w", workout(T0));
  const close = await openApp();
  // Its end says whose it is: it leaves the screen with A (App.tsx).
  expect((await open()).run.run.owner).toBe(A);
  await close();
  setCurrentOwner(B);
  const again = await openApp();
  expect(cards()).toHaveLength(0);
  await again();
  setCurrentOwner(null);
  expect(ids()).toEqual([]);
  setCurrentOwner(A);
  expect(ids()).toEqual(["w"]);
  // The account deleted, as before.
  forgetWatchRunsOf(A);
  expect(ids()).toEqual([]);
});

describe("the match of the wrist", () => {
  test.each([
    ["football", ["goal", "goal"], loadMatch],
    ["basketball", ["two", "three"], loadCourtMatch],
    ["tennis", ["point_us", "point_them"], loadTennisMatch],
  ] as const)(
    "%s: the same after the app was closed; «Save» takes it",
    async (activity, taps, load) => {
      await comes("w", workout(T0, { activity, taps: [...taps] }));
      const close = await openApp();
      await open();
      const first = load();
      expect(first).not.toBeNull();
      await close();
      await openApp();
      const end = await open();
      expect(load()).toEqual(first);
      save(end);
      await act(async () => end.letGo());
      expect(load()).toBeNull();
      expect(ids()).toEqual([]);
      // With its run, not alone.
      const boxes = [...disk].filter(([name]) => name.endsWith("outbox.json"));
      const key = loadOutbox()[0].id;
      const others = boxes.filter(([name]) => !name.includes("activities"));
      expect(others).toHaveLength(1);
      expect(JSON.parse(others[0][1])).toMatchObject([{ key, owner: A }]);
    },
  );

  test.each([
    ["football", ["goal"], loadMatch],
    ["basketball", ["two"], loadCourtMatch],
    ["tennis", ["point_us"], loadTennisMatch],
  ] as const)("%s: «Discard» takes it too", async (activity, taps, load) => {
    await comes("w", workout(T0, { activity, taps: [...taps] }));
    await openApp();
    const end = await open();
    expect(load()).not.toBeNull();
    await act(async () => end.letGo());
    expect(load()).toBeNull();
  });

  test("two matches waiting: the later one opened and left, each keeps its own", async () => {
    await comes("one", workout(T0, { activity: "football", taps: ["goal"] }));
    await comes(
      "two",
      workout(T0 + 60 * MIN, { activity: "football", taps: ["goal", "goal"] }),
    );
    let close = await openApp();
    await open(0);
    await close();
    close = await openApp();
    const one = await open(1);
    const match = loadMatch();
    expect(match !== null && countOf(match, "goal")).toBe(1);
    save(one);
    await act(async () => one.letGo());
    const two = await open(0);
    save(two);
    await act(async () => two.letGo());
    expect(loadMatchOutbox().map((item) => item.request.score_us)).toEqual([1, 2]);
  });

  test("a run of the phone not saved yet, of the same match, keeps it", async () => {
    const at = (min: number, north: number) => ({
      point: [46.067 + north, 11.1215] as [number, number],
      timeMs: T0 + min * MIN,
      accuracyM: 5,
    });
    expect(
      saveRun({
        version: 1,
        route: [],
        track: { fixes: [at(0, 0), at(30, 0.001)], distanceM: 111 },
        status: "stopped",
      }),
    ).toBe(true);
    expect(loadRun()).not.toBeNull();
    const mine = tap(newMatch("football", T0 + 1), "goal", T0 + MIN);
    saveMatch(mine);
    await comes("w", workout(T0, { activity: "football", taps: ["goal"] }));
    await openApp();
    const end = await open();
    await act(async () => end.letGo());
    expect(ids()).toEqual([]);
    expect(loadMatch()).toEqual(mine);
  });

  test("a match of another day stays", async () => {
    await comes("w", workout(T0));
    const other = newMatch("football", T0 - 24 * 60 * MIN);
    saveMatch(other);
    saveCourtMatch(null);
    await openApp();
    const end = await open();
    await act(async () => end.letGo());
    expect(loadMatch()).toEqual(other);
  });
});

describe("the file, between the version on the stores and this one", () => {
  // As the version of 2026-12-06 wrote it, word for word.
  const old = (json: unknown) =>
    `[{"id":"w","receivedAtMs":${T0},"file":${JSON.stringify(json)},"owner":${A}}]`;

  test("the old one is read by the new", async () => {
    disk.set(WAITING, old(workout(T0)));
    await openApp();
    expect(cards()).toHaveLength(1);
    await open();
    // And «Open» writes nothing: the old app would still read it.
    expect(disk.get(WAITING)).toBe(old(workout(T0)));
  });

  test("the new one has the fields the old one reads, and no others", async () => {
    await comes("w", workout(T0));
    const [kept] = JSON.parse(disk.get(WAITING) ?? "[]") as Record<string, unknown>[];
    expect(Object.keys(kept).sort()).toEqual(["file", "id", "owner", "receivedAtMs"]);
    expect(kept.file).toEqual(workout(T0));
  });
});
