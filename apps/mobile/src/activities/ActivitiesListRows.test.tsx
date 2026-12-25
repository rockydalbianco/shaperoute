import activities from "@shaperoute/shared-types/fixtures/activities.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useEffect, useState } from "react";

import type { ActivitiesPage, Activity } from "../api/activities";
import { cardMapsCredit } from "../explore/RouteCard";
import { ActivitiesList } from "./ActivitiesList";
import {
  ActivitiesContext,
  type ActivitiesDoor,
  useActivitiesDoor,
} from "./activitiesDoor";

// The rows of «My activities» (TASK-503): the list drawn again (a page
// more, a run opening) draws again only the rows with something new.

/** Called with the run's id each time its row is drawn. */
const mockDrawn = jest.fn();

// The maps are on only in the testers' preview (`DRAWING_MAPS_ON`): on here,
// and off in the tests that say what everybody else sees.
const mockMaps = { on: true };
jest.mock("./drawingMapsOn", () => ({
  get DRAWING_MAPS_ON() {
    return mockMaps.on;
  },
}));

beforeEach(() => {
  mockMaps.on = true;
});

jest.mock("./ActivityRow", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  const { Pressable, Text } =
    jest.requireActual<typeof import("react-native")>("react-native");
  return {
    ActivityRow: (props: {
      activity: { id: string };
      opening: boolean;
      onOpen: () => void;
    }) => {
      mockDrawn(props.activity.id);
      return createElement(
        Pressable,
        { onPress: props.onOpen, accessibilityRole: "button" },
        createElement(
          Text,
          null,
          `${props.activity.id}${props.opening ? " opening" : ""}`,
        ),
      );
    },
  };
});
jest.mock("expo-file-system");

const [ONE, TWO] = (activities as ActivitiesPage).activities;
const THREE: Activity = { ...ONE, id: "run-three" };

const open = jest.fn();
const remove = jest.fn();
/** The way the test changes what the door says. */
const app = { set: (_change: Partial<ActivitiesDoor>) => {} };

function WithDoor() {
  const nothing = useActivitiesDoor();
  const [door, setDoor] = useState<ActivitiesDoor>(() => ({
    ...nothing,
    signedIn: true,
    status: "ready",
    list: [ONE, TWO],
    open,
    remove,
  }));
  useEffect(() => {
    app.set = (change) => setDoor((was) => ({ ...was, ...change }));
  }, []);
  return (
    <ActivitiesContext.Provider value={door}>
      <ActivitiesList />
    </ActivitiesContext.Provider>
  );
}

test("a page more draws the new rows only", async () => {
  await render(<WithDoor />);
  expect(screen.getByText(ONE.id)).toBeOnTheScreen();
  mockDrawn.mockClear();
  await act(async () => app.set({ list: [ONE, TWO, THREE] }));
  expect(mockDrawn.mock.calls).toEqual([[THREE.id]]);
});

test("a run opening draws its row again, and a tap opens its own run", async () => {
  await render(<WithDoor />);
  mockDrawn.mockClear();
  await act(async () => app.set({ opening: TWO.id }));
  expect(mockDrawn.mock.calls).toEqual([[TWO.id]]);
  expect(screen.getByText(`${TWO.id} opening`)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText(ONE.id));
  expect(open).toHaveBeenCalledWith(ONE);
});

test("under rows drawn on a map the map's makers are named once, under none not at all", async () => {
  // TASK-670: the drawings of the rows lie on pictures of the map.
  await render(<WithDoor />);
  expect(screen.getAllByText(cardMapsCredit())).toHaveLength(1);
  // A workout at the gym has no line: nothing of a map to credit.
  const gym = {
    ...ONE,
    id: "gym-only",
    activity: "gym",
    route_preview: null,
    track_preview: [],
  } as Activity;
  await act(async () => app.set({ list: [gym] }));
  expect(screen.queryByText(cardMapsCredit())).toBeNull();
});

test("where the maps are off no makers of a map are named, as before", async () => {
  mockMaps.on = false;
  await render(<WithDoor />);
  expect(screen.queryByText(cardMapsCredit())).toBeNull();
});
