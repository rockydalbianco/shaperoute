/**
 * The figure beside each exercise and its guide (TASK-411 part E,
 * ADR-0341, the user's «Omino nell'app»): the figure moves, or stays still
 * with «Reduce Motion»; «ⓘ» on a tile or a row of the search opens the
 * guide, three steps and a warning, with «Add to workout»; during a
 * workout «ⓘ» beside the exercise opens it too, and «‹» goes back.
 */
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { AccessibilityInfo, Animated } from "react-native";

import { GYM_EXERCISES } from "./catalog";
import { exercisesOf } from "./ExerciseGrid";
import { ExerciseFigure } from "./ExerciseFigure";
import { ExerciseGuide } from "./ExerciseGuide";
import { ExercisePicker } from "./ExercisePicker";
import { GUIDES_EN } from "./guides/en";
import { MOVES } from "./moves";
import { TIPS_EN } from "./tips/en";
import { TIPS_IT } from "./tips/it";
import { chooseExercise, newWorkout } from "./workout";
import { WorkoutScreen } from "./WorkoutScreen";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// The switch of the figure enlarged (TASK-636 part A): off, as shipped,
// unless a test turns it on.
let mockZoomOn = false;
// The switch of «Tips» and «Make it easier» (TASK-636 part B): the same.
let mockTipsOn = false;
jest.mock("./guideFlags", () => ({
  get FIGURE_ZOOM_ON() {
    return mockZoomOn;
  },
  get GUIDE_TIPS_ON() {
    return mockTipsOn;
  },
}));

const T0 = Date.UTC(2026, 10, 7, 9);

const PLANK = GYM_EXERCISES.find((exercise) => exercise.key === "plank")!;

afterEach(() => {
  mockZoomOn = false;
  mockTipsOn = false;
});

afterEach(() => jest.restoreAllMocks());

function reduceMotion(on: boolean) {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(on);
}

test("the figure moves on a loop, and stops when it goes", async () => {
  reduceMotion(false);
  const stop = jest.fn();
  const loop = jest
    .spyOn(Animated, "loop")
    .mockReturnValue({ start: jest.fn(), stop, reset: jest.fn() });
  const { unmount } = await render(
    <ExerciseFigure move={MOVES.squat} size={80} testID="figure" />,
  );
  await act(async () => {});
  expect(loop).toHaveBeenCalledTimes(1);
  // A picture only: the name beside it is what the screen reader says.
  expect(screen.getByTestId("figure", { includeHiddenElements: true })).toHaveProp(
    "accessibilityElementsHidden",
    true,
  );
  await unmount();
  expect(stop).toHaveBeenCalled();
});

test("with «Reduce Motion» the figure stays still", async () => {
  reduceMotion(true);
  const loop = jest.spyOn(Animated, "loop");
  await render(<ExerciseFigure move={MOVES.squat} size={80} />);
  await act(async () => {});
  // It may have started before the phone answered; it is not running now.
  const started = loop.mock.results.length;
  await act(async () => {});
  expect(loop.mock.results.length).toBe(started);
  await render(<ExerciseFigure move={MOVES.curl} size={80} still />);
  expect(loop.mock.results.length).toBe(started);
});

test("every tile of a group has its figure and «ⓘ»", async () => {
  reduceMotion(true);
  await render(<ExercisePicker onPick={jest.fn()} onClose={jest.fn()} />);
  await fireEvent.press(screen.getByTestId("group-arms"));
  const grid = screen.getByTestId("machine-grid-arms");
  for (const exercise of exercisesOf("arms")) {
    expect(within(grid).getByTestId(`guide-open-${exercise.key}`)).toHaveProp(
      "accessibilityLabel",
      `How to do it: ${exercise.names.en}`,
    );
  }
});

test("«ⓘ» on a tile opens the guide; «Add to workout» picks it", async () => {
  reduceMotion(true);
  const onPick = jest.fn();
  await render(<ExercisePicker onPick={onPick} onClose={jest.fn()} />);
  await fireEvent.press(screen.getByTestId("group-chest"));
  await fireEvent.press(screen.getByTestId("guide-open-bench_press"));
  const guide = screen.getByTestId("guide-bench_press");
  const [first, second, third, warning] = GUIDES_EN.bench_press;
  for (const step of [first, second, third]) {
    expect(within(guide).getByText(step)).toBeOnTheScreen();
  }
  expect(screen.getByTestId("guide-watch-out")).toHaveTextContent(
    `⚠︎ Watch out${warning}`,
  );
  expect(
    screen.getByTestId("guide-figure", { includeHiddenElements: true }),
  ).toBeTruthy();
  // Back to the group's tiles, then the guide again and «Add to workout».
  await fireEvent.press(screen.getByTestId("guide-back"));
  expect(screen.getByTestId("machine-grid-chest")).toBeOnTheScreen();
  expect(onPick).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId("guide-open-bench_press"));
  await fireEvent.press(screen.getByTestId("guide-add"));
  expect(onPick).toHaveBeenCalledWith({ exercise: "bench_press", kind: "load" });
});

