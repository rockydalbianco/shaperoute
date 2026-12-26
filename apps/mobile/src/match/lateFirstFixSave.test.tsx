import { act, renderHook } from "@testing-library/react-native";

import { emptyTrack, type Track, type TrackFix } from "../navigation/trackRecorder";
import { useBasketUnderWay } from "./BasketLive";
import { basketTap, basketWhistle, withBasketSetup } from "./basketState";
import { keepCourtMatchOfRun, loadCourtOutbox } from "./courtOut";
import { useMatchUnderWay } from "./MatchLive";
import { keepMatchOfRun, loadMatchOutbox } from "./matchOut";
import { tap, whistle, withSetup } from "./matchState";
import { loadMatch } from "./matchStore";

// TASK-700, through «Save»: a match in a sports hall, its first fix late,
// is found at the end and sent with its score, and with no minute that the
// late fix would make wrong.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const files = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
).files;

const MIN = 60_000;
const T0 = 1_766_660_000_000; // 18:00 of the sheet
const OWNER = 7;
const SETUP = { format: null, team: "Levico", opponent: "Caldonazzo", position: null };

function fix(atMs: number, northM = 0): TrackFix {
  return { point: [46.0122 + northM / 111_195, 11.2986], timeMs: atMs, accuracyM: 5 };
}

function track(...times: number[]): Track {
  return { ...emptyTrack(), fixes: times.map((t, i) => fix(t, i * 10)) };
}

const timesOf = (t: Track) => t.fixes.map((f) => ({ time_ms: f.timeMs }));

let clock = T0;
const now = () => clock;

beforeEach(() => {
  files.clear();
  clock = T0;
});

/** Football on the phone: sheet 18:00, halves 18:01-18:35 and 18:45 on,
 * goals at 18:05, 18:20 and 18:50; first fix at `firstMs`. */
async function playFootball(firstMs: number, endMs: number) {
  const screen = await renderHook(
    ({ t }: { t: Track }) => useMatchUnderWay("football", t, now),
    { initialProps: { t: emptyTrack() } },
  );
  const update = (change: Parameters<(typeof screen.result.current)[1]>[0]) =>
    act(async () => screen.result.current[1](change));
  await update((m) => whistle(withSetup(m, SETUP), T0 + MIN));
  await update((m) => tap(m, "goal", T0 + 5 * MIN));
  clock = firstMs;
  await screen.rerender({ t: track(firstMs) });
  await update((m) => tap(m, "goal", T0 + 20 * MIN));
  await update((m) => whistle(m, T0 + 35 * MIN));
  await update((m) => whistle(m, T0 + 45 * MIN));
  await update((m) => tap(m, "goal", T0 + 50 * MIN));
  await screen.unmount();
  clock = endMs + MIN;
  const finished = track(firstMs, endMs);
  // The end card finds it, then «Save».
  const end = await renderHook(() => useMatchUnderWay("football", finished, now));
  expect(end.result.current[0].startedMs).toBe(T0);
  await end.unmount();
  expect(keepMatchOfRun(OWNER, "run-1", "football", timesOf(finished), clock)).toBe(
    true,
  );
  expect(loadMatch()).toBeNull();
  return loadMatchOutbox()[0].request;
}

test("football, first fix 12 minutes late: saved with its score, no wrong minute", async () => {
  const request = await playFootball(T0 + 12.5 * MIN, T0 + 80 * MIN);
  expect(request.score_us).toBe(3);
  // 18:05 is before the first fix, 18:20 in a half cut by 11 minutes, 18:50
  // in the half after it: no minute rather than 8' and 28'.
  expect((request.events ?? []).map((e) => [e.half, e.second])).toEqual([
    [null, null],
    [null, null],
    [null, null],
  ]);
});

test("football outdoors, first fix within the minute: the minutes stay", async () => {
  const request = await playFootball(T0 + 0.5 * MIN, T0 + 80 * MIN);
  expect(request.score_us).toBe(3);
  expect((request.events ?? []).map((e) => [e.half, e.second])).toEqual([
    [1, 4 * 60],
    [1, 19 * 60],
    [2, 5 * 60],
  ]);
});

test("basketball, first quarter wholly before a late first fix: no shifted quarter", async () => {
  const first = T0 + 12.5 * MIN;
  const screen = await renderHook(({ t }: { t: Track }) => useBasketUnderWay(t, now), {
    initialProps: { t: emptyTrack() },
  });
  const update = (change: Parameters<(typeof screen.result.current)[1]>[0]) =>
    act(async () => screen.result.current[1](change));
  const setup = { team: "Levico", opponent: null, position: null };
  await update((m) => basketWhistle(withBasketSetup(m, setup), T0 + MIN));
  await update((m) => basketTap(m, "two", T0 + 5 * MIN));
  await update((m) => basketWhistle(m, T0 + 11 * MIN));
  await update((m) => basketWhistle(m, T0 + 13 * MIN));
  clock = first;
  await screen.rerender({ t: track(first) });
  await update((m) => basketTap(m, "three", T0 + 15 * MIN));
  await update((m) => basketWhistle(m, T0 + 23 * MIN));
  await screen.unmount();
  const finished = track(first, T0 + 40 * MIN);
  clock = T0 + 41 * MIN;
  expect(
    keepCourtMatchOfRun(OWNER, "run-2", "basketball", timesOf(finished), clock),
  ).toBe(true);
  const request = loadCourtOutbox()[0].request;
  expect(request.score_us).toBe(5);
  // Q1 left out: the three of Q2 is not sent as «Q1».
  expect(request.events?.map((e) => [e.period, e.second])).toEqual([
    [null, null],
    [null, null],
  ]);
});

test("the stamp follows the match into a second recording", async () => {
  // One fix at 18:00:20, then «Stop» (one fix is no run) and «Start» at
  // 18:04: the match goes on; in the hall the next first fix is 18:16.
  const first = await renderHook(
    ({ t }: { t: Track }) => useMatchUnderWay("football", t, now),
    { initialProps: { t: emptyTrack() } },
  );
  await act(async () => first.result.current[1]((m) => withSetup(m, SETUP)));
  await first.rerender({ t: track(T0 + 20_000) });
  expect(loadMatch()?.firstFixMs).toBe(T0 + 20_000);
  await first.unmount();
  clock = T0 + 4 * MIN;
  const second = await renderHook(
    ({ t }: { t: Track }) => useMatchUnderWay("football", t, now),
    { initialProps: { t: emptyTrack() } },
  );
  expect(second.result.current[0].startedMs).toBe(T0);
  await second.rerender({ t: track(T0 + 16 * MIN) });
  expect(loadMatch()?.firstFixMs).toBe(T0 + 16 * MIN);
  await second.unmount();
  clock = T0 + 81 * MIN;
  const end = await renderHook(() =>
    useMatchUnderWay("football", track(T0 + 16 * MIN, T0 + 80 * MIN), now),
  );
  expect(end.result.current[0].startedMs).toBe(T0);
});
