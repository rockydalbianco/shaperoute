import skiSeasonDays from "@shaperoute/shared-types/fixtures/ski-season-days.json";
import skiSeason from "@shaperoute/shared-types/fixtures/ski-season.json";
import type { SkiSeason as Season, SkiSeasonDay } from "@shaperoute/shared-types";
import { act, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { StyleSheet } from "react-native";

import {
  DrawingsContext,
  type DrawingsDoor,
  useDrawingsDoor,
} from "../social/drawingsDoor";
import { color } from "../theme/tokens";
import { tintOver } from "../ui/tint";
import { forgetNotes, saveNotes } from "../ski/dayNotesStore";
import { saveUnitsChoice } from "../units/units";
import { dayTitle } from "./SkiDayRow";
import { SkiSeason } from "./SkiSeason";

// The season at the top of «Days» (TASK-429 part C): asked for the season
// of today, its sums shown, nothing without a day or an answer.

const TODAY = new Date(2026, 11, 14);

function DoorWith({
  children,
  skiSeasonOf,
}: {
  children: ReactNode;
  skiSeasonOf: DrawingsDoor["skiSeasonOf"];
}) {
  const door = useDrawingsDoor();
  return (
    <DrawingsContext.Provider value={{ ...door, skiSeasonOf }}>
      {children}
    </DrawingsContext.Provider>
  );
}

async function shown(answer: Season | null, days: SkiSeasonDay[] = []) {
  const skiSeasonOf = jest.fn(async () => answer);
  await render(
    <DoorWith skiSeasonOf={skiSeasonOf}>
      <SkiSeason today={TODAY} days={days} />
    </DoorWith>,
  );
  await act(async () => {});
  return skiSeasonOf;
}

beforeEach(() => saveUnitsChoice("km"));

test("asks for the season of today and shows its sums", async () => {
  const asked = await shown(skiSeason);
  expect(asked).toHaveBeenCalledWith("2026-07-01", "2027-06-30");
  expect(screen.getByRole("header", { name: "Season 2026/27" })).toBeOnTheScreen();
  expect(
    screen.getByLabelText(
      `${Math.round(skiSeason.vertical_m).toLocaleString()} m · Vertical this season`,
    ),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText("Days: 6")).toBeOnTheScreen();
  expect(screen.getByLabelText("Distance: 142 km")).toBeOnTheScreen();
  expect(screen.getByLabelText("Descents: 64")).toBeOnTheScreen();
  expect(screen.getByLabelText("Lifts: 96")).toBeOnTheScreen();
  expect(screen.getByLabelText("Top speed: 81.0 km/h")).toBeOnTheScreen();
  expect(screen.getByLabelText("On snow: 31 h 00 min")).toBeOnTheScreen();
});

test("nothing in a season without a day, or without an answer", async () => {
  await shown({ ...skiSeason, days: 0 });
  expect(screen.queryByTestId("ski-season")).toBeNull();
  await shown(null);
  expect(screen.queryByTestId("ski-season")).toBeNull();
});

// TASK-523 part G5 (ADR-0417): the metres in the snow's ice-blue hero, the
// other numbers under a veil of it.

test("the metres in the ice-blue hero, the numbers under its veil", async () => {
  await shown(skiSeason);
  const backgroundOf = (testID: string) =>
    StyleSheet.flatten(
      screen.getByTestId(testID, { includeHiddenElements: true }).props.style,
    ).backgroundColor;
  expect(backgroundOf("ski-season-hero")).toBe(
    tintOver(color.sport.snow, color.surface),
  );
  expect(backgroundOf("ski-season-square")).toBe(color.sport.snow);
  expect(screen.getByTestId("ski-season-hero")).toContainElement(
    screen.getByRole("header", { name: "Season 2026/27" }),
  );
  const veil = tintOver(color.sport.snow, color.background);
  for (const label of ["Days: 6", "Lifts: 96", "On snow: 31 h 00 min"]) {
    expect(StyleSheet.flatten(screen.getByLabelText(label).props.style)).toMatchObject({
      backgroundColor: veil,
    });
  }
});

// TASK-549 part E: the ratings and the après-ski kept on this phone,
// counted on the season's days only.

const DAYS = skiSeasonDays.days as SkiSeasonDay[];

test("the season's rating and après-ski, from the phone's notes", async () => {
  forgetNotes();
  saveNotes(DAYS[0]!.key, { rating: 3, apres: true, drinks: { beer: 2 } });
  saveNotes(DAYS[1]!.key, { rating: 5, apres: true, drinks: { hot_chocolate: 1 } });
  // A day the season does not have (not saved) does not count.
  saveNotes("not-saved", { rating: 1, apres: true, drinks: { shot: 5 } });
  await shown(skiSeason, DAYS);
  expect(screen.getByLabelText("Average rating: 4.0 ★")).toBeOnTheScreen();
  expect(screen.getByLabelText("Après-ski: 2")).toBeOnTheScreen();
  expect(screen.getByTestId("ski-season-best")).toHaveTextContent(
    `Best day: ${dayTitle(DAYS[1]!)} ★★★★★`,
  );
  expect(screen.getByTestId("ski-season-apres")).toHaveTextContent(
    "2 après-ski evenings · 3 drinks",
  );
});

test("no notes: nothing more than before", async () => {
  forgetNotes();
  await shown(skiSeason, DAYS);
  expect(screen.queryByTestId("ski-season-notes")).toBeNull();
  expect(screen.queryByTestId("ski-season-best")).toBeNull();
});
