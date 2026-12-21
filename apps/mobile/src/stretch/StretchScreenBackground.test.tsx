import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, AppState, type AppStateStatus } from "react-native";

import type { Exercise } from "./exercises";
import { STAND } from "./poses";
import { clockLabel, READY_S, StretchScreen, TICK_MS } from "./StretchScreen";

// TASK-535 part C (O9; the user's choice of 2026-12-04): leaving the app
// pauses the stretching; the time away is a pause of the saved session,
// and back in the app it waits for «Resume».

jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock("./chime", () => ({ chime: () => {}, tick: () => {} }));

const START = new Date("2026-12-05T07:00:00Z").getTime();

/** What the screen listens to the app's state with. */
let told: ((state: AppStateStatus) => void) | null = null;
const removed = jest.fn();

beforeEach(() => {
  jest.useFakeTimers({ now: START });
  told = null;
  removed.mockClear();
  jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockImplementation(() => {});
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    told = listener;
    return { remove: removed };
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

function wait(ms: number) {
  return act(() => jest.advanceTimersByTimeAsync(ms));
}

function press(name: string) {
  return act(async () => {
    fireEvent.press(screen.getByRole("button", { name }));
  });
}

/** The app goes to `state`, `awayMs` passing with no timer (iOS stops
 * JavaScript behind), React drawing only once it is back. */
function away(state: AppStateStatus, awayMs: number) {
  return act(async () => {
    told?.(state);
    jest.setSystemTime(Date.now() + awayMs);
  });
}

function back() {
  return act(async () => {
    told?.("active");
  });
}

const clock = () => screen.getByRole("timer").props.children as string;

const ONE: readonly Exercise[] = [
  {
    key: "a",
    name: "Quad stretch",
    howTo: "Pull.",
    sides: false,
    seconds: 20,
    pose: STAND,
  },
];

async function open(onDone: jest.Mock = jest.fn()) {
  await render(
    <StretchScreen
      routine="morning"
      exercises={ONE}
      onDone={onDone}
      onLeave={() => {}}
    />,
  );
}

test("leaving the app pauses it: the time away is a pause, and back it waits for «Resume»", async () => {
  const onDone = jest.fn();
  await open(onDone);
  await wait(2 * TICK_MS);
  expect(clock()).toBe(clockLabel(READY_S - 2));
  // A minute in another app.
  await away("background", 60_000);
  await back();
  expect(screen.getByRole("button", { name: "Resume" })).toBeOnTheScreen();
  // Back, it waits: the time does not go on by itself.
  await wait(5 * TICK_MS);
  expect(clock()).toBe(clockLabel(READY_S - 2));
  await press("Resume");
  await wait(1 * TICK_MS);
  expect(clock()).toBe(clockLabel(READY_S - 3));
  await press("Done");
  const { pauses } = onDone.mock.calls[0][0];
  // From the moment it left, not from when React drew it again.
  expect(pauses).toEqual([{ from_s: 2, to_s: 67 }]);
});

test("«inactive» (a call coming in, the Control Centre) pauses it too", async () => {
  await open();
  await wait(1 * TICK_MS);
  await away("inactive", 0);
  expect(screen.getByRole("button", { name: "Resume" })).toBeOnTheScreen();
  await back();
  expect(screen.getByRole("button", { name: "Resume" })).toBeOnTheScreen();
});

test("already paused, leaving keeps the pause as it began", async () => {
  const onDone = jest.fn();
  await open(onDone);
  await wait(2 * TICK_MS);
  await press("Pause");
  await wait(3 * TICK_MS);
  await away("background", 10_000);
  await back();
  await press("Done");
  expect(onDone.mock.calls[0][0].pauses).toEqual([{ from_s: 2, to_s: 15 }]);
});

test("coming back to the app alone starts nothing, and it stops listening when closed", async () => {
  await open();
  await back();
  expect(screen.getByRole("button", { name: "Pause" })).toBeOnTheScreen();
  await screen.unmount();
  expect(removed).toHaveBeenCalledTimes(1);
});
