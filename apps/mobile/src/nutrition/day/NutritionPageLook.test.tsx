import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState, type AppStateStatus, StyleSheet } from "react-native";

import { TabBarRoomContext } from "../../tabs/tabBarRoom";
import { space } from "../../theme/tokens";
import { NutritionPage } from "../NutritionPage";
import type { MemoryDisk } from "../photo/memoryDisk";
import { NO_MEALS } from "../plan";
import { forgetNutrition, mealsOn, seeNotice, writeDay } from "../useNutrition";
import { food, PASTA } from "./day.testing";

// «Nutrition» with the new look on (TASK-694 part A1): the new «Diary» in the
// page of before, and its yellow «Add food» docked at the foot.

jest.mock("../nutritionLookOn", () => ({ NUTRITION_LOOK_ON: true }));
jest.mock("../diaryCsvOn", () => ({ DIARY_CSV_ON: true }));
jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

const EVE = "2026-12-23";
const NEXT = "2026-12-24";
const DINNER = { ...NO_MEALS, dinner: [food(PASTA, 180)] };

let listeners: ((next: AppStateStatus) => void)[] = [];

beforeEach(() => {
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
  jest.setSystemTime(new Date(2026, 11, 23, 23, 50));
});

afterEach(async () => {
  await act(async () => forgetNutrition());
  jest.useRealTimers();
  jest.restoreAllMocks();
  disk.files.clear();
});

/** The door of the first time is behind: the user has read the rules. */
async function pastTheDoor() {
  await act(async () => {
    seeNotice();
  });
}

function wait(minutes: number) {
  return act(async () => {
    jest.advanceTimersByTime(minutes * 60_000);
  });
}

function goTo(next: AppStateStatus) {
  return act(async () => listeners.forEach((listener) => listener(next)));
}

/** The room the page keeps under its last line. */
function foot(): number {
  const { contentContainerStyle } = screen.getByTestId("nutrition-page").props;
  return StyleSheet.flatten(contentContainerStyle).paddingBottom;
}

test("at the door of the first time there is no «Add food»", async () => {
  await render(<NutritionPage today={EVE} />);
  expect(screen.getByTestId("welcome-next")).toBeOnTheScreen();
  expect(screen.queryByTestId("nutrition-dock")).toBeNull();
});

test("the yellow button is on «Diary» alone, and the page keeps its room", async () => {
  await pastTheDoor();
  await render(
    <TabBarRoomContext.Provider value={60}>
      <NutritionPage today={EVE} />
    </TabBarRoomContext.Provider>,
  );
  expect(screen.getByTestId("nutrition-day")).toBeOnTheScreen();
  // Before it is measured, the bar's room at least.
  expect(foot()).toBe(space.xxl + 60);
  await fireEvent(screen.getByTestId("nutrition-dock"), "layout", {
    nativeEvent: { layout: { height: 150 } },
  });
  expect(foot()).toBe(space.xxl + 150);

  await fireEvent.press(screen.getByText("My plan"));
  expect(screen.getByTestId("nutrition-plan")).toBeOnTheScreen();
  expect(screen.queryByTestId("nutrition-dock")).toBeNull();
  expect(foot()).toBe(space.xxl + 60);
  await fireEvent.press(screen.getByText("Recipes"));
  expect(screen.queryByTestId("nutrition-dock")).toBeNull();
  await fireEvent.press(screen.getByText("Diary"));
  expect(screen.getByTestId("nutrition-dock")).toBeOnTheScreen();
});

test("touched, it opens «Add food» on the meal of the hour", async () => {
  await pastTheDoor();
  await act(async () => {
    writeDay("2026-12-22", DINNER);
  });
  await render(<NutritionPage today={EVE} />);
  await fireEvent.press(screen.getByTestId("nutrition-add-food"));
  await fireEvent.press(screen.getByTestId(`add-food-row-${PASTA}-sign`));
  // Ten to midnight: dinner.
  expect(mealsOn(EVE).dinner).toHaveLength(1);
});

