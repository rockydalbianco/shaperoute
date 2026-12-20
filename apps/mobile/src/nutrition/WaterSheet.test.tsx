import { fireEvent, render, screen } from "@testing-library/react-native";

import type { Units } from "../units/units";
import { WaterSheet } from "./WaterSheet";

// The sheet of «Water» (TASK-611): the glass, and «My daily water», empty
// unless the user writes it; MuW suggests no number.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

async function show(target: number | null = null, units: Units = "km", glass = 2) {
  const onSave = jest.fn();
  const onClose = jest.fn();
  await render(
    <WaterSheet
      visible
      glass={glass}
      target={target}
      units={units}
      onSave={onSave}
      onClose={onClose}
    />,
  );
  return { onSave, onClose };
}

test("the field starts empty, with nothing suggested", async () => {
  await show();
  expect(screen.getByTestId("water-target-input")).toHaveProp("value", "");
  expect(screen.getByTestId("water-target-input")).not.toHaveProp("placeholder");
  expect(screen.getByText("Optional. MuW doesn't suggest a number.")).toBeOnTheScreen();
  expect(
    screen.getByText("ml a day", { includeHiddenElements: true }),
  ).toBeOnTheScreen();
  expect(screen.queryByTestId("water-target-remove")).toBeNull();
});

test("the glass picked is checked, and saving with an empty field keeps no target", async () => {
  const { onSave } = await show();
  expect(screen.getByTestId("water-glass-2")).toHaveProp("accessibilityState", {
    checked: true,
  });
  await fireEvent.press(screen.getByTestId("water-glass-0"));
  await fireEvent.press(screen.getByTestId("water-save"));
  expect(onSave).toHaveBeenCalledWith(0, null);
});

test("a target is saved in millilitres", async () => {
  const { onSave } = await show();
  await fireEvent.changeText(screen.getByTestId("water-target-input"), "2000");
  await fireEvent.press(screen.getByTestId("water-save"));
  expect(onSave).toHaveBeenCalledWith(2, 2000);
});

test("with miles the glasses and the field are in fluid ounces", async () => {
  const { onSave } = await show(null, "mi");
  expect(screen.getByText("16 fl oz")).toBeOnTheScreen();
  expect(
    screen.getByText("fl oz a day", { includeHiddenElements: true }),
  ).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByTestId("water-target-input"), "64");
  await fireEvent.press(screen.getByTestId("water-save"));
  const [glass, ml] = onSave.mock.calls[0] as [number, number];
  expect(glass).toBe(2);
  expect(ml).toBeCloseTo(1892.7, 1);
});

test("a target that does not read cannot be saved", async () => {
  const { onSave } = await show();
  await fireEvent.changeText(screen.getByTestId("water-target-input"), "0");
  expect(screen.getByTestId("water-save")).toBeDisabled();
  await fireEvent.press(screen.getByTestId("water-save"));
  expect(onSave).not.toHaveBeenCalled();
});

test("a target written before shows, and «Remove target» takes it away", async () => {
  const { onSave } = await show(1500, "km", 4);
  expect(screen.getByTestId("water-target-input")).toHaveProp("value", "1500");
  await fireEvent.press(screen.getByTestId("water-target-remove"));
  expect(onSave).toHaveBeenCalledWith(4, null);
});

test("«Cancel» closes without saving", async () => {
  const { onSave, onClose } = await show();
  await fireEvent.press(screen.getByText("Cancel"));
  expect(onClose).toHaveBeenCalled();
  expect(onSave).not.toHaveBeenCalled();
});
