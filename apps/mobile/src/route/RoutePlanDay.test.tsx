import type { RouteRequest } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { PlanDay } from "./drawShapeDoor";
import { RouteOutcome } from "./RoutePanel";

// TASK-600 part C (ADR-0466): under a shape of a plan's run that does not
// fit, «Try the circle» and «Record freely», no «Try 7 km»; with the switch
// off, the problem is as it always was.

let mockShapesOn = false;
jest.mock("../gym/shapePlansOn", () => ({
  get SHAPE_PLANS_ON() {
    return mockShapesOn;
  },
}));

afterEach(() => {
  mockShapesOn = false;
});

const HEART: RouteRequest = {
  start: [46.0671, 11.1214],
  shape: "heart",
  distance_m: 4000,
  activity: "running",
};
const HEART_DAY: PlanDay = {
  shape: { kind: "shape", shape: "heart" },
  metres: 4000,
  on: "2026-12-08",
};

function failed(onPickShape: (shape: string) => void, onRecordFreely: () => void) {
  return (
    <RouteOutcome
      view={{
        status: "failed",
        request: HEART,
        problem: {
          kind: "api_error",
          code: "shape_not_drawable",
          message: "no",
          suggested_distance_m: 7000,
        },
      }}
      planDay={HEART_DAY}
      onRecordFreely={onRecordFreely}
      onCancel={jest.fn()}
      exporting={{ status: "idle" }}
      onExport={jest.fn()}
      onTryDistance={jest.fn()}
      onPickShape={onPickShape}
      onStart={jest.fn()}
      onSignal={jest.fn()}
    />
  );
}

test("with the switch off: «Try 7 km», as always", async () => {
  await render(failed(jest.fn(), jest.fn()));
  expect(screen.getByText("Try 7 km")).toBeTruthy();
  expect(screen.queryByTestId("plan-day-circle")).toBeNull();
  expect(screen.queryByTestId("plan-day-record-freely")).toBeNull();
});

test("a plan's run: the circle first, then «Record freely», never 7 km", async () => {
  mockShapesOn = true;
  const onPickShape = jest.fn();
  const onRecordFreely = jest.fn();
  await render(failed(onPickShape, onRecordFreely));
  expect(screen.queryByText("Try 7 km")).toBeNull();
  expect(
    screen.getByText(
      "This shape does not fit the roads here. The circle almost always does.",
    ),
  ).toBeTruthy();
  fireEvent.press(screen.getByTestId("plan-day-circle"));
  expect(onPickShape).toHaveBeenCalledWith("circle");
  fireEvent.press(screen.getByTestId("plan-day-record-freely"));
  expect(onRecordFreely).toHaveBeenCalled();
});
