import page from "@shaperoute/shared-types/fixtures/activities.json";
import { render, screen } from "@testing-library/react-native";

import { ActivitiesContext, useActivitiesDoor } from "../activities/activitiesDoor";
import type { Activity, ActivitiesPage } from "../api/activities";
import { DrawingsContext, useDrawingsDoor } from "../social/drawingsDoor";
import { PastActivityPost } from "./PastActivityPost";

// «Already recorded» in the Feed's «+» (TASK-552 part G1): a match indoors
// is listed as «My activities» lists it, the sport's tile, «Indoors» and
// its metres «(estimate)», not an empty drawing.

jest.mock("expo-file-system");
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const [LATEST] = (page as ActivitiesPage).activities;
const INDOOR: Activity = {
  ...LATEST,
  id: "4d3c2b1a0f9e8d7c",
  activity: "football",
  place: null,
  title: null,
  route_preview: null,
  track_preview: [],
  distance_m: 5_400,
  duration_s: 4_200,
};

function Shown() {
  const activities = useActivitiesDoor();
  const drawings = useDrawingsDoor();
  return (
    <ActivitiesContext.Provider
      value={{
        ...activities,
        signedIn: true,
        status: "ready",
        list: [INDOOR],
        total: 1,
        refresh: jest.fn(),
      }}
    >
      <DrawingsContext.Provider
        value={{ ...drawings, refreshMine: jest.fn(), publicKeys: new Set<string>() }}
      >
        <PastActivityPost chosen={null} onChoose={jest.fn()} onDone={jest.fn()} />
      </DrawingsContext.Provider>
    </ActivitiesContext.Provider>
  );
}

test("a match indoors has the sport's tile, «Indoors» and its estimate", async () => {
  await render(<Shown />);
  const [row] = screen.getAllByTestId("past-activity");
  expect(row.props.accessibilityLabel).toContain("Indoors");
  expect(row.props.accessibilityLabel).toContain("(estimate) · 1:10:00");
  expect(
    screen.getByTestId("indoor-tile", { includeHiddenElements: true }),
  ).toBeTruthy();
});
