/**
 * A question with more choices than Android's alert shows (TASK-720): the
 * system's alert on iPhone and for three or fewer; on Android the app's
 * own window, with every choice.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Alert, type AlertButton, Platform } from "react-native";

import { askChoices, askedNow, resetAsked } from "./askChoices";
import { ChoicesHost, shownChoices } from "./ChoicesHost";

const realOS = Platform.OS;
let alert: jest.SpyInstance;

beforeEach(() => {
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

afterEach(async () => {
  await act(async () => resetAsked());
  Platform.OS = realOS;
  jest.restoreAllMocks();
});

function five(calls: string[] = []): AlertButton[] {
  return [
    { text: "Send", onPress: () => calls.push("send") },
    { text: "Feed", onPress: () => calls.push("feed") },
    { text: "Keep", style: "cancel", onPress: () => calls.push("keep") },
    { text: "Link", onPress: () => calls.push("link") },
    { text: "Stop", style: "destructive", onPress: () => calls.push("stop") },
  ];
}

test("on iPhone it is the system's alert, with what it was given", async () => {
  Platform.OS = "ios";
  await render(<ChoicesHost />);
  const choices = five();
  await act(async () => askChoices("Sharing live", undefined, choices));
  expect(alert).toHaveBeenCalledWith("Sharing live", undefined, choices);
  expect(askedNow()).toBeNull();
  expect(screen.queryByTestId("choices-window")).toBeNull();
});

test("on Android three choices are still the system's alert", async () => {
  Platform.OS = "android";
  await render(<ChoicesHost />);
  const choices = five().slice(0, 3);
  await act(async () => askChoices("Block Ada?", "Explained", choices));
  expect(alert).toHaveBeenCalledWith("Block Ada?", "Explained", choices);
  expect(screen.queryByTestId("choices-window")).toBeNull();
});

test("on Android more than three are all shown, the way out last", async () => {
  Platform.OS = "android";
  await render(<ChoicesHost />);
  await act(async () => askChoices("Sharing live", "What now", five()));
  expect(alert).not.toHaveBeenCalled();
  expect(screen.getByRole("header", { name: "Sharing live" })).toBeOnTheScreen();
  expect(screen.getByText("What now")).toBeOnTheScreen();
  for (const name of ["Send", "Feed", "Link", "Stop", "Keep"]) {
    expect(screen.getByRole("button", { name })).toBeOnTheScreen();
  }
  expect(shownChoices(five()).map((one) => one.text)).toEqual([
    "Send",
    "Feed",
    "Link",
    "Stop",
    "Keep",
  ]);
});

test("a choice does its own thing, once, and the window goes", async () => {
  Platform.OS = "android";
  const calls: string[] = [];
  await render(<ChoicesHost />);
  await act(async () => askChoices("Sharing live", undefined, five(calls)));
  await fireEvent.press(screen.getByRole("button", { name: "Stop" }));
  expect(calls).toEqual(["stop"]);
  expect(screen.queryByTestId("choices-window")).toBeNull();
});

test("a touch outside is the way out", async () => {
  Platform.OS = "android";
  const calls: string[] = [];
  await render(<ChoicesHost />);
  await act(async () => askChoices("Sharing live", undefined, five(calls)));
  await fireEvent.press(
    // Not a control for a screen reader: «Cancel» is.
    screen.getByTestId("choices-outside", { includeHiddenElements: true }),
  );
  expect(calls).toEqual(["keep"]);
  expect(screen.queryByTestId("choices-window")).toBeNull();
});

test("the back button is the way out", async () => {
  Platform.OS = "android";
  const calls: string[] = [];
  await render(<ChoicesHost />);
  await act(async () => askChoices("Sharing live", undefined, five(calls)));
  // The Modal is the first above the window that has a back button.
  let modal = screen.getByTestId("choices-window").parent;
  while (modal !== null && modal.props.onRequestClose === undefined) {
    modal = modal.parent;
  }
  await act(async () => (modal?.props.onRequestClose as () => void)());
  expect(calls).toEqual(["keep"]);
  expect(screen.queryByTestId("choices-window")).toBeNull();
});

test("a way out with nothing to do just closes", async () => {
  Platform.OS = "android";
  await render(<ChoicesHost />);
  const choices: AlertButton[] = [
    { text: "A" },
    { text: "B" },
    { text: "C" },
    { text: "Cancel", style: "cancel" },
  ];
  await act(async () => askChoices("Why", undefined, choices));
  await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByTestId("choices-window")).toBeNull();
});

test("a choice that asks again shows the next question", async () => {
  Platform.OS = "android";
  const calls: string[] = [];
  await render(<ChoicesHost />);
  const second = five(calls);
  await act(async () =>
    askChoices("First", undefined, [
      { text: "A" },
      { text: "B" },
      { text: "C" },
      { text: "More", onPress: () => askChoices("Second", undefined, second) },
    ]),
  );
  await fireEvent.press(screen.getByRole("button", { name: "More" }));
  expect(screen.getByRole("header", { name: "Second" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Link" }));
  expect(calls).toEqual(["link"]);
});

test("with no window in the app the system's alert is all there is", () => {
  Platform.OS = "android";
  const choices = five();
  askChoices("Sharing live", undefined, choices);
  expect(alert).toHaveBeenCalledWith("Sharing live", undefined, choices);
  expect(askedNow()).toBeNull();
});
