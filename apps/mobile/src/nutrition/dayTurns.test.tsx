import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import { OnScreenContext } from "../ui/backLayers";
import { FOOD_TABLE } from "./foodTable";
import { NutritionPage } from "./NutritionPage";
import { OwnBalance } from "./OwnBalance";
import { NO_MEALS, withPortion } from "./plan";
import { forgetNutrition, mealsOn, seeNotice, writeDay } from "./useNutrition";

// The turn of the day with «Nutrition» open (TASK-678): a page left open
// stayed on the day before, and what was added in the morning went there.
// Here with the «Diary» of before, the way back from the new one; the same
// nights on the new page are in day/NutritionPageLook.test.tsx.

jest.mock("./nutritionLookOn", () => ({ NUTRITION_LOOK_ON: false }));
jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// The phone's documents folder, in memory, as in nutritionStore.test.ts.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } }, files };
});

const disk = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const MINUTE = 60 * 1000;
/** A Wednesday, and the day after it. */
const EVE = "2026-12-23";
const NEXT = "2026-12-24";
const FOOD = FOOD_TABLE[0];
const KCAL = `${Math.round(FOOD.kcalPer100g)} kcal`;

let listeners: ((next: AppStateStatus) => void)[] = [];

beforeEach(async () => {
  listeners = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    listeners.push(listener as (next: AppStateStatus) => void);
    return {
      remove: () => {
        listeners = listeners.filter((other) => other !== listener);
      },
    } as ReturnType<typeof AppState.addEventListener>;
  });
  jest.useFakeTimers();
  await act(async () => {
    seeNotice();
    writeDay(EVE, withPortion(NO_MEALS, "dinner", { food: FOOD, grams: 100 }));
  });
});

afterEach(async () => {
  await act(async () => forgetNutrition());
  jest.useRealTimers();
  jest.restoreAllMocks();
  disk.files.clear();
});

/** The phone's clock goes on with the page on screen. */
function wait(minutes: number) {
  return act(async () => {
    jest.advanceTimersByTime(minutes * MINUTE);
  });
}

function goTo(next: AppStateStatus) {
  return act(async () => listeners.forEach((listener) => listener(next)));
}

/** «Add food» of `meal`, the last food again from «Recent». */
async function addRecent(meal: string) {
  await fireEvent.press(screen.getByTestId(`meal-${meal}-add`));
  await fireEvent.press(screen.getByTestId(`add-food-recent-${FOOD.key}`));
}

function day() {
  return screen.getByTestId("diary-day");
}

test("open at midnight, the diary goes on to the new day", async () => {
  jest.setSystemTime(new Date(2026, 11, 23, 23, 50));
  await render(<NutritionPage />);
  expect(screen.getByTestId("meal-dinner-kcal")).toHaveTextContent(KCAL);

  await wait(9);
  expect(screen.getByTestId("meal-dinner-kcal")).toHaveTextContent(KCAL);
  await wait(1);

  expect(day()).toHaveTextContent("Today");
  expect(screen.getByTestId("meal-dinner-kcal")).toHaveTextContent("—");
  await addRecent("breakfast");
  expect(mealsOn(NEXT).breakfast).toHaveLength(1);
  expect(mealsOn(EVE).breakfast).toHaveLength(0);
});

test("left behind overnight, it opens on the new day", async () => {
  jest.setSystemTime(new Date(2026, 11, 23, 22, 0));
  await render(<NutritionPage />);
  await goTo("background");
  jest.setSystemTime(new Date(2026, 11, 24, 7, 30));
  await goTo("active");

  expect(day()).toHaveTextContent("Today");
  await addRecent("breakfast");
  expect(mealsOn(NEXT).breakfast).toHaveLength(1);
  expect(mealsOn(EVE).breakfast).toHaveLength(0);
});

test("who was on another day stays there", async () => {
  jest.setSystemTime(new Date(2026, 11, 23, 23, 50));
  await render(<NutritionPage />);
  await fireEvent.press(screen.getByTestId("diary-previous"));
  expect(day()).toHaveTextContent("Yesterday");

  await wait(11);

  expect(day()).toHaveTextContent("Tue 22 Dec 2026");
});

test("a sheet open at midnight writes in the day it was opened on", async () => {
  jest.setSystemTime(new Date(2026, 11, 23, 23, 59));
  await render(<NutritionPage />);
  await fireEvent.press(screen.getByTestId("meal-snacks-add"));
  await wait(2);
  await fireEvent.press(screen.getByTestId(`add-food-recent-${FOOD.key}`));

  expect(mealsOn(EVE).snacks).toHaveLength(1);
  expect(mealsOn(NEXT).snacks).toHaveLength(0);
});

test("who is writing a meal at midnight goes on with it, until the page is seen anew", async () => {
  jest.setSystemTime(new Date(2026, 11, 23, 23, 58));
  await render(<NutritionPage />);
  await addRecent("snacks");
  await wait(3);
  // The day has its new name at once, and the second food goes with the first.
  expect(day()).toHaveTextContent("Yesterday");
  await addRecent("snacks");
  expect(mealsOn(EVE).snacks).toHaveLength(2);
  expect(mealsOn(NEXT).snacks).toHaveLength(0);

  await goTo("background");
  await goTo("active");

  expect(day()).toHaveTextContent("Today");
  expect(screen.getByTestId("meal-snacks-kcal")).toHaveTextContent("—");
});

test("a sheet closed with nothing written lets the page go on", async () => {
  jest.setSystemTime(new Date(2026, 11, 23, 23, 59));
  await render(<NutritionPage />);
  await fireEvent.press(screen.getByTestId("meal-snacks-add"));
  await wait(2);
  expect(day()).toHaveTextContent("Yesterday");

  await fireEvent.press(screen.getByTestId("add-food-close"));

  expect(day()).toHaveTextContent("Today");
  expect(screen.getByTestId("meal-dinner-kcal")).toHaveTextContent("—");
});

test("the week of the profile goes on to the new week on Monday", async () => {
  jest.setSystemTime(new Date(2026, 11, 27, 23, 50));
  await render(<OwnBalance />);
  expect(screen.getByTestId("balance-2026-12-27")).toBeOnTheScreen();

  await wait(11);

  expect(screen.getByTestId("balance-week")).toHaveTextContent("This week");
  expect(screen.getByTestId("balance-2026-12-28")).toBeOnTheScreen();
});

test("the week of the profile, seen again on Monday, is the new one", async () => {
  jest.setSystemTime(new Date(2026, 11, 27, 22, 0));
  const { rerender } = await render(
    <OnScreenContext.Provider value={true}>
      <OwnBalance />
    </OnScreenContext.Provider>,
  );
  await rerender(
    <OnScreenContext.Provider value={false}>
      <OwnBalance />
    </OnScreenContext.Provider>,
  );
  jest.setSystemTime(new Date(2026, 11, 28, 8, 0));
  await rerender(
    <OnScreenContext.Provider value={true}>
      <OwnBalance />
    </OnScreenContext.Provider>,
  );

  expect(screen.getByTestId("balance-week")).toHaveTextContent("This week");
  expect(screen.getByTestId("balance-2026-12-28")).toBeOnTheScreen();
});
