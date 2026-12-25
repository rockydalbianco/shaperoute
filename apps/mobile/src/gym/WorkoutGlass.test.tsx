/**
 * The glass buttons of a workout at the gym (TASK-690 part A, ADR-0441):
 * the dock with «Pause» and «Stop», the buttons of a set and of a rest;
 * what they do and how they are called is as before, and with the switch
 * off so is how they look.
 */
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, type ViewStyle } from "react-native";

import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { color, glass, MIN_TAP_SIZE, radius } from "../theme/tokens";
import { useGlassMode } from "../ui/useGlassMode";
import { isPreview } from "../updates/channel";
import { RestPanel } from "./RestPanel";
import { chooseExercise, newWorkout, pauseWorkout, type Workout } from "./workout";
import { WorkoutScreen } from "./WorkoutScreen";

// The real switch, on the copy of the app each channel is. Other switches
// ask it while they load, before a test has chosen: not the preview.
jest.mock("../updates/channel", () => ({
  ...jest.requireActual("../updates/channel"),
  isPreview: jest.fn(() => false),
}));
jest.mock("../ui/useGlassMode", () => ({
  ...jest.requireActual("../ui/useGlassMode"),
  useGlassMode: jest.fn(),
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => {
  class File {
    get exists(): boolean {
      return false;
    }
    create(): void {}
    write(): void {}
    textSync(): string {
      return "";
    }
    delete(): void {}
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

const BENCH = { exercise: "bench_press", kind: "load" } as const;
const NOW = 1_800_000_000_000;
/** The light from above, which only the lit glass has. */
const LIGHT = expect.objectContaining({ inset: true, color: glass.rimTop });

function onChannel(channel: string | null): void {
  const { isPreview: real } =
    jest.requireActual<typeof import("../updates/channel")>("../updates/channel");
  jest.mocked(isPreview).mockReturnValue(real(channel));
}

beforeEach(() => {
  onChannel("preview");
  jest.mocked(useGlassMode).mockReturnValue("glass");
});

function follows(): FollowsDoor {
  return {
    apiUrl: "http://api",
    account: {
      state: { status: "signedIn", session: session as Session },
      sessionEnded: () => {},
    },
    openProfile: () => {},
  } as unknown as FollowsDoor;
}

const benching = () => chooseExercise(newWorkout("gymkey12345", NOW), BENCH, NOW)!;

async function show(workout: Workout = benching()) {
  await render(
    <FollowsContext.Provider value={follows()}>
      <WorkoutScreen workout={workout} nowMs={NOW} apiKey={null} />
    </FollowsContext.Provider>,
  );
}

async function showRest() {
  await render(
    <RestPanel
      rest={{ fromMs: 0, endsMs: 60_000 }}
      nowMs={1_000}
      next={null}
      onShift={() => {}}
      onSkip={() => {}}
      onChoose={() => {}}
    />,
  );
}

const face = (id: string): ViewStyle =>
  StyleSheet.flatten(screen.getByTestId(id).props.style);

test("«Pause» and «Stop» stand in the dock, which takes its own room", async () => {
  await show();
  const dock = face("gym-dock");
  // Never over the page: a set or the rest's time is not under it.
  expect(dock.position).toBeUndefined();
  // A full ground under the glass, for where the glass is only a veil.
  expect(dock.backgroundColor).toBe(color.surface);
  expect(screen.getByTestId("stop-ring", { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Pause" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy();
});

test("a paused workout has «Resume», in the yellow of what comes next", async () => {
  await show(pauseWorkout(benching(), NOW)!);
  expect(screen.getByRole("button", { name: "Resume" })).toBeTruthy();
  expect(face("gym-pause").backgroundColor).toBe(color.accent);
});

test("the buttons of a set are glass, «Log set» keeps its yellow", async () => {
  await show();
  for (const id of ["gym-pause", "gym-minimize", "same-again", "add-exercise"]) {
    expect(face(id).backgroundColor).toBe(color.surfaceRaised);
    expect(face(id).boxShadow).toContainEqual(LIGHT);
  }
  expect(face("log-set").backgroundColor).toBe(color.accent);
  expect(face("log-set").boxShadow).toContainEqual(LIGHT);
  expect(face("set-reps-less").boxShadow).toContainEqual(LIGHT);
  expect(face("set-reps-less")).toMatchObject({
    backgroundColor: color.surfaceRaised,
    borderRadius: radius.pill,
  });
});

test("every button is at least as big as a finger needs", async () => {
  await show();
  for (const id of ["gym-pause", "gym-minimize", "set-reps-less", "set-reps-more"]) {
    const { width, height, minWidth, minHeight } = face(id);
    expect(Number(width ?? minWidth)).toBeGreaterThanOrEqual(MIN_TAP_SIZE);
    expect(Number(height ?? minHeight)).toBeGreaterThanOrEqual(MIN_TAP_SIZE);
  }
  for (const id of ["log-set", "same-again", "add-exercise"]) {
    expect(Number(face(id).minHeight)).toBeGreaterThanOrEqual(MIN_TAP_SIZE);
  }
});

test("without the glass the buttons stand on their full ground", async () => {
  for (const mode of ["solid", "contrast"] as const) {
    jest.mocked(useGlassMode).mockReturnValue(mode);
    await show();
    for (const id of ["gym-pause", "gym-minimize", "same-again", "set-reps-less"]) {
      expect(face(id)).toMatchObject({
        backgroundColor: color.surfaceRaised,
        borderColor: color.borderStrong,
      });
      expect(face(id).boxShadow).toBeUndefined();
    }
    await screen.unmount();
  }
});

test("«+ Exercise» still opens the exercises", async () => {
  await show();
  expect(screen.getAllByTestId("add-exercise")).toHaveLength(1);
  await fireEvent.press(screen.getByTestId("add-exercise"));
  expect(screen.queryByTestId("gym-workout")).toBeNull();
});

test("in a rest «Skip» stands between the two steps, all of glass", async () => {
  await showRest();
  const order = screen
    .getAllByRole("button")
    .map((one) => one.props.testID)
    .slice(0, 3);
  expect(order).toEqual(["rest-less", "rest-skip", "rest-more"]);
  expect(face("rest-less").backgroundColor).toBe(color.surfaceRaised);
  expect(face("rest-less").boxShadow).toContainEqual(LIGHT);
  expect(face("rest-skip").backgroundColor).toBe(color.accent);
});

test.each(["production", null])(
  "on channel %s the workout is as it was",
  async (one) => {
    onChannel(one);
    await show();
    expect(screen.queryByTestId("gym-dock")).toBeNull();
    expect(
      screen.queryByTestId("stop-ring", { includeHiddenElements: true }),
    ).toBeNull();
    expect(screen.getByTestId("stop-fill")).toBeTruthy();
    for (const id of ["gym-pause", "same-again", "add-exercise", "set-reps-less"]) {
      expect(face(id).backgroundColor).toBe(color.surfaceRaised);
      expect(face(id).boxShadow).toBeUndefined();
    }
    expect(face("set-reps-less").borderRadius).toBe(radius.md);
    expect(face("gym-minimize").backgroundColor).toBeUndefined();
  },
);

test.each(["production", null])("on channel %s a rest is as it was", async (one) => {
  onChannel(one);
  await showRest();
  const order = screen
    .getAllByRole("button")
    .map((one) => one.props.testID)
    .slice(0, 3);
  expect(order).toEqual(["rest-less", "rest-more", "rest-skip"]);
  expect(face("rest-less").boxShadow).toBeUndefined();
});
