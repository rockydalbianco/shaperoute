import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, AppState, type AppStateStatus } from "react-native";

import { MOTIONS } from "./motions";
import { stepsOf, TURN_MS } from "./sessionRun";
import { SessionScreen } from "./SessionScreen";
import { type PilatesSession, planOf, sessionByKey } from "./sessions";
import { exerciseName } from "./texts";

// TASK-676 part D1: the screen of a pilates session, which nothing opens yet.

jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

const mockPlayed: string[] = [];
jest.mock("../stretch/chime", () => ({
  chime: () => mockPlayed.push("ding"),
  tick: () => mockPlayed.push("tick"),
}));

const HIDDEN = { includeHiddenElements: true };
/** Two exercises: one on both sides, then one on one side. */
const SHORT: PilatesSession = {
  key: "pilates_firstSteps",
  tool: "mat",
  level: "gentle",
  minutes: 1,
  exercises: ["singleLegCircles", "spineStretch"],
};
const STEPS = stepsOf(planOf(SHORT));
/** One side of an exercise, in milliseconds. */
const sideMs = (index: number) => STEPS[index].reps * STEPS[index].exercise.repMs;

const onSave = jest.fn();
const onLeave = jest.fn();
let appState: (state: AppStateStatus) => void;
let said: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibility>;

