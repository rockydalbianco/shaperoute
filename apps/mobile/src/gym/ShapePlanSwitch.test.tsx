/**
 * «A shape every run» in the guide (TASK-600, ADR-0466; the texts and the
 * safety note the user approved on 2026-12-08): toward a run of 5 km,
 * 10 km or the half, under the target's chips. Off (SHAPE_PLANS_ON false,
 * until the API is on the server), the page is as it was.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";

import { type Aim, TargetGoalPage } from "./TargetSteps";

let mockShapesOn = false;
jest.mock("./shapePlansOn", () => ({
  get SHAPE_PLANS_ON() {
    return mockShapesOn;
  },
}));

const SAFETY =
  "The shape changes the route, not the plan: each run is the plan's distance, within 10%. If something hurts, stop and rest. This plan does not replace a doctor or a coach.";

async function page(
  aim: Aim,
  {
    door = "run",
    onShapes = jest.fn(),
  }: { door?: "run" | "bike"; onShapes?: jest.Mock } = {},
) {
  await render(
    <TargetGoalPage
      door={door}
      aim={aim}
      onAim={jest.fn()}
      paddle={false}
      onPaddle={jest.fn()}
      pool
      onPool={jest.fn()}
      shapes={false}
      onShapes={onShapes}
    />,
  );
  return onShapes;
}

afterEach(() => {
  mockShapesOn = false;
});

test("off, the page is as it was: no switch, no note", async () => {
  await page({ kind: "distance", metres: 10_000 });
  expect(screen.getByText("Where do you want to get to?")).toBeOnTheScreen();
  expect(screen.queryByTestId("target-shapes")).toBeNull();
  expect(screen.queryByText("A shape every run")).toBeNull();
  expect(screen.queryByText(SAFETY)).toBeNull();
});

test.each([5000, 10_000, 21_097])(
  "on, toward %i m: the switch, its line and the safety note",
  async (metres) => {
    mockShapesOn = true;
    const onShapes = await page({ kind: "distance", metres });
    expect(screen.getByText("A shape every run")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Circles and hearts first, then animals and words. The distances stay the plan's.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("target-shapes-safety")).toHaveTextContent(SAFETY);
    await fireEvent(screen.getByTestId("target-shapes-switch"), "valueChange", true);
    expect(onShapes).toHaveBeenCalledWith(true);
  },
);

test.each([
  [{ kind: "distance", metres: 42_195 }, "run"],
  [{ kind: "distance", metres: 15_000 }, "run"],
  [{ kind: "keepFit" }, "run"],
  [{ kind: "distance", metres: 10_000 }, "bike"],
] as [Aim, "run" | "bike"][])("on, none toward %j by %s", async (aim, door) => {
  mockShapesOn = true;
  await page(aim, { door });
  expect(screen.getByText("Where do you want to get to?")).toBeOnTheScreen();
  expect(screen.queryByTestId("target-shapes")).toBeNull();
});