test("a row of the search has «ⓘ» too", async () => {
  reduceMotion(true);
  await render(<ExercisePicker onPick={jest.fn()} onClose={jest.fn()} />);
  await fireEvent.changeText(screen.getByTestId("exercise-search"), "plank");
  await fireEvent.press(screen.getByTestId("guide-open-side_plank"));
  expect(screen.getByText(GUIDES_EN.side_plank[0])).toBeOnTheScreen();
});

test("during a workout «ⓘ» beside the exercise opens its guide, «‹» goes back", async () => {
  reduceMotion(true);
  const workout = chooseExercise(
    newWorkout("w1", T0),
    { exercise: "deadlift", kind: "load" },
    T0,
  );
  await render(<WorkoutScreen workout={workout} nowMs={T0} />);
  await fireEvent.press(screen.getByTestId("guide-open-deadlift"));
  expect(screen.getByText(GUIDES_EN.deadlift[0])).toBeOnTheScreen();
  // Only the way to go back: nothing to add, the exercise is under way.
  expect(screen.queryByTestId("guide-add")).toBeNull();
  await fireEvent.press(screen.getByTestId("guide-back"));
  expect(screen.getByTestId("gym-set")).toBeOnTheScreen();
});

test("an exercise of one's own has no guide during the workout", async () => {
  reduceMotion(true);
  const workout = chooseExercise(
    newWorkout("w1", T0),
    { name: "Tyre flip", kind: "bodyweight" },
    T0,
  );
  await render(<WorkoutScreen workout={workout} nowMs={T0} />);
  expect(screen.getByText("Tyre flip")).toBeOnTheScreen();
  expect(screen.queryByTestId(/^guide-open-/)).toBeNull();
});

/** A round of a move with no time of its own, in milliseconds. */
const LAP = 2400;

/** The figure's clock and its rounds, as `Animated` was asked for them. */
function watchClock() {
  const stop = jest.fn();
  const start = jest.fn();
  const loop = jest
    .spyOn(Animated, "loop")
    .mockReturnValue({ start, stop, reset: jest.fn() });
  const timing = jest.spyOn(Animated, "timing");
  return {
    loop,
    timing,
    stop,
    start,
    clock: () => timing.mock.calls[0][0] as Animated.Value,
    durations: () => timing.mock.calls.map(([, config]) => config.duration),
  };
}

test("a figure told nothing more runs as it always has", async () => {
  reduceMotion(false);
  const { loop, durations, start } = watchClock();
  await render(<ExerciseFigure move={MOVES.squat} size={80} />);
  await act(async () => {});
  expect(loop).toHaveBeenCalledTimes(1);
  expect(start).toHaveBeenCalledTimes(1);
  // One round in the move's own time, from the first pose.
  expect(durations()).toEqual([LAP]);
});

test("a paused figure holds, and goes on from where it was (TASK-636 A)", async () => {
  reduceMotion(false);
  const { loop, durations, stop, clock } = watchClock();
  const { rerender } = await render(<ExerciseFigure move={MOVES.squat} size={80} />);
  await act(async () => {});
  await rerender(<ExerciseFigure move={MOVES.squat} size={80} paused />);
  expect(stop).toHaveBeenCalledTimes(1);
  expect(loop).toHaveBeenCalledTimes(1);
  // Held a quarter of the way round.
  await act(() => clock().setValue(0.25));
  await rerender(<ExerciseFigure move={MOVES.squat} size={80} />);
  // The three quarters left, not a round from the first pose.
  expect(durations()).toEqual([LAP, LAP * 0.75]);
  expect(loop).toHaveBeenCalledTimes(1);
});

test("a figure at half pace takes twice as long, from where it is", async () => {
  reduceMotion(false);
  const { durations, clock } = watchClock();
  const { rerender } = await render(<ExerciseFigure move={MOVES.squat} size={80} />);
  await act(async () => {});
  await act(() => clock().setValue(0.5));
  await rerender(<ExerciseFigure move={MOVES.squat} size={80} speed={0.5} />);
  expect(durations()).toEqual([LAP, LAP * 2 * 0.5]);
});

