import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createRef } from "react";

import { ActivitiesContext } from "../../activities/activitiesDoor";
import { NO_BODY, saveBody } from "../../body/bodyProfile";
import { forgetWeighIns, NO_WEIGH_INS, saveWeighIns } from "../../body/weighIns";
import { saveLanguageChoice } from "../../i18n/language";
import { DiaryView } from "../DiaryView";
import type { MemoryDisk } from "../photo/memoryDisk";
import { NO_MEALS } from "../plan";
import {
  forgetNutrition,
  mealsOn,
  writeDay,
  writePlanDay,
  writeTarget,
} from "../useNutrition";
import { forgetWater } from "../waterStore";
import {
  door,
  EVENING,
  food,
  PASTA,
  plate,
  REST,
  REST_SO_FAR,
  TODAY,
  YESTERDAY,
} from "./day.testing";
import { type DayPageHandle, DayPage, dayInWords } from "./DayPage";

// The new «Diary» whole (TASK-694 part A1): the same numbers and the same
// writing as the one of before, and each thing of it in its new place.

const mockOn = { quickAdd: false, water: false, trainingTarget: false };
jest.mock("../quickAddOn", () => ({
  get QUICK_ADD_ON() {
    return mockOn.quickAdd;
  },
}));
jest.mock("../waterOn", () => ({
  get WATER_ON() {
    return mockOn.water;
  },
}));
jest.mock("../trainingTargetOn", () => ({
  get TRAINING_TARGET_ON() {
    return mockOn.trainingTarget;
  },
}));

// «Time for your measurements» has its own tests: here, when it is there.
const mockMeasures = jest.fn();
jest.mock("../MeasuresDueCard", () => ({
  MeasuresDueCard: (props: { shown: boolean }) => {
    mockMeasures(props.shown);
    return null;
  },
}));

jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

const LUNCH = { ...NO_MEALS, lunch: [food(PASTA, 180)] };

afterEach(async () => {
  Object.assign(mockOn, { quickAdd: false, water: false, trainingTarget: false });
  mockMeasures.mockClear();
  await act(async () => {
    saveLanguageChoice("phone");
    forgetNutrition();
    forgetWater();
    forgetWeighIns();
    saveBody(NO_BODY);
  });
  disk.files.clear();
});

async function show(now: Date = EVENING) {
  const handle = createRef<DayPageHandle>();
  await render(
    <ActivitiesContext.Provider value={door()}>
      <DayPage today={TODAY} now={now} handle={handle} />
    </ActivitiesContext.Provider>,
  );
  return handle;
}

function day() {
  return screen.getByTestId("diary-day");
}

/** What the yellow «Add food» does. */
function addFood(handle: { current: DayPageHandle | null }) {
  return act(async () => handle.current?.addFood());
}

/** A food found by name, with its grams, on the page «Add food» open; and
 * back to the diary. */
async function choosePasta(grams: string) {
  await fireEvent.changeText(screen.getByTestId("add-food-search"), "pasta cooked");
  await fireEvent.press(screen.getByTestId(`add-food-row-${PASTA}`));
  await fireEvent.changeText(screen.getByTestId("add-food-grams-input"), grams);
  await fireEvent.press(screen.getByTestId("add-food-confirm"));
  await fireEvent.press(screen.getByTestId("add-food-done"));
}

test("the day in words: today, yesterday, and before with a capital", async () => {
  expect(dayInWords(TODAY, TODAY)).toBe("Today, Friday, December 18");
  expect(dayInWords(YESTERDAY, TODAY)).toBe("Yesterday, Thursday, December 17");
  await act(async () => saveLanguageChoice("it"));
  expect(dayInWords(TODAY, TODAY)).toBe("Oggi, venerdì 18 dicembre");
  expect(dayInWords("2026-12-16", TODAY)).toBe("Mercoledì 16 dicembre");
});

test("its numbers are the ones of the diary of before", async () => {
  await act(async () => {
    writeTarget(2100, false, null);
    writeDay(TODAY, { ...LUNCH, dinner: [plate("Soup", 200, [10, 20, 5])] });
  });
  const said = [
    "Eaten, 484 kcal",
    `Used (est.), ${REST_SO_FAR} kcal`,
    `Balance, −${REST_SO_FAR - 484} kcal, Deficit`,
  ];
  await render(
    <ActivitiesContext.Provider value={door()}>
      <DiaryView today={TODAY} now={EVENING} />
    </ActivitiesContext.Provider>,
  );
  for (const label of said) {
    expect(screen.getByLabelText(label)).toBeOnTheScreen();
  }
  expect(screen.getByTestId("diary-left")).toHaveTextContent("Left 1616 kcal");
  await show();
  for (const label of said) {
    expect(screen.getByLabelText(label)).toBeOnTheScreen();
  }
  expect(screen.getByLabelText("Left, 1616 kcal")).toBeOnTheScreen();
});

