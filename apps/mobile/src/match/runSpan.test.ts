import { FREE_ROUTE } from "../navigation/freeRun";
import { emptyTrack, type Track, type TrackFix } from "../navigation/trackRecorder";
import { RESUME_WITHIN_MS, startRun } from "../navigation/trackStore";
import { runSpan } from "./runSpan";

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const files = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
).files;

const MIN = 60_000;
const T0 = 1_766_660_000_000;

function fix(atMs: number, northM = 0): TrackFix {
  return { point: [46.0122 + northM / 111_195, 11.2986], timeMs: atMs, accuracyM: 5 };
}

beforeEach(() => {
  files.clear();
});

test("a track with fixes gives its own first and last fix", () => {
  const track: Track = { ...emptyTrack(), fixes: [fix(T0), fix(T0 + MIN, 50)] };
  expect(runSpan(track, T0 + 2 * MIN)).toEqual([T0, T0 + MIN]);
});

test("an empty track and no run in the file give none", () => {
  expect(runSpan(emptyTrack(), T0)).toEqual([null, null]);
});

test("an empty track gives the span of the stopped run the recorder goes on with", () => {
  const run = startRun(FREE_ROUTE, T0);
  run.onFix(fix(T0 + MIN), false);
  run.onFix(fix(T0 + 40 * MIN, 80), false);
  run.stop();
  expect(runSpan(emptyTrack(), T0 + 41 * MIN)).toEqual([T0 + MIN, T0 + 41 * MIN]);
  // From the file, the recording goes on until now.
  expect(runSpan(emptyTrack(), T0 + 40 * MIN + RESUME_WITHIN_MS)).toEqual([
    T0 + MIN,
    T0 + 40 * MIN + RESUME_WITHIN_MS,
  ]);
  // Later the recorder starts a new track: so does the match.
  expect(runSpan(emptyTrack(), T0 + 40 * MIN + RESUME_WITHIN_MS + 1)).toEqual([
    null,
    null,
  ]);
});
