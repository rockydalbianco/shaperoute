import { act, renderHook } from "@testing-library/react-native";

import { useGolfUnderWay } from "../golf/GolfLive";
import { golfBelongsToRun, newGolfRound } from "../golf/golfState";
import { isGolfUnderWay, loadGolfRound } from "../golf/golfStore";
import { emptyTrack, type Track, type TrackFix } from "../navigation/trackRecorder";
import { useBasketUnderWay } from "./BasketLive";
import { basketBelongsToRun, newBasket } from "./basketState";
import { isBasketUnderWay, loadCourtMatch } from "./courtStore";
import { useMatchUnderWay } from "./MatchLive";
import { belongsToRun, newMatch, whistle } from "./matchState";
import { isMatchUnderWay, loadMatch, saveMatch } from "./matchStore";
import { useTennisUnderWay } from "./TennisLive";
import { newTennis, tennisBelongsToRun } from "./tennisState";
import { isTennisUnderWay, loadTennisMatch } from "./tennisStore";

// TASK-700: in a sports hall the GPS gives its first fix more than five
// minutes after the sheet. The end of the match then took it for another
// recording's and wrote a new one over it. The match keeps the time of its
// recording's first fix, and is known by it.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const files = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
).files;

const MIN = 60_000;
const T0 = 1_766_660_000_000;
const FIRST = T0 + 12 * MIN;
const LAST = T0 + 70 * MIN;

function fix(atMs: number, northM = 0): TrackFix {
  return { point: [46.0122 + northM / 111_195, 11.2986], timeMs: atMs, accuracyM: 5 };
}

const live: Track = { ...emptyTrack(), fixes: [fix(FIRST)] };
const finished: Track = { ...emptyTrack(), fixes: [fix(FIRST), fix(LAST, 60)] };
const at = (ms: number) => () => ms;

beforeEach(() => {
  files.clear();
});

describe("football", () => {
  test("a first fix twelve minutes after the sheet: the end finds the match", async () => {
    const screen = await renderHook(
      ({ track }: { track: Track }) => useMatchUnderWay("football", track, at(T0)),
      { initialProps: { track: emptyTrack() } },
    );
    await act(async () => screen.result.current[1]((m) => whistle(m, T0 + MIN)));
    await screen.rerender({ track: live });
    expect(loadMatch()?.firstFixMs).toBe(FIRST);
    await screen.unmount();

    const end = await renderHook(() =>
      useMatchUnderWay("football", finished, at(LAST + MIN)),
    );
    expect(end.result.current[0].startedMs).toBe(T0);
    expect(end.result.current[0].halves).toHaveLength(1);
  });

  test("a match kept today, without the time, opens and ends as before", async () => {
    // Its first fix within five minutes of the sheet, as outdoors.
    saveMatch(whistle(newMatch("football", T0), T0 + MIN));
    const near: Track = { ...emptyTrack(), fixes: [fix(T0 + 2 * MIN), fix(LAST, 60)] };
    const end = await renderHook(() =>
      useMatchUnderWay("football", near, at(LAST + MIN)),
    );
    expect(end.result.current[0].startedMs).toBe(T0);
    expect(end.result.current[0].halves).toHaveLength(1);
  });

  test("the time of another recording's first fix does not make it this one's", () => {
    const match = { ...newMatch("football", T0), firstFixMs: FIRST };
    expect(belongsToRun(match, FIRST, LAST, LAST)).toBe(true);
    expect(belongsToRun(match, FIRST + 1, LAST, LAST)).toBe(false);
  });
});

test("basketball: the end finds the match after a late first fix", async () => {
  const screen = await renderHook(
    ({ track }: { track: Track }) => useBasketUnderWay(track, at(T0)),
    { initialProps: { track: emptyTrack() } },
  );
  await screen.rerender({ track: live });
  expect(loadCourtMatch()?.firstFixMs).toBe(FIRST);
  await screen.unmount();
  const end = await renderHook(() => useBasketUnderWay(finished, at(LAST + MIN)));
  expect(end.result.current[0].startedMs).toBe(T0);
  expect(
    basketBelongsToRun({ ...newBasket(T0), firstFixMs: FIRST }, FIRST, LAST, LAST),
  ).toBe(true);
});

test.each(["tennis", "padel"] as const)(
  "%s: the end finds the match after a late first fix",
  async (sport) => {
    const screen = await renderHook(
      ({ track }: { track: Track }) => useTennisUnderWay(sport, track, at(T0)),
      { initialProps: { track: emptyTrack() } },
    );
    await screen.rerender({ track: live });
    expect(loadTennisMatch()?.firstFixMs).toBe(FIRST);
    await screen.unmount();
    const end = await renderHook(() =>
      useTennisUnderWay(sport, finished, at(LAST + MIN)),
    );
    expect(end.result.current[0].startedMs).toBe(T0);
    expect(
      tennisBelongsToRun(
        { ...newTennis(sport, T0), firstFixMs: FIRST },
        FIRST,
        LAST,
        LAST,
      ),
    ).toBe(true);
  },
);

test("golf: the end finds the round after a late first fix", async () => {
  const screen = await renderHook(
    ({ track }: { track: Track }) => useGolfUnderWay(track, at(T0)),
    { initialProps: { track: emptyTrack() } },
  );
  await act(async () => screen.result.current[2](newGolfRound(T0, 9)));
  await screen.rerender({ track: live });
  expect(loadGolfRound()?.firstFixMs).toBe(FIRST);
  await screen.unmount();
  const end = await renderHook(() => useGolfUnderWay(finished, at(LAST + MIN)));
  expect(end.result.current[0]?.startedMs).toBe(T0);
  expect(
    golfBelongsToRun({ ...newGolfRound(T0, 9), firstFixMs: FIRST }, FIRST, LAST, LAST),
  ).toBe(true);
});

// An update can be taken back: the version before reads the files of this
// one. Its readers are the ones below, unchanged by TASK-700: they look only
// at the fields they know, so a file with `firstFixMs` still reads as a
// match, the field kept as it is.
test("a match written with the time still reads with the readers of before", () => {
  expect(isMatchUnderWay({ ...newMatch("football", T0), firstFixMs: FIRST })).toBe(
    true,
  );
  expect(isBasketUnderWay({ ...newBasket(T0), firstFixMs: FIRST })).toBe(true);
  expect(isTennisUnderWay({ ...newTennis("padel", T0), firstFixMs: FIRST })).toBe(true);
  expect(isGolfUnderWay({ ...newGolfRound(T0, 9), firstFixMs: FIRST })).toBe(true);
});
