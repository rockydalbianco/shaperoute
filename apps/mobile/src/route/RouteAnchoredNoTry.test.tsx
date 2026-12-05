import type { RouteRequest, RouteResult } from "@shaperoute/shared-types";
import result from "@shaperoute/shared-types/fixtures/route-result.json";
import { render, screen } from "@testing-library/react-native";

import { betterDistanceM, isAnchored } from "./betterDistance";
import { choicesOf } from "./choices";
import { RouteOutcome } from "./RoutePanel";
import type { AnyRouteRequest } from "./useRouteRequest";

// A figure anchored where it is on the map (TASK-347 part D, ADR-0300): no
// «Try N km», which would rescale it, under its route or under a problem;
// and a shape of the catalogue anchored says its score as a drawing does.

const HEART: RouteRequest = {
  start: [46.0671, 11.1214],
  shape: "heart",
  distance_m: 5000,
  activity: "running",
};
const ANCHORED: RouteRequest = { ...HEART, placement: "anchored" };
const WHOLE = result as unknown as RouteResult;
const ALONE: RouteResult = { ...WHOLE, similarity: 0.81, alternatives: [] };

function failed(request: AnyRouteRequest) {
  return (
    <RouteOutcome
      view={{
        status: "failed",
        request,
        problem: {
          kind: "api_error",
          code: "shape_not_drawable",
          message: "no",
          suggested_distance_m: 7000,
        },
      }}
      onCancel={jest.fn()}
      exporting={{ status: "idle" }}
      onExport={jest.fn()}
      onTryDistance={jest.fn()}
      onPickShape={jest.fn()}
      onStart={jest.fn()}
      onSignal={jest.fn()}
    />
  );
}

function done(request: AnyRouteRequest, route: RouteResult) {
  return (
    <RouteOutcome
      view={{ status: "done", request, result: route }}
      onCancel={jest.fn()}
      exporting={{ status: "idle" }}
      onExport={jest.fn()}
      onTryDistance={jest.fn()}
      onPickShape={jest.fn()}
      onStart={jest.fn()}
      onSignal={jest.fn()}
      choices={choicesOf(route)}
      chosen={0}
    />
  );
}

test("an anchored request is told from a free one", () => {
  expect(isAnchored(ANCHORED)).toBe(true);
  expect(isAnchored(HEART)).toBe(false);
  expect(isAnchored({ ...HEART, placement: "free" })).toBe(false);
});

test("no better distance is offered for an anchored figure", () => {
  const advising: RouteResult = { ...ALONE, better_distance_m: 7000 };
  expect(betterDistanceM(advising, HEART)).toBe(7000);
  expect(betterDistanceM(advising, ANCHORED)).toBeNull();
});

test("under a problem, «Try» is offered for a free figure, never an anchored one", async () => {
  await render(failed(HEART));
  expect(screen.getByText("Try 7 km")).toBeTruthy();
  await render(failed(ANCHORED));
  expect(screen.queryByText("Try 7 km")).toBeNull();
});

test("a shape anchored on the map says how closely the roads follow it", async () => {
  await render(done(ANCHORED, ALONE));
  expect(screen.getByTestId("route-score")).toHaveTextContent(
    "Roads follow your drawing: 81%",
  );
  await render(done(HEART, ALONE));
  expect(screen.queryByTestId("route-score")).toBeNull();
});
