import { render, screen } from "@testing-library/react-native";

import { LiveViewScreen } from "./LiveViewScreen";
import { EMPTY_VIEW, type LiveViewState } from "./useLiveView";

// «Cheer» under the numbers of a live (TASK-592 part E1): only when the
// opener says whose it is, and only while it goes on.

let mockView: LiveViewState = EMPTY_VIEW;
jest.mock("./useLiveView", () => ({
  ...jest.requireActual("./useLiveView"),
  useLiveView: () => mockView,
}));
jest.mock("../map/MapView", () => ({ MapView: () => null }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const ADA = "7d1c2a9e-1111-4c2b-9f00-2a3b4c5d6e7f";

async function show(status: LiveViewState["status"], cheerTo?: string) {
  mockView = {
    ...EMPTY_VIEW,
    status,
    stats: { distance_m: 1500, duration_s: 570 } as LiveViewState["stats"],
    updatedAt: new Date(0).toISOString(),
  };
  await render(
    <LiveViewScreen
      shareId="share"
      apiUrl="http://api"
      token="t"
      name="Ada_runs"
      cheerTo={cheerTo}
      onClose={() => {}}
      now={() => 5_000}
    />,
  );
}

test("a live going on, opened knowing whose: «Cheer»", async () => {
  await show("live", ADA);
  expect(screen.getByRole("button", { name: "Cheer" })).toBeOnTheScreen();
});

test("paused is still going on", async () => {
  await show("paused", ADA);
  expect(screen.getByRole("button", { name: "Cheer" })).toBeOnTheScreen();
});

test("opened without knowing whose, or over: no «Cheer»", async () => {
  await show("live");
  expect(screen.queryByRole("button", { name: "Cheer" })).toBeNull();
  for (const over of ["finished", "stopped", "expired", "gone", null] as const) {
    await show(over, ADA);
    expect(screen.queryByRole("button", { name: "Cheer" })).toBeNull();
  }
});
