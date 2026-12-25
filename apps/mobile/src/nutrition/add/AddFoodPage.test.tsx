import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ComponentProps } from "react";
import { AccessibilityInfo } from "react-native";

import { saveLanguageChoice } from "../../i18n/language";
import { food, PASTA, plate, TODAY, YESTERDAY } from "../day/day.testing";
import type { MemoryDisk } from "../photo/memoryDisk";
import { NO_MEALS } from "../plan";
import { forgetNutrition, mealsOn, writeDay } from "../useNutrition";
import { AddFoodPage } from "./AddFoodPage";

// The new «Add food» (TASK-694 part A2): what a touch writes, in which meal,
// and what the page says of it. Its lists and its steps are in
// AddFoodPageLists.test.tsx.

jest.mock("../quickAddOn", () => ({ QUICK_ADD_ON: true }));
jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

const APPLE = "usda-171688";
const BREAD = "usda-172688";

/** Yesterday's dinner: what «+» writes again. */
const DINNER = {
  ...NO_MEALS,
  dinner: [food(PASTA, 180), food(APPLE, 150), food(BREAD, 60)],
};

afterEach(async () => {
  jest.restoreAllMocks();
  await act(async () => {
    saveLanguageChoice("phone");
    forgetNutrition();
  });
  disk.files.clear();
});

async function show(fields: Partial<ComponentProps<typeof AddFoodPage>> = {}) {
  const onClose = jest.fn();
  await render(
    <AddFoodPage visible day={TODAY} meal="dinner" onClose={onClose} {...fields} />,
  );
  return onClose;
}

function button(name: string) {
  return screen.getByRole("button", { name });
}

function row(key: string) {
  return screen.getByTestId(`add-food-row-${key}`);
}

/** «Pasta, cooked 180»: the foods of a meal in short. */
function eaten(meal: keyof typeof NO_MEALS, day = TODAY) {
  return mealsOn(day)[meal].map((portion) => `${portion.food.name} ${portion.grams}`);
}

test("«+» writes a food at once with the grams of the last time, and stays open", async () => {
  const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
  await act(async () => {
    writeDay(YESTERDAY, DINNER);
  });
  const onClose = await show();
  expect(row(PASTA)).toHaveTextContent("Pasta, cooked180 g · 284 kcal");
  expect(row(PASTA)).toHaveAccessibleName("Pasta, cooked, 180 g, 284 kcal");

  await fireEvent.press(button("Add Pasta, cooked, 180 g, 284 kcal"));
  expect(eaten("dinner")).toEqual(["Pasta, cooked 180"]);
  // In words too, never with the green alone.
  expect(row(PASTA)).toHaveTextContent("Pasta, cookedAdded · 180 g · 284 kcal");
  expect(row(PASTA)).toHaveAccessibleName("Pasta, cooked, Added, 180 g, 284 kcal");
  expect(said).toHaveBeenCalledWith("Added");
  expect(onClose).not.toHaveBeenCalled();
});

test("the same sign takes it away: its row stays, with its grams", async () => {
  await act(async () => {
    writeDay(YESTERDAY, DINNER);
  });
  await show();
  await fireEvent.press(button("Add Pasta, cooked, 180 g, 284 kcal"));
  await fireEvent.press(button("Remove Pasta, cooked"));
  expect(mealsOn(TODAY)).toEqual(NO_MEALS);
  expect(button("Add Pasta, cooked, 180 g, 284 kcal")).toBeOnTheScreen();
  // Yesterday is as it was.
  expect(mealsOn(YESTERDAY)).toEqual(DINNER);
});

test("three foods in a row, in the right meal; without one the other two are as they were", async () => {
  await act(async () => {
    writeDay(YESTERDAY, DINNER);
  });
  const onClose = await show();
  await fireEvent.press(button("Add Pasta, cooked, 180 g, 284 kcal"));
  await fireEvent.press(button("Add Apple, 150 g, 78 kcal"));
  await fireEvent.press(button("Add Bread, whole-wheat, 60 g, 151 kcal"));
  expect(onClose).not.toHaveBeenCalled();
  const [pasta, apple, bread] = mealsOn(TODAY).dinner;
  expect(mealsOn(TODAY)).toEqual({
    ...NO_MEALS,
    dinner: [food(PASTA, 180), food(APPLE, 150), food(BREAD, 60)],
  });

  await fireEvent.press(button("Remove Apple"));
  const left = mealsOn(TODAY).dinner;
  expect(left).toHaveLength(2);
  expect(left[0]).toBe(pasta);
  expect(left[1]).toBe(bread);
  expect(left).not.toContain(apple);
  expect(row(PASTA)).toHaveTextContent(/Added/);
  expect(row(APPLE)).not.toHaveTextContent(/Added/);
  expect(row(BREAD)).toHaveTextContent(/Added/);
});

