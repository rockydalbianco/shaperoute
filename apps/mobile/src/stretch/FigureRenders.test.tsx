import { fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import { Animated, Pressable } from "react-native";

import { ALL_EXERCISES } from "./allExercises";
import { PoseFigure } from "./CategoryTile";
import type { Exercise } from "./exercises";

// The seconds of a screen around the figure do not draw it again
// (TASK-535 part A): the stretching screen counts down once a second and
// gives the figure the same pose, breath and side each time.

const SIDE = ALL_EXERCISES.find((exercise) => exercise.front === undefined) as Exercise;
const FRONT = ALL_EXERCISES.find(
  (exercise) => exercise.front !== undefined,
) as Exercise;

/** A screen that is drawn again each «second», the figure inside unchanged;
 * «next» gives the figure another exercise. */
function Counting({ first, next }: { first: Exercise; next: Exercise }) {
  const [, setSeconds] = useState(0);
  const [exercise, setExercise] = useState(first);
  return (
    <>
      <Pressable testID="tick" onPress={() => setSeconds((s) => s + 1)} />
      <Pressable testID="next" onPress={() => setExercise(next)} />
      <PoseFigure exercise={exercise} height={200} breathing />
    </>
  );
}

afterEach(() => jest.restoreAllMocks());

test.each([
  ["from the side", SIDE],
  ["from the front", FRONT],
])("the figure %s is not drawn again by the seconds around it", async (_, exercise) => {
  const other = ALL_EXERCISES.find(
    (one) =>
      one !== exercise && (one.front === undefined) === (exercise.front === undefined),
  ) as Exercise;
  await render(<Counting first={exercise} next={other} />);
  const interpolate = jest.spyOn(Animated.Value.prototype, "interpolate");
  for (let i = 0; i < 10; i += 1) {
    await fireEvent.press(screen.getByTestId("tick"));
  }
  // Ten seconds: not one node of the figure made again.
  expect(interpolate).not.toHaveBeenCalled();

  // A new exercise moves it, as before.
  await fireEvent.press(screen.getByTestId("next"));
  expect(interpolate).toHaveBeenCalled();
});

test("a still figure is in its pose at once, without coming in standing", async () => {
  const timing = jest.spyOn(Animated, "timing");
  await render(<PoseFigure exercise={SIDE} height={56} still />);
  await render(<PoseFigure exercise={FRONT} height={56} still />);
  // No move to its pose: only the breath settling, which is still too.
  const moves = timing.mock.calls.filter(([, config]) => config.toValue !== 0);
  expect(moves).toHaveLength(0);
});