test("with the switch off the guide's figure is not a button", async () => {
  reduceMotion(true);
  await render(<ExercisePicker onPick={jest.fn()} onClose={jest.fn()} />);
  await fireEvent.changeText(screen.getByTestId("exercise-search"), "plank");
  await fireEvent.press(screen.getByTestId("guide-open-side_plank"));
  expect(
    screen.getByTestId("guide-figure", { includeHiddenElements: true }),
  ).toBeOnTheScreen();
  expect(screen.queryByTestId("guide-figure-enlarge")).toBeNull();
  expect(screen.queryByLabelText("Enlarge")).toBeNull();
});

test("with the switch on a touch on the figure opens it big, «Close» goes back", async () => {
  mockZoomOn = true;
  reduceMotion(true);
  await render(<ExercisePicker onPick={jest.fn()} onClose={jest.fn()} />);
  await fireEvent.changeText(screen.getByTestId("exercise-search"), "plank");
  await fireEvent.press(screen.getByTestId("guide-open-side_plank"));
  expect(screen.queryByTestId("figure-zoom")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Enlarge" }));
  expect(screen.getByTestId("figure-zoom")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("figure-zoom-close"));
  expect(screen.queryByTestId("figure-zoom")).toBeNull();
  // The guide is still there, under it.
  expect(screen.getByText(GUIDES_EN.side_plank[0])).toBeOnTheScreen();
});

async function openGuide(key: string) {
  reduceMotion(true);
  await render(<ExercisePicker onPick={jest.fn()} onClose={jest.fn()} />);
  await fireEvent.changeText(screen.getByTestId("exercise-search"), "plank");
  await fireEvent.press(screen.getByTestId(`guide-open-${key}`));
}

test("with the switch off the guide has no tips (TASK-636 B)", async () => {
  await openGuide("side_plank");
  expect(screen.getByTestId("guide-watch-out")).toBeOnTheScreen();
  expect(screen.queryByTestId("guide-tips")).toBeNull();
  expect(screen.queryByTestId("guide-easier")).toBeNull();
  expect(screen.queryByText(TIPS_EN.side_plank[0])).toBeNull();
});

test("with the switch on «Tips» and «Make it easier» come under «Watch out»", async () => {
  mockTipsOn = true;
  await openGuide("side_plank");
  const tips = screen.getByTestId("guide-tips");
  expect(within(tips).getByRole("header", { name: "Tips" })).toBeOnTheScreen();
  expect(within(tips).getByText(TIPS_EN.side_plank[0])).toBeOnTheScreen();
  expect(within(tips).getByText(TIPS_EN.side_plank[1])).toBeOnTheScreen();
  expect(within(tips).queryByText(TIPS_EN.side_plank[2])).toBeNull();
  const easier = screen.getByTestId("guide-easier");
  expect(
    within(easier).getByRole("header", { name: "Make it easier" }),
  ).toBeOnTheScreen();
  expect(within(easier).getByText(TIPS_EN.side_plank[2])).toBeOnTheScreen();
  // In the order of the page: the warning, the tips, the easier way.
  const order = screen
    .getAllByTestId(/^guide-(watch-out|tips|easier)$/)
    .map((node) => node.props.testID);
  expect(order).toEqual(["guide-watch-out", "guide-tips", "guide-easier"]);
});

test("the tips are in the language of the guide", async () => {
  mockTipsOn = true;
  reduceMotion(true);
  await render(<ExerciseGuide exercise={PLANK} language="it" onBack={jest.fn()} />);
  expect(screen.getByText(TIPS_IT.plank[0])).toBeOnTheScreen();
  expect(screen.getByText(TIPS_IT.plank[2])).toBeOnTheScreen();
  expect(screen.queryByText(TIPS_EN.plank[0])).toBeNull();
});

test("an exercise without tips shows neither section, switch on", async () => {
  mockTipsOn = true;
  reduceMotion(true);
  await render(
    <ExerciseGuide
      exercise={{ ...PLANK, key: "not_written_yet" }}
      language="en"
      onBack={jest.fn()}
    />,
  );
  expect(screen.getByTestId("guide-not_written_yet")).toBeOnTheScreen();
  expect(screen.queryByTestId("guide-tips")).toBeNull();
  expect(screen.queryByTestId("guide-easier")).toBeNull();
});
