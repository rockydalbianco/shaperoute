/**
 * «Repeats» and its two questions (TASK-610 part B2): three radios, «Which
 * dates?» with «Only this date» and «This and the next dates», and «Stop
 * repeating» asked once more with the outing's title.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Alert } from "react-native";

import { askStopRepeating, askWhichDates, RepeatChoice } from "./RepeatChoice";

test("three radios, the chosen one checked; a touch chooses", async () => {
  const onChange = jest.fn();
  await render(<RepeatChoice value={0} onChange={onChange} />);
  expect(screen.getByText("Repeats")).toBeTruthy();
  expect(screen.getByText("Never")).toBeTruthy();
  expect(screen.getByText("Every week")).toBeTruthy();
  expect(screen.getByText("Every 2 weeks")).toBeTruthy();
  expect(screen.getByTestId("group-run-repeat-0").props.accessibilityState).toEqual(
    expect.objectContaining({ checked: true }),
  );
  expect(screen.getByTestId("group-run-repeat-1").props.accessibilityState).toEqual(
    expect.objectContaining({ checked: false }),
  );
  await fireEvent.press(screen.getByTestId("group-run-repeat-2"));
  expect(onChange).toHaveBeenCalledWith(2);
});

test("«Which dates?»: this one, or this and the next", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const onOnly = jest.fn();
  const onNext = jest.fn();
  askWhichDates(onOnly, onNext);
  const [title, , buttons] = alert.mock.calls[0];
  expect(title).toBe("Which dates?");
  expect(buttons!.map((button) => button.text)).toEqual([
    "Only this date",
    "This and the next dates",
    "Not now",
  ]);
  buttons![0].onPress!();
  buttons![1].onPress!();
  expect(onOnly).toHaveBeenCalledTimes(1);
  expect(onNext).toHaveBeenCalledTimes(1);
  alert.mockRestore();
});

test("«Stop repeating» says the title and what happens, then stops", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const onStop = jest.fn();
  askStopRepeating("Tuesday lake loop", onStop);
  const [title, message, buttons] = alert.mock.calls[0];
  expect(title).toBe("Stop repeating");
  expect(message).toBe(
    "Stop repeating Tuesday lake loop? The next dates are cancelled and whoever is going is told.",
  );
  expect(buttons![0].style).toBe("cancel");
  expect(onStop).not.toHaveBeenCalled();
  buttons![1].onPress!();
  expect(onStop).toHaveBeenCalledTimes(1);
  alert.mockRestore();
});
