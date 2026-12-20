import box from "@shaperoute/shared-types/fixtures/water-sport-spots.json";
import detail from "@shaperoute/shared-types/fixtures/water-sport-spot.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";

import { answers } from "../account/testing";
import { FollowsContext } from "../social/followsDoor";
import { space } from "../theme/tokens";
import { BOX_WAIT_MS, noticeText, SpotsPage, tooWide } from "./SpotsMap";
import { SpotsTabIcon } from "./SpotsTabIcon";
import { SpotsTabPage, spotWind } from "./SpotsTabPage";

jest.mock("expo-location", () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: false })),
  getLastKnownPositionAsync: jest.fn(async () => null),
}));
jest.mock("react-native-webview");
const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

const SIGNED_OUT = {
  apiUrl: "http://api",
  account: {
    state: { status: "signedOut" as const, notice: null },
    sessionEnded: () => {},
  },
  openProfile: () => {},
};
const SMALL = { south: 45.95, west: 10.95, north: 46.05, east: 11.05, zoom: 11 };
const ROOM = { top: 0, bottom: 83 };

function show(
  fetchFn: jest.Mock,
  door = SIGNED_OUT,
  sport: "windsurfing" | null = null,
) {
  return render(
    <FollowsContext.Provider value={door as never}>
      <SpotsPage
        sport={sport}
        room={ROOM}
        fetchFn={fetchFn}
        windOf={(lat, lon) => <Text>{`wind at ${lat},${lon}`}</Text>}
      />
    </FollowsContext.Provider>,
  );
}

async function tellMap(message: unknown) {
  const holder = screen.getByLabelText("Spots map");
  await fireEvent(holder.children[0] as never, "message", {
    nativeEvent: { data: JSON.stringify(message) },
  });
}

function spotsSent(): string[] {
  return injectJavaScript.mock.calls
    .map(([script]: [string]) => script)
    .filter((script: string) => script.includes("window.spots.setSpots("));
}

async function still(ms = BOX_WAIT_MS) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  injectJavaScript.mockClear();
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

test("a box wider than the server reads asks to zoom in; the notices", () => {
  expect(tooWide({ south: 40, west: 5, north: 46, east: 9 })).toBe(true);
  expect(tooWide({ south: 41, west: 5, north: 46, east: 10 })).toBe(false);
  expect(noticeText("zoom")).toBe("Zoom in to see the spots.");
  expect(noticeText("more")).toBe("Zoom in to see all the spots.");
  expect(noticeText("none")).toBe("No spots here on OpenStreetMap yet.");
  expect(noticeText("failed")).toBe("The spots could not be loaded.");
  expect(noticeText(null)).toBeNull();
});

test("the box the map shows is asked, of the sport chosen, and its spots go to the map", async () => {
  const fetchFn = answers({ status: 200, body: box });
  await show(fetchFn, SIGNED_OUT, "windsurfing");
  expect(screen.getByText("Missing a spot? Add it on OpenStreetMap.")).toBeTruthy();
  expect(screen.getByPlaceholderText("Search spots")).toBeTruthy();
  expect(screen.getByTestId("spots-pill-windsurfing-on")).toBeTruthy();
  await tellMap({ type: "ready" });
  await tellMap({ type: "box", ...SMALL });
  await still();
  expect(fetchFn.mock.calls[0][0]).toBe(
    "http://api/water-sport-spots?south=45.9500&west=10.9500&north=46.0500&east=11.0500&sport=windsurfing",
  );
  expect(spotsSent()).toHaveLength(1);
  expect(spotsSent()[0]).toContain('"name":"Spiaggia Prova"');
  expect(screen.queryByTestId("spots-notice")).toBeNull();
});

test("a pill asks the same box again of its sport; the one on turns off to every spot", async () => {
  const fetchFn = answers(
    { status: 200, body: box },
    { status: 200, body: box },
    { status: 200, body: box },
  );
  await show(fetchFn);
  await tellMap({ type: "box", ...SMALL });
  await still();
  expect(fetchFn.mock.calls[0][0]).not.toMatch(/sport=/);
  await fireEvent.press(screen.getByTestId("spots-pill-kitesurfing"));
  expect(fetchFn.mock.calls[1][0]).toMatch(/&sport=kitesurfing$/);
  expect(
    screen.getByTestId("spots-pill-kitesurfing-on").props.accessibilityState,
  ).toEqual({
    selected: true,
  });
  await fireEvent.press(screen.getByTestId("spots-pill-kitesurfing-on"));
  expect(fetchFn.mock.calls[2][0]).not.toMatch(/sport=/);
});

