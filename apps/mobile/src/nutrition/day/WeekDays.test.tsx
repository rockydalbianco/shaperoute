import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { ActivitiesContext } from "../../activities/activitiesDoor";
import { saveLanguageChoice } from "../../i18n/language";
import { color, MIN_TAP_SIZE } from "../../theme/tokens";
import type { MemoryDisk } from "../photo/memoryDisk";
import { NO_MEALS } from "../plan";
import { forgetNutrition, writeDay, writeTarget } from "../useNutrition";
import { door, EVENING, plate, REST, TODAY, YESTERDAY } from "./day.testing";
import { dayRing, dayShare, WeekDays } from "./WeekDays";

// The week over the new «Diary» (TASK-694, rule 1): a green ring to a day,
// eaten of one's own target, or of what the body used with none.

jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
    forgetNutrition();
  });
  disk.files.clear();
});

async function showWeek(day = TODAY, onDay = jest.fn()) {
  await render(
    <ActivitiesContext.Provider value={door()}>
      <WeekDays day={day} today={TODAY} now={EVENING} onDay={onDay} />
    </ActivitiesContext.Provider>,
  );
  return onDay;
}

test("a ring is eaten of the target, else of what was used, and never past whole", () => {
  expect(dayShare(1050, 2100, 5000)).toBe(0.5);
  expect(dayShare(1050, null, 2100)).toBe(0.5);
  expect(dayShare(3000, 2100, null)).toBe(1);
  // Nothing written, or nothing to count on: an empty ring.
  expect(dayShare(null, 2100, 2000)).toBe(0);
  expect(dayShare(1050, null, null)).toBe(0);
  expect(dayShare(1050, null, 0)).toBe(0);
});

test("on a narrow phone the rings are smaller, and never touch", () => {
  expect(dayRing(430)).toBe(40);
  expect(dayRing(360)).toBe(40);
  // A seventh of the page is 41 points there.
  expect(dayRing(320)).toBe(35);
});

test("Monday to Sunday, today called «Today», the days after it closed", async () => {
  const onDay = await showWeek();
  expect(screen.getByText("Mon")).toBeOnTheScreen();
  expect(screen.getByText("Today")).toBeOnTheScreen();
  expect(screen.queryByText("Fri")).toBeNull();
  for (const [day, number] of [
    ["2026-12-14", "14"],
    [TODAY, "18"],
    ["2026-12-20", "20"],
  ]) {
    expect(screen.getByTestId(`diary-days-${day}`)).toHaveTextContent(
      new RegExp(`${number}$`),
    );
  }

  await fireEvent.press(screen.getByTestId("diary-days-2026-12-19"));
  expect(onDay).not.toHaveBeenCalled();
  expect(screen.getByTestId("diary-days-2026-12-19")).toBeDisabled();
  await fireEvent.press(screen.getByTestId("diary-days-2026-12-15"));
  expect(onDay).toHaveBeenCalledWith("2026-12-15");
});

test("each day says its numbers to a screen reader, and which one is open", async () => {
  await act(async () => {
    writeDay(YESTERDAY, { ...NO_MEALS, lunch: [plate("Pasta", 900)] });
  });
  await showWeek(YESTERDAY);
  // With no target, of what the body used that day.
  expect(
    screen.getByRole("button", {
      name: `Thursday, December 17, Eaten 900 kcal, Used (est.) ${REST} kcal`,
      selected: true,
    }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole("button", {
      name: /^Today, Friday, December 18, Eaten —/,
      selected: false,
    }),
  ).toBeOnTheScreen();

  await act(async () => {
    writeTarget(2100, false, null);
  });
  expect(
    screen.getByLabelText(
      "Thursday, December 17, Eaten 900 kcal, My daily target 2100 kcal",
    ),
  ).toBeOnTheScreen();
  // A day still to come says its name alone.
  expect(screen.getByLabelText("Saturday, December 19")).toBeOnTheScreen();
});

test("a day over the target stays green: no red, no warning", async () => {
  await act(async () => {
    writeTarget(1000, false, null);
    writeDay(TODAY, { ...NO_MEALS, dinner: [plate("Feast", 4000)] });
  });
  await showWeek();
  const drawn = JSON.stringify(screen.toJSON());
  expect(drawn).toContain(color.food);
  for (const judging of [color.energy, color.error, color.warning]) {
    expect(drawn).not.toContain(judging);
  }
});

test("the day open is marked by its weight too, not by the colour alone", async () => {
  await showWeek(YESTERDAY);
  expect(screen.getByText("Thu")).toHaveStyle({ fontWeight: "700" });
  expect(screen.getByText("Mon")).not.toHaveStyle({ fontWeight: "700" });
  for (const day of ["2026-12-14", YESTERDAY, TODAY]) {
    expect(screen.getByTestId(`diary-days-${day}`)).toHaveStyle({
      minHeight: MIN_TAP_SIZE,
    });
  }
});

test("where «Today» is a long word, the day keeps its own name", async () => {
  await act(async () => saveLanguageChoice("it"));
  await showWeek();
  expect(screen.getByText("Oggi")).toBeOnTheScreen();
  await act(async () => saveLanguageChoice("fr"));
  await showWeek();
  expect(screen.queryByText("Aujourd’hui")).toBeNull();
  // A screen reader still hears that it is today.
  expect(screen.getByLabelText(/^Aujourd’hui, vendredi 18 décembre/)).toBeOnTheScreen();
});
