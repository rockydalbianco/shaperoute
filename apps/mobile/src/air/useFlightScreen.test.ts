import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as Brightness from "expo-brightness";

import { exitPocket } from "../navigation/pocketExit";
import { usePocketOn } from "../navigation/pocketOn";
import { POCKET_BRIGHTNESS, usePocketMode } from "../navigation/usePocketMode";
import type { KeptList } from "../storage/keptList";
import { resetFlightNotice, showFlightNotice } from "./flightNotice";
import type { PhaseKind } from "./flightParts";
import { useFlightScreen } from "./useFlightScreen";

// At the take-off with pocket mode on (TASK-534 part A, the user's choice of
// 2026-12-03, «Sì, esci dalla tasca»): pocket mode ends and the flight
// screen opens.

jest.mock("expo-brightness", () => ({
  getBrightnessAsync: jest.fn(),
  setBrightnessAsync: jest.fn(),
}));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

const setBrightness = jest.mocked(Brightness.setBrightnessAsync);

beforeEach(() => {
  jest.clearAllMocks();
  resetFlightNotice();
  jest.mocked(Brightness.getBrightnessAsync).mockResolvedValue(0.7);
  setBrightness.mockResolvedValue();
});

afterEach(() => resetFlightNotice());

type Props = { phase: PhaseKind; live: boolean };

/** The run's pocket mode and the flight's screen, as on the phone. */
function both() {
  return renderHook(
    ({ phase, live }: Props) => ({
      pocket: usePocketMode(live),
      pocketOn: usePocketOn(),
      screen: useFlightScreen(phase, live),
    }),
    { initialProps: { phase: "foot", live: true } as Props },
  );
}

async function inPocket() {
  const hook = await both();
  await act(() => hook.result.current.pocket.enter());
  await waitFor(() =>
    expect(setBrightness).toHaveBeenLastCalledWith(POCKET_BRIGHTNESS),
  );
  expect(hook.result.current.pocketOn).toBe(true);
  return hook;
}

test("at the take-off pocket mode ends and the flight screen opens", async () => {
  const { result, rerender } = await inPocket();
  await rerender({ phase: "air", live: true });
  expect(result.current.screen.open).toBe(true);
  expect(result.current.pocket.on).toBe(false);
  expect(result.current.pocketOn).toBe(false);
  // The brightness the phone had before pocket mode.
  expect(setBrightness).toHaveBeenLastCalledWith(0.7);
});

test("with the notice of the first flight up, pocket mode ends once it is read", async () => {
  const { result, rerender } = await inPocket();
  let read: () => void = () => {};
  const kept: KeptList<string> = { load: () => [], save: () => true };
  showFlightNotice((_title, _message, onRead) => {
    read = onRead;
  }, kept);
  await rerender({ phase: "air", live: true });
  expect(result.current.screen.open).toBe(false);
  expect(result.current.pocketOn).toBe(true);
  await act(async () => read());
  expect(result.current.screen.open).toBe(true);
  expect(result.current.pocketOn).toBe(false);
});

test("without pocket mode the take-off opens the screen as before", async () => {
  const { result, rerender } = await both();
  await rerender({ phase: "air", live: true });
  expect(result.current.screen.open).toBe(true);
  expect(result.current.pocketOn).toBe(false);
  expect(setBrightness).not.toHaveBeenCalled();
});

test("on foot nothing ends pocket mode", async () => {
  const { result, rerender } = await inPocket();
  await rerender({ phase: "foot", live: true });
  expect(result.current.screen.open).toBe(false);
  expect(result.current.pocketOn).toBe(true);
});

test("with no pocket mode mounted, leaving it does nothing", async () => {
  const { unmount } = await both();
  await unmount();
  expect(() => exitPocket()).not.toThrow();
  expect(setBrightness).not.toHaveBeenCalled();
});
