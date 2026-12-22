import box from "@shaperoute/shared-types/fixtures/flying-sites.json";
import detail from "@shaperoute/shared-types/fixtures/flying-site.json";
import history from "@shaperoute/shared-types/fixtures/flying-site-history.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { answers } from "../account/testing";
import { FollowsContext } from "../social/followsDoor";
import { space } from "../theme/tokens";
import {
  BOX_WAIT_MS,
  noticeText,
  TakeoffsMap,
  TakeoffsPage,
  tooWide,
} from "./TakeoffsMap";
import { forgetMyTakeoffs, pressStar } from "./myTakeoffs";

jest.mock("expo-location", () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: false })),
  getLastKnownPositionAsync: jest.fn(async () => null),
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("react-native-webview");
jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

const DOOR = {
  apiUrl: "http://api",
  account: {
    state: { status: "signedOut" as const, notice: null },
    sessionEnded: () => {},
  },
  openProfile: () => {},
};
const SMALL = { south: 45.95, west: 10.95, north: 46.05, east: 11.05, zoom: 11 };

function show(fetchFn: jest.Mock) {
  return render(
    <FollowsContext.Provider value={DOOR}>
      <TakeoffsMap visible onClose={jest.fn()} fetchFn={fetchFn} />
    </FollowsContext.Provider>,
  );
}

async function tell(message: unknown) {
  await fireEvent(screen.getByTestId("takeoffs-map").children[0] as never, "message", {
    nativeEvent: { data: JSON.stringify(message) },
  });
}

function sitesSent(): string[] {
  return injectJavaScript.mock.calls
    .map(([script]: [string]) => script)
    .filter((script: string) => script.includes("window.takeoffs.setSites("));
}

/** The map stays still long enough for its last box to be asked. */
async function still(ms = BOX_WAIT_MS) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  injectJavaScript.mockClear();
  jest.useFakeTimers();
  files.clear();
  setCurrentOwner(null);
  forgetMyTakeoffs();
});

afterEach(() => {
  jest.useRealTimers();
});

test("a box wider than the server reads asks to zoom in", () => {
  expect(tooWide({ south: 40, west: 5, north: 46, east: 9 })).toBe(true);
  expect(tooWide({ south: 41, west: 5, north: 46, east: 10 })).toBe(false);
  expect(noticeText("zoom")).toBe("Zoom in to see the takeoffs.");
  expect(noticeText("more")).toBe("Zoom in to see all the takeoffs.");
  expect(noticeText(null)).toBeNull();
});

test("the box the map shows is asked, and its sites go to the map", async () => {
  const fetchFn = answers({ status: 200, body: box });
  await show(fetchFn);
  expect(screen.getByText("Takeoffs")).toBeTruthy();
  expect(screen.getByText("Missing a takeoff? Add it on OpenStreetMap.")).toBeTruthy();
  await tell({ type: "ready" });
  await tell({ type: "box", ...SMALL });
  await still();
  expect(fetchFn.mock.calls[0][0]).toBe(
    "http://api/flying-sites?south=45.9500&west=10.9500&north=46.0500&east=11.0500",
  );
  expect(sitesSent()).toHaveLength(1);
  expect(sitesSent()[0]).toContain('"name":"Monte Prova"');
  expect(screen.queryByTestId("takeoffs-notice")).toBeNull();
});

test("too wide: nothing asked, the map emptied, «zoom in»", async () => {
  const fetchFn = answers();
  await show(fetchFn);
  await tell({ type: "box", south: 40, west: 4, north: 47, east: 12, zoom: 5 });
  await still();
  expect(fetchFn).not.toHaveBeenCalled();
  expect(screen.getByText("Zoom in to see the takeoffs.")).toBeTruthy();
  expect(sitesSent()[0]).toContain('"features":[]');
});

test("a box with more sites than one answer asks to zoom in for all", async () => {
  await show(answers({ status: 200, body: { ...box, more: true } }));
  await tell({ type: "box", ...SMALL });
  await still();
  expect(screen.getByText("Zoom in to see all the takeoffs.")).toBeTruthy();
});

test("a tap on a site opens its card", async () => {
  const fetchFn = answers(
    { status: 200, body: box },
    { status: 200, body: detail },
    { status: 200, body: history },
  );
  await show(fetchFn);
  await tell({ type: "ready" });
  await tell({ type: "box", ...SMALL });
  await still();
  await tell({ type: "site", id: 101 });
  expect(await screen.findByText("Monte Prova")).toBeTruthy();
  expect(screen.queryByTestId("takeoffs-missing")).toBeNull();
  expect(
    injectJavaScript.mock.calls.some(([s]: [string]) =>
      s.includes("window.takeoffs.select(101)"),
    ),
  ).toBe(true);
});