test("what was under the diary is under it still", async () => {
  await pastTheDoor();
  await render(<NutritionPage today={EVE} />);
  for (const words of ["Send to my dietitian", "How we calculate", "How it works"]) {
    expect(screen.getByText(new RegExp(`^${words}`))).toBeOnTheScreen();
  }
});

test("open at midnight, it goes on to the new day", async () => {
  await pastTheDoor();
  await act(async () => {
    writeDay(EVE, DINNER);
  });
  await render(<NutritionPage />);
  await wait(11);
  expect(screen.getByTestId("diary-day")).toHaveTextContent(/^Today, .*December 24$/);
  expect(screen.getByTestId("meal-dinner-kcal")).toHaveTextContent("—");
});

test("left behind overnight, it opens on the new day, and what is added goes there", async () => {
  await pastTheDoor();
  await act(async () => {
    writeDay(EVE, DINNER);
  });
  await render(<NutritionPage />);
  await goTo("background");
  jest.setSystemTime(new Date(2026, 11, 24, 7, 30));
  await goTo("active");
  expect(screen.getByTestId("diary-day")).toHaveTextContent(/^Today, .*December 24$/);
  await fireEvent.press(screen.getByTestId("meal-breakfast-add"));
  await fireEvent.press(screen.getByTestId(`add-food-row-${PASTA}-sign`));
  expect(mealsOn(NEXT).breakfast).toHaveLength(1);
  expect(mealsOn(EVE).breakfast).toHaveLength(0);
});

test("who was looking at another day stays there at midnight", async () => {
  await pastTheDoor();
  await render(<NutritionPage />);
  await fireEvent.press(screen.getByTestId("diary-previous"));
  expect(screen.getByTestId("diary-day")).toHaveTextContent(
    /^Yesterday, .*December 22$/,
  );
  await wait(11);
  expect(screen.getByTestId("diary-day")).toHaveTextContent(/December 22$/);
});

test("not under who is writing: the food goes in the day it was opened on", async () => {
  await pastTheDoor();
  await act(async () => {
    writeDay(EVE, DINNER);
  });
  await render(<NutritionPage />);
  await fireEvent.press(screen.getByTestId("meal-snacks-add"));
  await wait(11);
  // «Add food» says at once that the day it writes on is not today any more.
  expect(screen.getByTestId("add-food-day")).toHaveTextContent(/^Yesterday, /);
  await fireEvent.press(screen.getByTestId(`add-food-row-${PASTA}-sign`));
  await fireEvent.press(screen.getByTestId("add-food-done"));
  expect(mealsOn(EVE).snacks).toHaveLength(1);
  expect(mealsOn(NEXT).snacks).toHaveLength(0);
  // Its name is the right one at once, though the page stays on it.
  expect(screen.getByTestId("diary-day")).toHaveTextContent(/^Yesterday, /);
});

test("«Add food» closed with nothing written lets the page go on", async () => {
  await pastTheDoor();
  await act(async () => {
    writeDay(EVE, DINNER);
  });
  await render(<NutritionPage />);
  await fireEvent.press(screen.getByTestId("meal-snacks-add"));
  await wait(11);
  await fireEvent.press(screen.getByTestId("add-food-close"));
  expect(screen.getByTestId("diary-day")).toHaveTextContent(/^Today, /);
});

test("a weigh-in being written keeps the day too", async () => {
  await pastTheDoor();
  await render(<NutritionPage />);
  await fireEvent.press(screen.getByTestId("weight-tile-add"));
  await wait(11);
  expect(screen.getByTestId("diary-day")).toHaveTextContent(/^Yesterday, /);
  await fireEvent.changeText(screen.getByTestId("weigh-in-sheet-input"), "71.5");
  await fireEvent.press(screen.getByTestId("weigh-in-sheet-save"));
  // Closed, the page goes on to the new day.
  expect(screen.getByTestId("diary-day")).toHaveTextContent(/^Today, /);
});
