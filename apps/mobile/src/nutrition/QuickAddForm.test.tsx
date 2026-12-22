import { fireEvent, render, screen } from "@testing-library/react-native";

import { quickPortion } from "./quickAdd";
import { QuickAddForm } from "./QuickAddForm";

const EMPTY = { name: "", kcal: null, proteinG: null, carbsG: null, fatG: null };

async function open(props: Partial<Parameters<typeof QuickAddForm>[0]> = {}) {
  const onPortion = jest.fn();
  const onRemove = jest.fn();
  const onCancel = jest.fn();
  await render(
    <QuickAddForm
      onPortion={onPortion}
      onRemove={onRemove}
      onCancel={onCancel}
      {...props}
    />,
  );
  return { onPortion, onRemove, onCancel };
}

test("a new one asks a name, the calories and the three optional numbers", async () => {
  await open();
  expect(screen.getByRole("header", { name: "Quick add" })).toBeOnTheScreen();
  for (const label of [
    "Name (optional)",
    "Calories (kcal)",
    "Protein (g)",
    "Carbs (g)",
    "Fat (g)",
  ]) {
    expect(screen.getByLabelText(label)).toBeOnTheScreen();
  }
  expect(
    screen.getByText(
      "Optional. They count in protein, carbs and fat only if you write all three.",
    ),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("quick-add-confirm")).toHaveTextContent("Add");
  expect(screen.queryByTestId("quick-add-remove")).toBeNull();
});

test("«Add» gives the portion once the calories are written", async () => {
  const { onPortion } = await open({ startName: "Pizza out" });
  expect(screen.getByTestId("quick-add-confirm")).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId("quick-add-kcal"), "850");
  await fireEvent.press(screen.getByTestId("quick-add-confirm"));
  expect(onPortion).toHaveBeenCalledWith(
    quickPortion({ ...EMPTY, name: "Pizza out", kcal: 850 }),
  );
});

test("a number outside what it holds, or one that does not read, adds nothing", async () => {
  await open();
  await fireEvent.changeText(screen.getByTestId("quick-add-kcal"), "9999");
  expect(screen.getByTestId("quick-add-confirm")).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId("quick-add-kcal"), "700");
  expect(screen.getByTestId("quick-add-confirm")).toBeEnabled();
  await fireEvent.changeText(screen.getByTestId("quick-add-fat"), "1.2.3");
  expect(screen.getByTestId("quick-add-confirm")).toBeDisabled();
});

test("one already written opens on its numbers, with «Save» and «Remove»", async () => {
  const portion = quickPortion({ ...EMPTY, name: "Pizza", kcal: 850, proteinG: 30 })!;
  const { onPortion, onRemove } = await open({ portion });
  expect(screen.getByTestId("quick-add-name")).toHaveDisplayValue("Pizza");
  expect(screen.getByTestId("quick-add-kcal")).toHaveDisplayValue("850");
  expect(screen.getByTestId("quick-add-protein")).toHaveDisplayValue("30");
  expect(screen.getByTestId("quick-add-carbs")).toHaveDisplayValue("");
  await fireEvent.changeText(screen.getByTestId("quick-add-kcal"), "900");
  await fireEvent.press(screen.getByTestId("quick-add-confirm"));
  expect(onPortion).toHaveBeenCalledWith(
    quickPortion({ ...EMPTY, name: "Pizza", kcal: 900, proteinG: 30 }),
  );
  expect(screen.getByTestId("quick-add-confirm")).toHaveTextContent("Save");
  await fireEvent.press(screen.getByTestId("quick-add-remove"));
  expect(onRemove).toHaveBeenCalled();
});
