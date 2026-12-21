/**
 * TASK-628 part A: the pre-flight check's sheet. A touch ticks a line and
 * takes its tick away; the line that says whose list it is stays under it;
 * «Done» closes.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { type PreflightState, preflightState, resetPreflight } from "./preflight";
import { PreflightSheet } from "./PreflightSheet";

const mockSaved: PreflightState[][] = [];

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

const NOW = () => new Date(2026, 11, 21, 12, 0).getTime();

beforeEach(() => {
  resetPreflight();
  mockSaved.length = 0;
});

it("ticks a line with a touch and takes the tick away with another", async () => {
  await render(<PreflightSheet visible onClose={() => {}} now={NOW} />);
  const helmet = screen.getByTestId("preflight-item-helmet");
  expect(helmet.props.accessibilityState).toMatchObject({ checked: false });
  await act(async () => fireEvent.press(helmet));
  expect(
    screen.getByTestId("preflight-item-helmet").props.accessibilityState,
  ).toMatchObject({ checked: true });
  expect(preflightState().ticked).toEqual(["helmet"]);
  await act(async () => fireEvent.press(screen.getByTestId("preflight-item-helmet")));
  expect(preflightState().ticked).toEqual([]);
  expect(mockSaved).toHaveLength(2);
});

it("shows the six lines, the note under them, and closes with «Done»", async () => {
  const onClose = jest.fn();
  await render(<PreflightSheet visible onClose={onClose} now={NOW} />);
  expect(screen.getByText("Leg and chest straps closed")).toBeTruthy();
  expect(screen.getByText("Radio on")).toBeTruthy();
  expect(screen.getByText("Your own list. MuW does not check your gear.")).toBeTruthy();
  fireEvent.press(screen.getByTestId("preflight-done"));
  expect(onClose).toHaveBeenCalledTimes(1);
});
