/**
 * TASK-628 part A: the pre-flight check's sheet. A touch ticks a line and
 * takes its tick away; the line that says whose list it is stays under it;
 * «Done» closes.
 */
import { StyleSheet } from "react-native";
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

// Part B: «Edit» changes the list; «Done» goes back to ticking.

it("adds, rewrites, moves and removes lines, then restores the six", async () => {
  await render(<PreflightSheet visible onClose={() => {}} now={NOW} />);
  await act(async () => fireEvent.press(screen.getByTestId("preflight-edit")));
  expect(screen.queryByTestId("preflight-note")).toBeNull();
  // A long line wraps in its field instead of being cut (seen in the
  // simulator, 2026-12-21); Return ends the editing, it adds no new line.
  expect(screen.getByTestId("preflight-text-reserve").props).toMatchObject({
    multiline: true,
    submitBehavior: "blurAndSubmit",
  });
  // With the keyboard up the sheet is shorter than its lines: the list
  // shrinks and scrolls, so the «New item» field stays above the keyboard.
  expect(
    StyleSheet.flatten(screen.getByTestId("preflight-edit-list").props.style),
  ).toMatchObject({
    flexShrink: 1,
  });
  expect(
    screen.getByTestId("preflight-up-straps").props.accessibilityState,
  ).toMatchObject({ disabled: true });

  await act(async () =>
    fireEvent.changeText(screen.getByTestId("preflight-new"), "Speed bar hooked"),
  );
  await act(async () => fireEvent.press(screen.getByTestId("preflight-add")));
  expect(preflightState().items?.map((item) => item.id)).toContain("own-1");
  expect(screen.getByTestId("preflight-new").props.value).toBe("");

  await act(async () =>
    fireEvent(screen.getByTestId("preflight-text-helmet"), "endEditing", {
      nativeEvent: { text: "Helmet on" },
    }),
  );
  await act(async () => fireEvent.press(screen.getByTestId("preflight-up-own-1")));
  await act(async () => fireEvent.press(screen.getByTestId("preflight-remove-radio")));
  expect(preflightState().items?.map((item) => item.id)).toEqual([
    "straps",
    "carabiners",
    "reserve",
    "helmet",
    "lines",
    "own-1",
  ]);
  expect(preflightState().items?.[3].text).toBe("Helmet on");

  await act(async () => fireEvent.press(screen.getByTestId("preflight-restore")));
  expect(preflightState().items).toBeUndefined();
  expect(screen.getByTestId("preflight-text-radio").props.defaultValue).toBe(
    "Radio on",
  );

  // «Done» goes back to the list to tick.
  await act(async () => fireEvent.press(screen.getByTestId("preflight-done")));
  expect(screen.getByTestId("preflight-item-radio")).toBeTruthy();
  expect(screen.queryByTestId("preflight-text-radio")).toBeNull();
});

it("with twelve lines there is no field to add one", async () => {
  await render(<PreflightSheet visible onClose={() => {}} now={NOW} />);
  await act(async () => fireEvent.press(screen.getByTestId("preflight-edit")));
  for (let n = 1; n <= 6; n += 1) {
    await act(async () =>
      fireEvent.changeText(screen.getByTestId("preflight-new"), `Line ${n}`),
    );
    await act(async () => fireEvent.press(screen.getByTestId("preflight-add")));
  }
  expect(screen.queryByTestId("preflight-new")).toBeNull();
  expect(screen.getByTestId("preflight-restore")).toBeTruthy();
});