test("a food never written has no «+»: its name opens its grams", async () => {
  await show();
  await fireEvent.changeText(screen.getByTestId("add-food-search"), "pasta cooked");
  expect(row(PASTA)).toHaveTextContent("Pasta, cooked158 kcal / 100 g");
  expect(row(PASTA)).toHaveAccessibleName("Pasta, cooked, 158 kcal per 100 g");
  expect(screen.queryByTestId(`add-food-row-${PASTA}-sign`)).toBeNull();

  await fireEvent.press(row(PASTA));
  expect(screen.getByTestId("add-food-grams-input")).toHaveDisplayValue("");
  await fireEvent.changeText(screen.getByTestId("add-food-grams-input"), "90");
  await fireEvent.press(button("Add to dinner"));
  expect(eaten("dinner")).toEqual(["Pasta, cooked 90"]);

  // Back to the lists, with the search empty and the new food on top.
  expect(screen.getByTestId("add-food-search")).toHaveDisplayValue("");
  expect(screen.getByRole("tab", { name: "Recent" })).toBeSelected();
  expect(row(PASTA)).toHaveTextContent(/Added · 90 g/);
});

test("the name of one added changes its grams, or takes it away", async () => {
  await act(async () => {
    writeDay(TODAY, DINNER);
  });
  await show();
  await fireEvent.press(row(APPLE));
  expect(screen.getByTestId("add-food-grams-input")).toHaveDisplayValue("150");
  await fireEvent.changeText(screen.getByTestId("add-food-grams-input"), "200");
  await fireEvent.press(button("Save"));
  expect(eaten("dinner")).toEqual([
    "Pasta, cooked 180",
    "Apple 200",
    "Bread, whole-wheat 60",
  ]);
  expect(row(APPLE)).toHaveTextContent(/Added · 200 g/);

  await fireEvent.press(row(APPLE));
  await fireEvent.press(button("Remove"));
  expect(eaten("dinner")).toEqual(["Pasta, cooked 180", "Bread, whole-wheat 60"]);
  // «+» has the grams it had last.
  expect(button("Add Apple, 200 g, 104 kcal")).toBeOnTheScreen();
});

test("no row moves while the page is open on a meal", async () => {
  await act(async () => {
    writeDay(YESTERDAY, DINNER);
  });
  await show();
  const order = () =>
    screen.getAllByTestId(/^add-food-row-usda-\d+$/).map((each) => each.props.testID);
  const before = order();
  expect(before).toEqual([BREAD, APPLE, PASTA].map((key) => `add-food-row-${key}`));
  await fireEvent.press(button("Add Pasta, cooked, 180 g, 284 kcal"));
  expect(order()).toEqual(before);
  await fireEvent.press(button("Remove Pasta, cooked"));
  expect(order()).toEqual(before);
});

test("what the meal had before the page opened says so too", async () => {
  await act(async () => {
    writeDay(TODAY, { ...NO_MEALS, dinner: [food(PASTA, 100), plate("", 300)] });
  });
  await show();
  expect(row(PASTA)).toHaveAccessibleName("Pasta, cooked, Added, 100 g, 158 kcal");
  // A plate with no name, which «Recent» leaves out.
  expect(button("Quick add, Added, 300 kcal")).toBeOnTheScreen();
  await fireEvent.press(button("Remove Quick add"));
  expect(eaten("dinner")).toEqual(["Pasta, cooked 100"]);
});

test("a food is added to one meal at a time: in another it can be again", async () => {
  await act(async () => {
    writeDay(TODAY, { ...NO_MEALS, lunch: [food(APPLE, 150)] });
  });
  await show();
  expect(row(APPLE)).not.toHaveTextContent(/Added/);
  await fireEvent.press(button("Add Apple, 150 g, 78 kcal"));
  expect(eaten("lunch")).toEqual(["Apple 150"]);
  expect(eaten("dinner")).toEqual(["Apple 150"]);
  // A portion of its own: changing one leaves the other.
  expect(mealsOn(TODAY).dinner[0]).not.toBe(mealsOn(TODAY).lunch[0]);
});

test("the title is touched to write in another meal", async () => {
  await act(async () => {
    writeDay(YESTERDAY, {
      ...NO_MEALS,
      lunch: [food(APPLE, 200)],
      dinner: [food(APPLE, 150)],
    });
  });
  await show();
  expect(button("Add to dinner")).toBeCollapsed();
  await fireEvent.press(button("Add to dinner"));
  expect(button("Add to dinner")).toBeExpanded();
  expect(screen.getByRole("radio", { name: "Dinner" })).toBeChecked();
  expect(screen.getByRole("radio", { name: "Lunch" })).not.toBeChecked();

  await fireEvent.press(screen.getByRole("radio", { name: "Lunch" }));
  expect(button("Add to lunch")).toBeCollapsed();
  expect(screen.queryByRole("radio")).toBeNull();
  // The grams are those of the last lunch, and it goes in this one.
  await fireEvent.press(button("Add Apple, 200 g, 104 kcal"));
  expect(eaten("lunch")).toEqual(["Apple 200"]);
  expect(eaten("dinner")).toEqual([]);
});

