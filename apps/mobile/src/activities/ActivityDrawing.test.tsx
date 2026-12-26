import activities from "@shaperoute/shared-types/fixtures/activities.json";
import type { LatLon } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Dimensions } from "react-native";

import type { Activity } from "../api/activities";
import { FeedMapShooter, forgetFeedMaps } from "../feed/FeedMaps";
import { ScrollSight, ScrollSightContext } from "../social/scrollSight";
import {
  ActivityDrawing,
  activityMapId,
  isDrawnOnMap,
  mapLineOf,
} from "./ActivityDrawing";

// The drawing of an activity in a list, on a picture of the map of where
// it was (TASK-670): asked for once the drawing is on screen, laid under
// the route and the run, fitted to the two together.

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

jest.mock("react-native-webview");
const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

const STAR = activities.activities[0] as unknown as Activity;
const PICTURE = "data:image/jpeg;base64,AAAA";
const HIDDEN = { includeHiddenElements: true };

// A square in Firenze, and a run that went on to the east of it.
const ROUTE: LatLon[] = [
  [43.77, 11.25],
  [43.77, 11.26],
  [43.78, 11.26],
  [43.78, 11.25],
  [43.77, 11.25],
];
const RUN: LatLon[] = [
  [43.77, 11.25],
  [43.77, 11.26],
  [43.78, 11.28],
];

beforeEach(() => {
  forgetFeedMaps();
  injectJavaScript.mockClear();
});

function mapPage() {
  return screen.queryByTestId("feed-map-page", HIDDEN);
}

async function pagePosts(message: object) {
  const page = screen.getByTestId("feed-map-page", HIDDEN);
  await fireEvent(page, "message", { nativeEvent: { data: JSON.stringify(message) } });
}

/** What the page was last asked to take a picture of. */
function lastShoot() {
  const asked: string = injectJavaScript.mock.calls.at(-1)?.[0] ?? "";
  return JSON.parse(asked.slice(asked.indexOf("{"), asked.lastIndexOf("}") + 1));
}

test("the map of an activity is fitted to its route and its run, one after the other", () => {
  expect(mapLineOf({ route_preview: ROUTE, track_preview: RUN })).toEqual([
    ...ROUTE,
    ...RUN,
  ]);
  // A run without a route: what was run alone.
  expect(mapLineOf({ route_preview: null, track_preview: RUN })).toBe(RUN);
  expect(isDrawnOnMap({ route_preview: null, track_preview: RUN })).toBe(true);
  // A workout at the gym, a swim in a pool, a match indoors: no line, no map.
  expect(isDrawnOnMap({ route_preview: null, track_preview: [] })).toBe(false);
  expect(isDrawnOnMap({ route_preview: null, track_preview: [RUN[0]] })).toBe(false);
});

test("until its picture comes the lines are on the dark, then the map lies under them", async () => {
  await render(
    <>
      <FeedMapShooter width={358} height={222} />
      <ActivityDrawing activity={STAR} size={88} />
    </>,
  );
  expect(screen.queryByTestId("run-drawing-map", HIDDEN)).toBeNull();
  expect(screen.getAllByTestId("run-drawing-route", HIDDEN).length).toBeGreaterThan(0);

  await pagePosts({ type: "ready" });
  // Its own picture, in the size of its square: not the one of its post.
  const key = `${activityMapId(STAR.id)}:88x88`;
  expect(lastShoot()).toMatchObject({ type: "shoot", key, width: 88, height: 88 });
  await pagePosts({ type: "shot", key, image: PICTURE });

  const map = screen.getByTestId("run-drawing-map", HIDDEN);
  expect(map).toHaveProp("source", { uri: PICTURE });
  expect(map).toHaveStyle({ position: "absolute", left: 0, top: 0 });
  // Under the lines: the first in the square, the route and the run over it.
  expect(map.parent?.children[0]).toBe(map);
  expect(screen.getAllByTestId("run-drawing-route", HIDDEN).length).toBeGreaterThan(0);
  expect(screen.getAllByTestId("run-drawing-track", HIDDEN).length).toBeGreaterThan(0);
});

test("the picture is of where the route and the run are together, not of one of them", async () => {
  const activity = { ...STAR, id: "east", route_preview: ROUTE, track_preview: RUN };
  await render(
    <>
      <FeedMapShooter width={358} height={222} />
      <ActivityDrawing activity={activity} size={64} />
    </>,
  );
  await pagePosts({ type: "ready" });
  const shoot = lastShoot();
  expect(shoot).toMatchObject({ key: "activity:east:64x64", width: 64, height: 64 });
  // The middle of the two: the run reaches 11.28, the route only 11.26.
  expect(shoot.center[0]).toBeCloseTo(11.265, 6);
  expect(shoot.center[1]).toBeCloseTo(43.775, 6);
});

test("an activity without a line asks for no map", async () => {
  const gym = { ...STAR, id: "gym", route_preview: null, track_preview: [] };
  await render(
    <>
      <FeedMapShooter width={358} height={222} />
      <ActivityDrawing activity={gym} size={88} />
    </>,
  );
  expect(mapPage()).toBeNull();
});

test("in a page that scrolls, a drawing below the screen asks for its map once up", async () => {
  const window = Dimensions.get("window").height;
  // Where the page's scroll has the drawing now.
  let y = window + 300;
  const sight = new ScrollSight((_view, answer) => answer(0, y, 88, 88));
  await render(
    <ScrollSightContext.Provider value={sight}>
      <FeedMapShooter width={358} height={222} />
      <ActivityDrawing activity={STAR} size={88} />
    </ScrollSightContext.Provider>,
  );
  await fireEvent(screen.getByTestId("activity-drawing", HIDDEN), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 88, height: 88 } },
  });
  // Nothing asked: no page taking pictures.
  expect(mapPage()).toBeNull();

  y = window - 40;
  await act(async () => sight.moved());
  expect(mapPage()).toBeOnTheScreen();
});

test("where the maps are off the drawing is the one of before: on the dark, nothing asked", async () => {
  mockMaps.on = false;
  await render(
    <>
      <FeedMapShooter width={358} height={222} />
      <ActivityDrawing activity={STAR} size={88} />
    </>,
  );
  // No picture wanted: no page to take one, and no place watched for it.
  expect(mapPage()).toBeNull();
  expect(screen.queryByTestId("activity-drawing", HIDDEN)).toBeNull();
  expect(screen.queryByTestId("run-drawing-map", HIDDEN)).toBeNull();
  expect(screen.getAllByTestId("run-drawing-route", HIDDEN).length).toBeGreaterThan(0);
  expect(screen.getAllByTestId("run-drawing-track", HIDDEN).length).toBeGreaterThan(0);
  // Nothing on a map: no makers of one to name beside the list.
  expect(isDrawnOnMap(STAR)).toBe(false);
});
