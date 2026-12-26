import { act, render, screen } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";

import { emptyTrack, type Track, type TrackFix } from "../navigation/trackRecorder";
import { GolfEnd } from "./GolfEnd";
import { GolfLive } from "./GolfLive";
import {
  golfBelongsToRun,
  golfFairway,
  golfMarked,
  golfStroke,
  type GolfUnderWay,
  newGolfRound,
  setGolfPar,
} from "./golfState";
import { loadGolfRound, saveGolfRound } from "./golfStore";
import { GOLF_WITHOUT_GPS } from "./golfWithoutGps";

// TASK-552 part C10: a round left without a line (the app closed in the
// middle, no GPS) was found again only within five minutes of its start;
// later the next round took its place in silence. Now golf opens on it.

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const files = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
).files;

const MIN = 60_000;
const T0 = 1_766_660_000_000;
/** Golf opened again, well past the five minutes. */
const AGAIN = T0 + 90 * MIN;
const now = () => AGAIN;
const noCourses = jest.fn(() => new Promise<Response>(() => {}));

function fix(atMs: number, northM = 0): TrackFix {
  return { point: [46.0122 + northM / 111_195, 11.2986], timeMs: atMs, accuracyM: 5 };
}
const withFixes = (...fixes: TrackFix[]): Track => ({ ...emptyTrack(), fixes });

function left(): GolfUnderWay {
  const round = golfStroke(golfStroke(newGolfRound(T0, 9)));
  saveGolfRound(round);
  return round;
}

let alert: jest.SpyInstance;
function touch(text: string) {
  const buttons = alert.mock.calls[0][2] as AlertButton[];
  return act(async () => buttons.find((one) => one.text === text)?.onPress?.());
}
const open = (track = emptyTrack()) =>
  render(<GolfLive track={track} now={now} fetchFn={noCourses} />);

beforeEach(() => {
  files.clear();
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("golf opens on the round left: asked once, the file as it was", async () => {
  const round = left();
  const view = await open();
  await view.rerender(<GolfLive track={emptyTrack()} now={now} fetchFn={noCourses} />);
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert.mock.calls[0][1]).toBe(GOLF_WITHOUT_GPS);
  expect(loadGolfRound()).toEqual(round);
});

test("«Resume»: its strokes are back, and the first fix makes it this recording's", async () => {
  left();
  const view = await open();
  await touch("Resume");
  expect(screen.getByTestId("golf-live")).toBeTruthy();
  expect(screen.getByLabelText("Stroke: 2")).toBeTruthy();
  const fixes = [fix(AGAIN + 10 * MIN), fix(AGAIN + 11 * MIN, 30)];
  await view.rerender(
    <GolfLive track={withFixes(...fixes)} now={now} fetchFn={noCourses} />,
  );
  const kept = loadGolfRound();
  expect(kept?.holes[0].strokes).toBe(2);
  expect(
    kept !== null &&
      golfBelongsToRun(kept, fixes[0].timeMs, fixes[1].timeMs, AGAIN + 12 * MIN),
  ).toBe(true);
});

test("«Discard»: gone from the file, and a new round can start", async () => {
  left();
  await open();
  await touch("Discard");
  expect(loadGolfRound()).toBeNull();
  expect(screen.queryByTestId("golf-live")).toBeNull();
});

test("closed again with the question open: asked again", async () => {
  const round = left();
  const view = await open();
  await view.unmount();
  await open();
  expect(alert).toHaveBeenCalledTimes(2);
  expect(loadGolfRound()).toEqual(round);
});

test("nothing marked on it, or no round: nothing is asked", async () => {
  const first = await open();
  await first.unmount();
  saveGolfRound(setGolfPar(newGolfRound(T0, 18), 1, 4));
  await open();
  expect(alert).not.toHaveBeenCalled();
});

test("the round of this recording goes on without a question", async () => {
  saveGolfRound(golfStroke(newGolfRound(AGAIN - MIN, 9)));
  await open();
  expect(alert).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Stroke: 1")).toBeTruthy();
});

test("the end of another recording asks nothing and leaves the round", async () => {
  const round = left();
  const track = withFixes(fix(AGAIN), fix(AGAIN + MIN, 30));
  await render(
    <GolfEnd run={{ version: 1, route: [], track, status: "stopped" }} now={now} />,
  );
  expect(alert).not.toHaveBeenCalled();
  expect(loadGolfRound()).toEqual(round);
});

test("a fairway alone is marked, a par alone is not", () => {
  const par4 = setGolfPar(newGolfRound(T0, 9), 1, 4);
  expect(golfMarked(par4)).toBe(false);
  expect(golfMarked(golfFairway(par4, true))).toBe(true);
  expect(golfMarked(golfFairway(par4, false))).toBe(true);
});