test("too wide: nothing asked, the map emptied, «zoom in»", async () => {
  const fetchFn = answers();
  await show(fetchFn);
  await tellMap({ type: "box", south: 40, west: 4, north: 47, east: 12, zoom: 5 });
  await still();
  expect(fetchFn).not.toHaveBeenCalled();
  expect(screen.getByText("Zoom in to see the spots.")).toBeTruthy();
  expect(spotsSent()[0]).toContain('"features":[]');
});

test("a box without spots says so; one with more asks to zoom in; a failure says it", async () => {
  await show(
    answers(
      { status: 200, body: { ...box, spots: [] } },
      { status: 200, body: { ...box, more: true } },
      { status: 500, body: {} },
    ),
  );
  await tellMap({ type: "box", ...SMALL });
  await still();
  expect(screen.getByText("No spots here on OpenStreetMap yet.")).toBeTruthy();
  await tellMap({ type: "box", ...SMALL, west: 11.0 });
  await still();
  expect(screen.getByText("Zoom in to see all the spots.")).toBeTruthy();
  await tellMap({ type: "box", ...SMALL, west: 11.01 });
  await still();
  expect(screen.getByText("The spots could not be loaded.")).toBeTruthy();
});

test("a tap on a spot opens its card with the wind and, signed in, one's outings there", async () => {
  const fetchFn = answers({ status: 200, body: box }, { status: 200, body: detail });
  const signedIn = {
    ...SIGNED_OUT,
    account: {
      state: { status: "signedIn" as const, session: { token: "tok" } },
      sessionEnded: () => {},
    },
  };
  await show(fetchFn, signedIn as never);
  await tellMap({ type: "ready" });
  await tellMap({ type: "box", ...SMALL });
  await still();
  await tellMap({ type: "spot", id: 201 });
  expect(await screen.findByText("Spiaggia Prova")).toBeTruthy();
  expect(screen.getByTestId("spot-line").props.children).toBe(
    "Sailing · Windsurf · Lago Prova",
  );
  expect(screen.getByText("wind at 46.0671,11.1214")).toBeTruthy();
  expect(screen.getByText("Your outings here: 4")).toBeTruthy();
  expect(screen.queryByTestId("spots-missing")).toBeNull();
  const [url, init] = fetchFn.mock.calls[1];
  expect(url).toBe("http://api/water-sport-spots/201");
  expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  expect(
    injectJavaScript.mock.calls.some(([s]: [string]) =>
      s.includes("window.spots.select(201)"),
    ),
  ).toBe(true);
  await fireEvent.press(screen.getByTestId("spot-dismiss"));
  expect(screen.getByTestId("spots-missing")).toBeTruthy();
});

test("a map that keeps moving asks only its last box; closed while waiting, nothing", async () => {
  const fetchFn = answers({ status: 200, body: box });
  const page = await show(fetchFn);
  await tellMap({ type: "box", ...SMALL });
  await still(BOX_WAIT_MS - 100);
  await tellMap({ type: "box", ...SMALL, west: 11.05, east: 11.15 });
  await still(BOX_WAIT_MS - 1);
  expect(fetchFn).not.toHaveBeenCalled();
  await still(1);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  await tellMap({ type: "box", ...SMALL });
  await page.unmount();
  await still();
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("as a tab: the bar's room at the bottom; the tab's icon on and off", async () => {
  await render(
    <FollowsContext.Provider value={SIGNED_OUT}>
      <SpotsTabPage sport="windsurfing" fetchFn={answers() as jest.Mock} />
    </FollowsContext.Provider>,
  );
  expect(screen.getByTestId("spots-tab")).toBeTruthy();
  const bottom = StyleSheet.flatten(screen.getByTestId("spots-missing").props.style);
  expect(bottom.marginBottom).toBeGreaterThanOrEqual(space.xl);
  await render(<SpotsTabIcon selected />);
  expect(screen.getByTestId("spots-tab-icon-on")).toBeTruthy();
});

test("a spot's card on the tab has the wind of its place", async () => {
  await render(<>{spotWind(39.2, 9.17)}</>);
  expect(screen.getByTestId("surface-wind-card")).toBeTruthy();
  expect(screen.getByTestId("surface-wind-none")).toHaveTextContent(
    "Wind not available",
  );
});