test("a food found by name goes in its meal, on the phone, and can be changed", async () => {
  await show();
  await fireEvent.press(screen.getByRole("button", { name: "Add food, Lunch" }));
  await choosePasta("180");
  expect(mealsOn(TODAY).lunch).toEqual([
    { food: expect.objectContaining({ key: PASTA }), grams: 180 },
  ]);
  expect(screen.getByTestId("meal-lunch-kcal")).toHaveTextContent("284 kcal");
  expect(screen.getByLabelText("Eaten, 284 kcal")).toBeOnTheScreen();

  await fireEvent.press(screen.getByTestId("meal-lunch-row"));
  await fireEvent.press(screen.getByTestId("meal-lunch-portion-0"));
  await fireEvent.changeText(screen.getByTestId("add-food-grams-input"), "100");
  await fireEvent.press(screen.getByTestId("add-food-confirm"));
  expect(mealsOn(TODAY).lunch[0].grams).toBe(100);

  await fireEvent.press(screen.getByTestId("meal-lunch-portion-0"));
  await fireEvent.press(screen.getByTestId("add-food-remove"));
  expect(mealsOn(TODAY).lunch).toEqual([]);
  expect(screen.getByTestId("meal-lunch-kcal")).toHaveTextContent("—");
});

test("the yellow «Add food» is on the meal of the hour", async () => {
  const handle = await show(new Date(2026, 11, 18, 12, 30));
  await addFood(handle);
  await choosePasta("50");
  expect(mealsOn(TODAY).lunch).toHaveLength(1);
});

test("on a day before it is on the first empty meal, and writes that day", async () => {
  await act(async () => {
    writeDay(YESTERDAY, { ...NO_MEALS, breakfast: [plate("Toast", 90)] });
  });
  const handle = await show();
  await fireEvent.press(screen.getByTestId("diary-previous"));
  await addFood(handle);
  // The page says the day it writes on.
  expect(screen.getByTestId("add-food-day")).toHaveTextContent(
    "Yesterday, Thursday, December 17",
  );
  await choosePasta("50");
  expect(mealsOn(YESTERDAY).lunch).toHaveLength(1);
  expect(mealsOn(TODAY)).toEqual(NO_MEALS);
});

test("the arrows and the week go from day to day, never past today", async () => {
  await act(async () => {
    writeDay(YESTERDAY, LUNCH);
    writeDay("2026-12-14", LUNCH);
  });
  await show();
  expect(day()).toHaveTextContent("Today, Friday, December 18");
  expect(screen.getByRole("button", { name: "Next day" })).toBeDisabled();

  await fireEvent.press(screen.getByRole("button", { name: "Previous day" }));
  expect(day()).toHaveTextContent("Yesterday, Thursday, December 17");
  expect(screen.getByLabelText(`Used (est.), ${REST} kcal`)).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("meal-lunch-row"));
  expect(screen.getByTestId("meal-lunch-portion-0")).toBeOnTheScreen();

  // Another day has its meals closed.
  await fireEvent.press(screen.getByTestId("diary-days-2026-12-14"));
  expect(day()).toHaveTextContent("Monday, December 14");
  expect(screen.getByTestId("meal-lunch-foods")).toBeOnTheScreen();
  expect(screen.queryByTestId("meal-lunch-portion-0")).toBeNull();

  await fireEvent.press(screen.getByRole("button", { name: "Next day" }));
  expect(day()).toHaveTextContent("Tuesday, December 15");
});

test("«Same as yesterday» fills the empty meal, and goes", async () => {
  await act(async () => {
    writeDay(YESTERDAY, LUNCH);
  });
  await show();
  await fireEvent.press(
    screen.getByRole("button", { name: "Lunch: same as yesterday" }),
  );
  expect(mealsOn(TODAY).lunch).toEqual(LUNCH.lunch);
  expect(screen.queryByText("Same as yesterday")).toBeNull();
});

test("«Eaten as planned» while the day is empty and has a plan", async () => {
  await act(async () => {
    writePlanDay("fri", LUNCH);
  });
  await show();
  await fireEvent.press(screen.getByRole("button", { name: "Eaten as planned" }));
  expect(mealsOn(TODAY).lunch).toEqual(LUNCH.lunch);
  expect(screen.queryByTestId("diary-as-planned")).toBeNull();
});

test("a day with no plan does not offer it", async () => {
  await show();
  expect(screen.queryByTestId("diary-as-planned")).toBeNull();
});