test("the foot says what the whole meal holds, and «Done» closes", async () => {
  await act(async () => {
    writeDay(YESTERDAY, DINNER);
  });
  const onClose = await show();
  const foot = () => screen.getByTestId("add-food-meal-now");
  // Nothing written is not a meal of 0 kcal.
  expect(foot()).toHaveAccessibleName("Dinner, —");
  await fireEvent.press(button("Add Pasta, cooked, 180 g, 284 kcal"));
  expect(foot()).toHaveAccessibleName("Dinner · 1 food, 284 kcal");
  await fireEvent.press(button("Add Apple, 150 g, 78 kcal"));
  expect(foot()).toHaveAccessibleName("Dinner · 2 foods, 362 kcal");
  // On two lines, the number goes down with its word.
  expect(screen.getByText("Dinner · 2 foods").props.children).toBe(
    "Dinner · 2\u00A0foods",
  );
  await fireEvent.press(button("Done"));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("«✕» loses nothing: everything is written already", async () => {
  await act(async () => {
    writeDay(YESTERDAY, DINNER);
  });
  const onClose = await show();
  await fireEvent.press(button("Add Apple, 150 g, 78 kcal"));
  await fireEvent.press(button("Close"));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(eaten("dinner")).toEqual(["Apple 150"]);
});

test("on a day before, its name is under the title and it writes there", async () => {
  await act(async () => {
    writeDay("2026-12-16", DINNER);
  });
  await show({ day: YESTERDAY, dayName: "Yesterday, Thursday, December 17" });
  expect(screen.getByTestId("add-food-day")).toHaveTextContent(
    "Yesterday, Thursday, December 17",
  );
  await fireEvent.press(button("Add Apple, 150 g, 78 kcal"));
  expect(eaten("dinner", YESTERDAY)).toEqual(["Apple 150"]);
  expect(mealsOn(TODAY)).toEqual(NO_MEALS);
});

test("today has no name under the title", async () => {
  await show();
  expect(screen.queryByTestId("add-food-day")).toBeNull();
});

test("Android's «back» leaves a step for the lists, and the lists for the diary", async () => {
  await act(async () => {
    writeDay(YESTERDAY, DINNER);
  });
  const onClose = await show();
  await fireEvent.press(row(PASTA));
  expect(screen.getByTestId("add-food-grams")).toBeOnTheScreen();
  await fireEvent(screen.getByTestId("add-food"), "requestClose");
  expect(screen.queryByTestId("add-food-grams")).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
  await fireEvent(screen.getByTestId("add-food"), "requestClose");
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("a step covers the lists, and «‹» finds them as they were", async () => {
  await act(async () => {
    writeDay(YESTERDAY, DINNER);
  });
  await show();
  await fireEvent.changeText(screen.getByTestId("add-food-search"), "apple");
  await fireEvent.press(row(APPLE));
  // Under the step, out of reach of a screen reader.
  expect(screen.queryByTestId("add-food-search")).toBeNull();
  await fireEvent.press(button("Back"));
  expect(screen.getByTestId("add-food-search")).toHaveDisplayValue("apple");
});

test("each opening starts from its own meal, with an empty search", async () => {
  const close = jest.fn();
  const page = (visible: boolean) => (
    <AddFoodPage visible={visible} day={TODAY} meal="lunch" onClose={close} />
  );
  await render(page(true));
  await fireEvent.press(button("Add to lunch"));
  await fireEvent.press(screen.getByRole("radio", { name: "Snacks" }));
  await fireEvent.changeText(screen.getByTestId("add-food-search"), "apple");
  await screen.rerender(page(false));
  expect(screen.queryByTestId("add-food")).toBeNull();
  await screen.rerender(page(true));
  expect(button("Add to lunch")).toBeOnTheScreen();
  expect(screen.getByTestId("add-food-search")).toHaveDisplayValue("");
});

test("in Italian and in German", async () => {
  await act(async () => {
    saveLanguageChoice("it");
    writeDay(YESTERDAY, DINNER);
  });
  await show();
  expect(button("Aggiungi a cena")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId(`add-food-row-${APPLE}-sign`));
  expect(row(APPLE)).toHaveTextContent("MelaAggiunto · 150 g · 78 kcal");
  expect(button("Togli Mela")).toBeOnTheScreen();
  expect(screen.getByTestId("add-food-meal-now")).toHaveAccessibleName(
    "Cena · 1 cibo, 78 kcal",
  );
  await act(async () => saveLanguageChoice("de"));
  expect(row(APPLE)).toHaveTextContent("ApfelHinzugefügt · 150 g · 78 kcal");
  expect(button("Apfel entfernen")).toBeOnTheScreen();
});