test("a map that keeps moving asks only its last box, once it stays still", async () => {
  const fetchFn = answers({ status: 200, body: box });
  await show(fetchFn);
  await tell({ type: "box", ...SMALL });
  await still(BOX_WAIT_MS - 100);
  await tell({ type: "box", ...SMALL, west: 11.0, east: 11.1 });
  await still(BOX_WAIT_MS - 100);
  await tell({ type: "box", ...SMALL, west: 11.05, east: 11.15 });
  await still(BOX_WAIT_MS - 1);
  expect(fetchFn).not.toHaveBeenCalled();
  await still(1);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(fetchFn.mock.calls[0][0]).toBe(
    "http://api/flying-sites?south=45.9500&west=11.0500&north=46.0500&east=11.1500",
  );
  expect(sitesSent()).toHaveLength(1);
});

test("a map closed while waiting asks nothing", async () => {
  const fetchFn = answers({ status: 200, body: box });
  const page = await show(fetchFn);
  await tell({ type: "box", ...SMALL });
  await page.unmount();
  await still();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("the map's page as a tab (TASK-526 part C): no ✕, the bar's room at the bottom", async () => {
  await render(
    <FollowsContext.Provider value={DOOR}>
      <TakeoffsPage fetchFn={answers() as jest.Mock} room={{ top: 0, bottom: 83 }} />
    </FollowsContext.Provider>,
  );
  expect(screen.getByText("Takeoffs")).toBeTruthy();
  expect(screen.queryByTestId("takeoffs-close")).toBeNull();
  expect(
    StyleSheet.flatten(screen.getByTestId("takeoffs-missing").props.style),
  ).toMatchObject({ marginBottom: 83 + space.xl });
});

test("in its Modal the map keeps its ✕", async () => {
  await show(answers());
  expect(screen.getByTestId("takeoffs-close")).toBeTruthy();
});

// TASK-639 part B: the row of «My takeoffs» over the map, behind its switch.
const PANAROTTA = { id: 101, name: "Panarotta", lat: 46.04, lon: 11.31 };

function page(fetchFn: jest.Mock, starOn: boolean) {
  return render(
    <FollowsContext.Provider value={DOOR}>
      <TakeoffsPage fetchFn={fetchFn} starOn={starOn} />
    </FollowsContext.Provider>,
  );
}

function centred(): string[] {
  return injectJavaScript.mock.calls
    .map(([script]: [string]) => script)
    .filter((script: string) => script.includes("window.takeoffs.center("));
}

test("with the switch off, no row even with kept takeoffs", async () => {
  pressStar(PANAROTTA);
  await page(answers() as jest.Mock, false);
  expect(screen.queryByTestId("my-takeoffs-row")).toBeNull();
});

test("with the switch off the page is the same as with nothing kept, the title's line as before", async () => {
  const bare = await page(answers() as jest.Mock, true);
  const before = JSON.stringify(bare.toJSON());
  await bare.unmount();
  pressStar(PANAROTTA);
  const off = await page(answers() as jest.Mock, false);
  expect(JSON.stringify(off.toJSON())).toBe(before);
  const title = screen.getByText("Takeoffs");
  expect(StyleSheet.flatten(title.parent?.props.style)).toMatchObject({
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
  });
});

test("with the switch on and nothing kept, no row", async () => {
  await page(answers() as jest.Mock, true);
  expect(screen.queryByTestId("my-takeoffs-row")).toBeNull();
});

test("a kept takeoff in the row: a tap takes the map there and opens its card", async () => {
  pressStar(PANAROTTA);
  const fetchFn = answers(
    { status: 200, body: detail },
    { status: 200, body: history },
  );
  await page(fetchFn as jest.Mock, true);
  await tell({ type: "ready" });
  await fireEvent.press(screen.getByTestId("my-takeoff-101"));
  expect(centred()).toContain(
    "if (window.takeoffs) { window.takeoffs.center(46.04, 11.31, 11); } true;",
  );
  expect(await screen.findByTestId("takeoff-sheet")).toBeTruthy();
  expect(fetchFn.mock.calls[0][0]).toBe("http://api/flying-sites/101");
  // The card read OpenStreetMap's name now: the row takes it too.
  expect(screen.getAllByText("Monte Prova")).toHaveLength(2);
  expect(screen.queryByText("Panarotta")).toBeNull();
  expect(
    injectJavaScript.mock.calls.some(([s]: [string]) =>
      s.includes("window.takeoffs.select(101)"),
    ),
  ).toBe(true);
});

test("picked before the map is ready, the map goes there once it is", async () => {
  pressStar(PANAROTTA);
  const fetchFn = answers(
    { status: 200, body: detail },
    { status: 200, body: history },
  );
  await page(fetchFn as jest.Mock, true);
  await fireEvent.press(screen.getByTestId("my-takeoff-101"));
  expect(centred()).toHaveLength(0);
  await tell({ type: "ready" });
  expect(centred()).toEqual([
    "if (window.takeoffs) { window.takeoffs.center(46.04, 11.31, 11); } true;",
  ]);
});
