/**
 * TASK-628 part A: «Pre-flight check · 0/6» at the bottom of «Ready to
 * fly», only with the switch on; then the card is there even without a GPS
 * or an account. The end of a flight's countdown clears the ticks, with the
 * switch on only.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import type { RunPhase } from "../navigation/runControl";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { useStartLiveAtStart } from "./liveAtStart";
import { type PreflightState, preflightState, resetPreflight } from "./preflight";
import { ReadyToFly } from "./ReadyToFly";

const mockSwitch = { on: false };
const mockSaved: PreflightState[][] = [];

jest.mock("./preflightSwitch", () => ({
  get PREFLIGHT_ON() {
    return mockSwitch.on;
  },
}));

jest.mock("./WindCard", () => ({ WindCard: () => null }));

// The sheet asks the phone's safe area; the tests have none.
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("../storage/keptList", () => ({
  keptList: () => ({
    load: () => [],
    save: (list: PreflightState[]) => {
      mockSaved.push(list);
      return true;
    },
  }),
}));

// The run's phase, moved by the test.
let mockPhase: RunPhase = "idle";
const mockListeners = new Set<() => void>();
jest.mock("../navigation/runControl", () => ({
  runControl: () => ({ phase: mockPhase }),
  subscribeRunControl: (listener: () => void) => {
    mockListeners.add(listener);
    return () => mockListeners.delete(listener);
  },
}));

async function moveTo(next: RunPhase) {
  await act(async () => {
    mockPhase = next;
    for (const listener of mockListeners) {
      listener();
    }
  });
}

const signedOut = {
  apiUrl: "http://api",
  account: { state: { status: "signedOut" }, sessionEnded: () => {} },
} as unknown as FollowsDoor;

async function flightScreen() {
  function Flight() {
    useStartLiveAtStart(true, jest.fn(), jest.fn());
    return null;
  }
  await render(
    <FollowsContext.Provider value={signedOut}>
      <Flight />
    </FollowsContext.Provider>,
  );
}

afterEach(() => {
  jest.restoreAllMocks();
});

beforeEach(() => {
  resetPreflight();
  mockSaved.length = 0;
  mockPhase = "idle";
  mockListeners.clear();
});

it("is as before with the switch off", async () => {
  mockSwitch.on = false;
  await render(<ReadyToFly gps={{ kind: "fix", accuracyM: 5 }} signedIn />);
  expect(screen.queryByTestId("ready-preflight")).toBeNull();
  await render(<ReadyToFly gps={{ kind: "off" }} signedIn={false} />);
  expect(screen.queryByTestId("ready-to-fly")).toBeNull();
});

it("shows the row with the switch on, even with no GPS and no account", async () => {
  mockSwitch.on = true;
  await render(<ReadyToFly gps={{ kind: "off" }} signedIn={false} />);
  expect(screen.getByTestId("ready-to-fly")).toBeTruthy();
  expect(screen.getByText("Pre-flight check · 0/6")).toBeTruthy();
  // A touch opens the list.
  await act(async () => fireEvent.press(screen.getByTestId("ready-preflight")));
  expect(screen.getByTestId("preflight-item-straps")).toBeTruthy();
});

it("the end of a flight's countdown clears the ticks", async () => {
  mockSwitch.on = true;
  // Local noon of a fixed day: the ticks are of that day.
  jest.spyOn(Date, "now").mockReturnValue(new Date(2026, 11, 21, 12, 0).getTime());
  const day = "2026-12-21";
  await render(<ReadyToFly gps={{ kind: "off" }} signedIn={false} />);
  await act(async () => fireEvent.press(screen.getByTestId("ready-preflight")));
  await act(async () => fireEvent.press(screen.getByTestId("preflight-item-helmet")));
  expect(preflightState()).toEqual({ ticked: ["helmet"], day });
  await moveTo("countdown");
  await flightScreen();
  await moveTo("running");
  expect(preflightState()).toEqual({ ticked: [], day });
});

it("with the switch off the countdown writes nothing", async () => {
  mockSwitch.on = false;
  await moveTo("countdown");
  await flightScreen();
  await moveTo("running");
  expect(mockSaved).toEqual([]);
});