beforeEach(() => {
  jest.useFakeTimers();
  mockPlayed.length = 0;
  onSave.mockClear();
  onLeave.mockClear();
  said = jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockImplementation(() => {});
  const listeners = new Set<(state: AppStateStatus) => void>();
  appState = (state) => listeners.forEach((tell) => tell(state));
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, tell) => {
    listeners.add(tell);
    return { remove: () => listeners.delete(tell) } as never;
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const press = (name: string) =>
  act(async () => {
    fireEvent.press(screen.getByRole("button", { name }));
  });
const open = (session: PilatesSession = SHORT) =>
  render(<SessionScreen session={session} onSave={onSave} onLeave={onLeave} />);

test("it opens getting ready, and waits for the touch", async () => {
  await open();
  expect(screen.getByRole("header", { name: "Single leg circles" })).toBeOnTheScreen();
  expect(screen.getByText(`1 of ${STEPS.length}`)).toBeOnTheScreen();
  expect(screen.getByLabelText("You need: Mat")).toBeOnTheScreen();
  expect(screen.getByLabelText("Position: On your back")).toBeOnTheScreen();
  expect(
    screen.getByLabelText(`How many: ${STEPS[0].reps} slow reps, each side`),
  ).toBeOnTheScreen();
  expect(
    screen.getByText("Reps follow the figure. Pause if you need more time."),
  ).toBeOnTheScreen();
  await wait(60_000);
  expect(screen.getByRole("button", { name: "Start when ready" })).toBeOnTheScreen();
  expect(screen.getByText("0:00")).toBeOnTheScreen();
  expect(mockPlayed).toEqual([]);
});

test("the count, the breath and its line follow the figure", async () => {
  await open();
  await press("Start when ready");
  expect(mockPlayed).toEqual(["tick"]);
  expect(screen.getByLabelText(`Reps: 1 of ${STEPS[0].reps}`)).toBeOnTheScreen();
  expect(screen.getByText("Right side")).toBeOnTheScreen();
  expect(screen.getByText("Breathe in")).toBeOnTheScreen();
  expect(screen.getByText("Start the circle across your body")).toBeOnTheScreen();
  await wait(2_700);
  expect(screen.getByText("Breathe out")).toBeOnTheScreen();
  expect(screen.getByText("Close the circle, hips still")).toBeOnTheScreen();
  await wait(2_500);
  expect(screen.getByLabelText(`Reps: 2 of ${STEPS[0].reps}`)).toBeOnTheScreen();
  expect(screen.getByText("Next: Spine stretch forward")).toBeOnTheScreen();
});

test("both sides, then the next exercise waits", async () => {
  await open();
  await press("Start when ready");
  await wait(sideMs(0) + 200);
  expect(screen.getByText("Switch sides")).toBeOnTheScreen();
  expect(screen.getByText("Left side")).toBeOnTheScreen();
  expect(said).toHaveBeenLastCalledWith("Switch sides");
  await wait(TURN_MS);
  expect(screen.queryByText("Switch sides")).toBeNull();
  expect(screen.getByLabelText(`Reps: 1 of ${STEPS[0].reps}`)).toBeOnTheScreen();
  await wait(sideMs(0) + 200);
  expect(
    screen.getByRole("header", { name: "Spine stretch forward" }),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Start when ready" })).toBeOnTheScreen();
  expect(said).toHaveBeenLastCalledWith("Spine stretch forward");
  expect(mockPlayed).toEqual(["tick", "ding", "tick", "ding"]);
});

test("out of the app it pauses, and waits for «Resume»", async () => {
  await open();
  await press("Start when ready");
  await wait(6_000);
  await act(async () => appState("background"));
  await wait(60_000);
  await act(async () => appState("active"));
  expect(screen.getByLabelText(`Reps: 2 of ${STEPS[0].reps}`)).toBeOnTheScreen();
  expect(screen.getByText("0:06")).toBeOnTheScreen();
  await press("Resume");
  await wait(4_500);
  expect(screen.getByLabelText(`Reps: 3 of ${STEPS[0].reps}`)).toBeOnTheScreen();
});

test("away while getting ready, the clock stops and goes on by itself", async () => {
  await open();
  await press("Start when ready");
  await wait(2_000);
  await press("Next");
  await act(async () => appState("background"));
  await wait(60_000);
  await act(async () => appState("active"));
  await wait(3_000);
  expect(screen.getByText("0:05")).toBeOnTheScreen();
});

test("«Previous» goes back and «Skip this exercise» goes on", async () => {
  await open();
  await press("Skip this exercise");
  await press("Start when ready");
  await press("Previous");
  expect(screen.getByRole("header", { name: "Single leg circles" })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Start when ready" })).toBeOnTheScreen();
});

/** The session closed after the first exercise, both sides. */
async function closeAfterOne() {
  await open();
  await press("Start when ready");
  await wait(2 * sideMs(0) + TURN_MS + 500);
  await press("Close");
}

test("at the end its numbers, and «Save» tells what it was once", async () => {
  await closeAfterOne();
  expect(screen.getByRole("header", { name: "Session done" })).toBeOnTheScreen();
  expect(screen.getByText("First steps · Mat")).toBeOnTheScreen();
  expect(screen.getByLabelText("Exercises: 1")).toBeOnTheScreen();
  expect(screen.getByLabelText(`Reps: ${2 * STEPS[0].reps}`)).toBeOnTheScreen();
  expect(screen.getByLabelText(/^Time: \d+:\d\d$/)).toBeOnTheScreen();
  expect(screen.queryByText("Avg heart rate")).toBeNull();
  const button = screen.getByRole("button", { name: "Save" });
  await act(async () => {
    fireEvent.press(button);
    fireEvent.press(button);
  });
  expect(onSave).toHaveBeenCalledTimes(1);
  expect(onSave).toHaveBeenCalledWith(
    expect.objectContaining({
      routine: "pilates_firstSteps",
      minutes: 1,
      exercises: 1,
      pauses: [],
    }),
  );
  expect(onLeave).toHaveBeenCalledTimes(1);
});

test("«Discard» leaves and keeps nothing", async () => {
  await closeAfterOne();
  await press("Discard");
  expect(onSave).not.toHaveBeenCalled();
  expect(onLeave).toHaveBeenCalledTimes(1);
});

test("closed or skipped with no exercise done to its end, it just leaves", async () => {
  await open();
  await press("Close");
  expect(onLeave).toHaveBeenCalledTimes(1);
  await screen.unmount();
  await open();
  await press("Start when ready");
  await wait(6_000);
  await press("Close");
  expect(onLeave).toHaveBeenCalledTimes(2);
  await screen.unmount();
  await open();
  for (const _ of STEPS) {
    await press("Skip this exercise");
  }
  expect(onLeave).toHaveBeenCalledTimes(3);
  expect(screen.queryByText("Session done")).toBeNull();
  expect(onSave).not.toHaveBeenCalled();
});

test("one figure on the screen at any time", async () => {
  await open();
  const figures = () => screen.getAllByTestId("pilates-figure", HIDDEN);
  expect(figures()).toHaveLength(1);
  await press("Start when ready");
  expect(figures()).toHaveLength(1);
  await wait(2 * sideMs(0) + TURN_MS + 500);
  await press("Close");
  expect(figures()).toHaveLength(1);
});

test("no timer is left when it goes", async () => {
  await open();
  await press("Start when ready");
  await screen.unmount();
  const sounds = mockPlayed.length;
  await wait(sideMs(0) + 1_000);
  expect(mockPlayed).toHaveLength(sounds);
});

test("every exercise has its figure and its name", () => {
  const session = sessionByKey("pilates_reformerFull");
  for (const { exercise } of [...STEPS, ...stepsOf(planOf(session!))]) {
    expect(MOTIONS[exercise.key]).toBeDefined();
    expect(exerciseName(exercise.key)).not.toBeNull();
  }
});