test("«Add food» stays open for more than one food, and the diary counts them", async () => {
  mockOn.quickAdd = true;
  await act(async () => {
    writeDay(YESTERDAY, LUNCH);
  });
  await show();
  await fireEvent.press(screen.getByTestId("meal-dinner-add"));
  expect(screen.queryByTestId("add-food-day")).toBeNull();
  await fireEvent.press(screen.getByTestId(`add-food-row-${PASTA}-sign`));
  await fireEvent.press(screen.getByTestId("add-food-quick"));
  await fireEvent.changeText(screen.getByTestId("quick-add-kcal"), "650");
  await fireEvent.press(screen.getByTestId("quick-add-confirm"));
  expect(screen.getByTestId("add-food")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("add-food-done"));
  expect(screen.queryByTestId("add-food")).toBeNull();
  expect(screen.getByTestId("meal-dinner-kcal")).toHaveTextContent("934 kcal");

  // Touched, a plate is changed as its numbers, not as grams.
  await fireEvent.press(screen.getByTestId("meal-dinner-row"));
  await fireEvent.press(screen.getByTestId("meal-dinner-portion-1"));
  await fireEvent.changeText(screen.getByTestId("quick-add-kcal"), "700");
  await fireEvent.press(screen.getByTestId("quick-add-confirm"));
  expect(mealsOn(TODAY).dinner).toHaveLength(2);
  expect(screen.getByTestId("meal-dinner-kcal")).toHaveTextContent("984 kcal");
});

test("the target is written from its line, and counted at once", async () => {
  await show();
  await fireEvent.press(screen.getByRole("button", { name: "Set my daily target" }));
  await fireEvent.changeText(screen.getByTestId("target-input"), "2100");
  await fireEvent.press(screen.getByTestId("target-save"));
  expect(screen.getByLabelText("Left, 2100 kcal")).toBeOnTheScreen();
  expect(screen.getByTestId("diary-target-name")).toHaveTextContent(
    "My daily target 2100 kcal (set by you)",
  );
});

test("with a target for each kind of day, a tap makes it the other", async () => {
  mockOn.trainingTarget = true;
  await act(async () => {
    writeTarget(2100, false, 2500);
  });
  await show();
  expect(screen.getByLabelText("Left, 2100 kcal")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Mark as training day" }));
  expect(screen.getByLabelText("Left, 2500 kcal")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Mark as rest day" }));
  expect(screen.getByLabelText("Left, 2100 kcal")).toBeOnTheScreen();
});

test("«Used (est.)» opens the energy, with the rest counted up to now", async () => {
  await show();
  await fireEvent.press(screen.getByTestId("diary-used"));
  expect(screen.getByTestId("energy-sheet")).toBeOnTheScreen();
  expect(screen.getByTestId("energy-used")).toHaveTextContent(`${REST_SO_FAR} kcal`);
});

test("the weight opens its page, and «+» writes one without leaving the day", async () => {
  await act(async () => {
    saveWeighIns({ ...NO_WEIGH_INS, entries: [{ day: YESTERDAY, kg: 71.8 }] });
  });
  await show();
  await fireEvent.press(screen.getByRole("button", { name: "Add a weigh-in" }));
  await fireEvent.changeText(screen.getByTestId("weigh-in-sheet-input"), "71.5");
  await fireEvent.press(screen.getByTestId("weigh-in-sheet-save"));
  expect(screen.getByLabelText("Weight, 71.5 kg")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("weight-tile"));
  expect(screen.getByTestId("weight-page")).toBeOnTheScreen();
});

test("the water is there when it is on, with its sheet", async () => {
  await show();
  expect(screen.queryByText("Water")).toBeNull();
  mockOn.water = true;
  await show();
  await fireEvent.press(screen.getByRole("button", { name: "Add a glass of 250 ml" }));
  await fireEvent.press(screen.getByTestId("water-tile"));
  expect(screen.getByTestId("water-day-sheet")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("water-day-close"));
  expect(screen.getByTestId("water-tile")).toHaveProp(
    "accessibilityLabel",
    "Water, 250 ml",
  );
});

test("the weigh-in, the congratulations and the measurements are of today alone", async () => {
  await act(async () => {
    saveBody({ sex: "female", weightKg: 80, heightCm: 175, birthYear: 1990 });
    saveWeighIns({
      ...NO_WEIGH_INS,
      entries: [
        { day: "2026-11-20", kg: 80 },
        { day: "2026-11-27", kg: 77.9 },
      ],
      goal: { kg: 76, fromKg: 80 },
      milestones: [78],
    });
  });
  await show();
  expect(screen.getByTestId("celebration")).toBeOnTheScreen();
  expect(screen.getByTestId("weigh-in-card")).toBeOnTheScreen();
  expect(mockMeasures).toHaveBeenLastCalledWith(true);

  await fireEvent.press(screen.getByTestId("diary-previous"));
  expect(screen.queryByTestId("celebration")).toBeNull();
  expect(screen.queryByTestId("weigh-in-card")).toBeNull();
  // It stays on the page, for the notification touched to open its form.
  expect(mockMeasures).toHaveBeenLastCalledWith(false);
});

test("«This week» stays at the foot until the page of the trend", async () => {
  await show();
  expect(screen.getByTestId("diary-week")).toBeOnTheScreen();
});
