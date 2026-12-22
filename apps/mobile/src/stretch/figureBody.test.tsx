import { render, screen } from "@testing-library/react-native";

import { PREVENTION_EXERCISES } from "../prevention/exercisesPrevention";
import { color } from "../theme/tokens";
import { ALL_EXERCISES } from "./allExercises";
import { Figure } from "./Figure";
import { partOf, WORKING_MIN_DEGREES, workingOf } from "./figureBody";
import { FigureFront } from "./FigureFront";
import { BREATH_MAX_DEGREES, type Breath, STAND } from "./poses";
import { FRONT_STAND, type FrontPose } from "./posesFront";

// The «full» look (TASK-634 part B): only for the exercises that ask for
// it, and every other figure as it always was.

const SWING: Breath = { thighNear: 40, shinNear: 40 };
const HELD: Breath = { torso: -8, head: -8 };
const ABOVE: FrontPose = { ...FRONT_STAND, above: true };

// The figure is hidden from the screen readers: its words say the exercise.
const HIDDEN = { includeHiddenElements: true };

/** Whether anything drawn on the screen is in `fill`. */
function drawnIn(fill: string): boolean {
  return JSON.stringify(screen.toJSON()).includes(fill);
}

test("a part is a limb or the torso, whichever side; the head is none", () => {
  expect(partOf("thighFar")).toBe("thigh");
  expect(partOf("forearmLeft")).toBe("forearm");
  expect(partOf("torso")).toBe("torso");
  expect(partOf("head")).toBeNull();
});

test("only what a movement swings works: a held pose's breath does not", () => {
  expect(WORKING_MIN_DEGREES).toBeGreaterThan(BREATH_MAX_DEGREES);
  expect([...workingOf(SWING)]).toEqual(["thighNear", "shinNear"]);
  expect(workingOf(HELD).size).toBe(0);
  expect(workingOf({ head: 90 }).size).toBe(0);
});

test.each([
  ["from the side", <Figure key="s" pose={STAND} breath={SWING} height={200} still />],
  [
    "from the front",
    <FigureFront
      key="f"
      pose={FRONT_STAND}
      breath={{ upperArmLeft: 60 }}
      height={200}
      still
    />,
  ],
])(
  "without the look, the figure %s has no yellow, outline or mat",
  async (_, figure) => {
    await render(figure);
    expect(drawnIn(color.accent)).toBe(false);
    expect(screen.queryByTestId("figure-ghost", HIDDEN)).toBeNull();
    expect(screen.queryByTestId("figure-mat", HIDDEN)).toBeNull();
  },
);

test("the full figure from the side: the part that works in yellow, its end behind", async () => {
  await render(
    <Figure pose={STAND} breath={SWING} height={200} look="full" mat still />,
  );
  expect(drawnIn(color.accent)).toBe(true);
  expect(screen.getByTestId("figure-ghost", HIDDEN)).toBeTruthy();
  expect(screen.getByTestId("figure-mat", HIDDEN)).toBeTruthy();
});

test("the full figure from the front, and its mat when seen from above", async () => {
  await render(
    <FigureFront
      pose={ABOVE}
      breath={{ upperArmLeft: 60, forearmLeft: 60 }}
      height={200}
      look="full"
      mat
      still
    />,
  );
  expect(drawnIn(color.accent)).toBe(true);
  expect(screen.getByTestId("figure-ghost", HIDDEN)).toBeTruthy();
  const mat = screen.getByTestId("figure-mat", HIDDEN);
  // The whole mat, not a line: taller than a tenth of the figure.
  const style = Object.assign({}, ...[mat.props.style].flat(3));
  expect(style.height).toBeGreaterThan(20);
});

test("a held pose in the full look is a body with no yellow and no outline", async () => {
  await render(<Figure pose={STAND} breath={HELD} height={200} look="full" still />);
  expect(drawnIn(color.accent)).toBe(false);
  expect(screen.queryByTestId("figure-ghost", HIDDEN)).toBeNull();
});

test("the yellow never stands alone: it has an edge in the text's colour", async () => {
  // #FFD02B is 1.4:1 on a light background; the edge gives the shape.
  await render(<Figure pose={STAND} breath={SWING} height={200} look="full" still />);
  const drawn = JSON.stringify(screen.toJSON());
  const yellow = drawn.split(color.accent).length - 1;
  expect(yellow).toBeGreaterThan(0);
  expect(drawn.split(color.text).length - 1).toBeGreaterThan(yellow);
});

test("«Prevention» asks for the full look; stretching, yoga and the warm-up do not", () => {
  expect(PREVENTION_EXERCISES.every((exercise) => exercise.look === "full")).toBe(true);
  expect(ALL_EXERCISES.some((exercise) => exercise.look !== undefined)).toBe(false);
});
