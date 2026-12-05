import box from "@shaperoute/shared-types/fixtures/flying-sites.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { answers } from "../account/testing";
import { FollowsContext } from "../social/followsDoor";
import { TabBarRoomContext } from "../tabs/tabBarRoom";
import { BOX_WAIT_MS } from "../takeoffs/TakeoffsMap";
import { space } from "../theme/tokens";
import { TakeoffsTabPage } from "./TakeoffsTabPage";

// «Takeoffs» of the paragliding mode (TASK-526 part C): the map of TASK-493
// as a page of the tab bar, without ✕, above the bar.

jest.mock("expo-location", () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: false })),
  getLastKnownPositionAsync: jest.fn(async () => null),
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("react-native-webview");

const DOOR = {
  apiUrl: "http://api",
  account: {
    state: { status: "signedOut" as const, notice: null },
    sessionEnded: () => {},
  },
  openProfile: () => {},
};
const SMALL = { south: 45.95, west: 10.95, north: 46.05, east: 11.05, zoom: 11 };
const BAR = 83;

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

async function shown(fetchFn: jest.Mock) {
  await render(
    <FollowsContext.Provider value={DOOR}>
      <TabBarRoomContext.Provider value={BAR}>
        <TakeoffsTabPage fetchFn={fetchFn} />
      </TabBarRoomContext.Provider>
    </FollowsContext.Provider>,
  );
}

test("the map whole, no ✕, «Missing a takeoff?» above the tab bar", async () => {
  await shown(answers());
  expect(screen.getByTestId("takeoffs-tab")).toBeOnTheScreen();
  expect(screen.getByText("Takeoffs")).toBeOnTheScreen();
  expect(screen.queryByTestId("takeoffs-close")).toBeNull();
  expect(
    StyleSheet.flatten(screen.getByTestId("takeoffs-missing").props.style),
  ).toMatchObject({ marginBottom: BAR + space.xl });
});

test("the box the map shows is asked, as in the Modal", async () => {
  const fetchFn = answers({ status: 200, body: box });
  await shown(fetchFn);
  await fireEvent(screen.getByTestId("takeoffs-map").children[0] as never, "message", {
    nativeEvent: { data: JSON.stringify({ type: "box", ...SMALL }) },
  });
  await act(async () => {
    jest.advanceTimersByTime(BOX_WAIT_MS);
  });
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(String(fetchFn.mock.calls[0][0])).toContain("/flying-sites?");
});
