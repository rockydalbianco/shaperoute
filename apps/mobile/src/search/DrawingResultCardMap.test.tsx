import type { LatLon } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { cardMapsCredit } from "../explore/RouteCard";
import { FeedMapShooter, forgetFeedMaps } from "../feed/FeedMaps";
import { SAMPLE_FEED } from "../feed/sampleFeed";
import { DrawingResultCard, hasMapLine } from "./DrawingResultCard";
import { isResultOnMap, type Result, ResultsGrid } from "./ResultsGrid";
import { StartState } from "./StartState";

// A drawing found lies on the map of where it was run (TASK-670), as a
// drawing of «Feed» and of the profile's grid: asked with the drawing's id,
// laid under its line, and the map's makers named once beside the cards.

jest.mock("react-native-webview");
const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

const PICTURE = "data:image/jpeg;base64,AAAA";
const HIDDEN = { includeHiddenElements: true };

// A square in Firenze.
const LINE: LatLon[] = [
  [43.77, 11.25],
  [43.77, 11.26],
  [43.78, 11.26],
  [43.78, 11.25],
  [43.77, 11.25],
];
const [EXAMPLE] = SAMPLE_FEED;
const FOUND: Result = { kind: "example", post: EXAMPLE };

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

function card(props: Partial<Parameters<typeof DrawingResultCard>[0]> = {}) {
  return (
    <>
      <FeedMapShooter width={358} height={222} />
      <DrawingResultCard
        title="Square"
        author="ada"
        distanceM={4000}
        line={LINE}
        width={150}
        onPress={() => {}}
        testID="card"
        {...props}
      />
    </>
  );
}

test("a line of two points, not of a workout at the gym, lies on a map", () => {
  expect(hasMapLine(LINE)).toBe(true);
  expect(hasMapLine(LINE, "running")).toBe(true);
  expect(hasMapLine(LINE, "gym")).toBe(false);
  expect(hasMapLine([])).toBe(false);
  expect(hasMapLine([LINE[0]])).toBe(false);
});

test("with the drawing's id, the line lies on its map once the picture comes", async () => {
  await render(card({ mapId: "drawing-1" }));
  // Until the picture comes, the line on the dark as before.
  expect(screen.queryByTestId("run-drawing-map", HIDDEN)).toBeNull();
  expect(screen.getAllByTestId("run-drawing-route", HIDDEN).length).toBeGreaterThan(0);

  await pagePosts({ type: "ready" });
  // In the card's own size: 150 wide, 0.8 as tall.
  const key = "drawing-1:150x120";
  const shoot = lastShoot();
  expect(shoot).toMatchObject({ type: "shoot", key, width: 150, height: 120 });
  expect(shoot.center[0]).toBeCloseTo(11.255, 6);
  expect(shoot.center[1]).toBeCloseTo(43.775, 6);
  await pagePosts({ type: "shot", key, image: PICTURE });

  const map = screen.getByTestId("run-drawing-map", HIDDEN);
  expect(map).toHaveProp("source", { uri: PICTURE });
  // Under the line: the first in its box, the yellow over it.
  expect(map.parent?.children[0]).toBe(map);
  expect(map.parent?.children.length).toBeGreaterThan(1);
});

test("without an id the card asks for no map: the line on the dark", async () => {
  await render(card());
  expect(screen.getAllByTestId("run-drawing-route", HIDDEN).length).toBeGreaterThan(0);
  expect(mapPage()).toBeNull();
});

test("a workout at the gym and a swim in a pool ask for no map", async () => {
  await render(card({ mapId: "gym-1", activity: "gym", line: [] }));
  expect(mapPage()).toBeNull();
  await render(card({ mapId: "pool-1", activity: "swimming", line: [] }));
  expect(mapPage()).toBeNull();
});

test("the drawings found ask for their maps, and the map's makers are named once", async () => {
  await render(
    <>
      <FeedMapShooter width={358} height={222} />
      <ResultsGrid
        results={[FOUND]}
        loading={false}
        loadingMore={false}
        onEnd={() => {}}
        onPick={() => {}}
        empty={<Text>Nothing</Text>}
      />
    </>,
  );
  expect(isResultOnMap(FOUND)).toBe(true);
  expect(screen.getByTestId(`result-${EXAMPLE.id}`)).toBeOnTheScreen();
  expect(screen.getAllByText(cardMapsCredit())).toHaveLength(1);
  await pagePosts({ type: "ready" });
  expect(String(lastShoot().key).startsWith(`${EXAMPLE.id}:`)).toBe(true);
});

test("with nothing found, no map is named", async () => {
  await render(
    <ResultsGrid
      results={[]}
      loading={false}
      loadingMore={false}
      onEnd={() => {}}
      onPick={() => {}}
      empty={<Text>Nothing</Text>}
    />,
  );
  expect(screen.getByText("Nothing")).toBeOnTheScreen();
  expect(screen.queryByText(cardMapsCredit())).toBeNull();
});

test("the featured drawings lie on their maps too, their makers named once", async () => {
  await render(
    <>
      <FeedMapShooter width={358} height={222} />
      <StartState
        recent={[]}
        onRecent={() => {}}
        onRemoveRecent={() => {}}
        onCategory={() => {}}
        wordsKnown={false}
        featured={[FOUND]}
        onPick={() => {}}
      />
    </>,
  );
  expect(screen.getByTestId(`featured-${EXAMPLE.id}`)).toBeOnTheScreen();
  expect(screen.getAllByText(cardMapsCredit())).toHaveLength(1);
  await pagePosts({ type: "ready" });
  expect(lastShoot()).toMatchObject({ key: `${EXAMPLE.id}:150x120` });
});
