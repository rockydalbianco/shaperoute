import board from "@shaperoute/shared-types/fixtures/ski-resort-board.json";
import type { SkiResortBoard } from "@shaperoute/shared-types";
import { act, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { DrawingsContext, type DrawingsDoor } from "../social/drawingsDoor";
import { saveUnitsChoice } from "../units/units";
import { ResortBoard, rowLine, verticalLabel } from "./ResortBoard";

// «Season leaderboard» on a resort's page (TASK-549 part F3): oneself and
// whom one follows, by the metres skied down there this season.

const BOARD = board as SkiResortBoard;
const TODAY = new Date(2026, 11, 14);
const [MARTA, ME] = BOARD.rows;

async function shown(answer: SkiResortBoard | null) {
  const skiResortBoardOf = jest.fn(async () => answer);
  await render(
    <DrawingsContext.Provider value={{ skiResortBoardOf } as unknown as DrawingsDoor}>
      <ResortBoard resortId="6a0f3b1c" today={TODAY} />
    </DrawingsContext.Provider>,
  );
  await act(async () => {});
  return skiResortBoardOf;
}

beforeEach(() => saveUnitsChoice("km"));

test("the days and the metres down, in feet with miles", () => {
  expect(rowLine(MARTA!, "km")).toBe("7 days · 18,200 m");
  expect(verticalLabel(13900, "mi")).toBe("45,604 ft");
});

test("asks for the season of today and shows a row each, in order", async () => {
  const asked = await shown(BOARD);
  expect(asked).toHaveBeenCalledWith("6a0f3b1c", "2026-07-01", "2027-06-30");
  expect(screen.getByRole("header", { name: "Season leaderboard" })).toBeOnTheScreen();
  expect(screen.getByLabelText("1. marta.ski, 7 days · 18,200 m")).toBeOnTheScreen();
  expect(screen.getByLabelText("3. gio_on_snow, 4 days · 9,400 m")).toBeOnTheScreen();
  expect(
    screen.getByText("You and whom you follow, on published days."),
  ).toBeOnTheScreen();
});

test("one's own row is marked", async () => {
  await shown(BOARD);
  const mine = screen.getByTestId(`resort-board-2-${ME!.user.public_id}`);
  const theirs = screen.getByTestId(`resort-board-1-${MARTA!.user.public_id}`);
  expect(StyleSheet.flatten(mine.props.style).backgroundColor).toBeDefined();
  expect(StyleSheet.flatten(theirs.props.style).backgroundColor).toBeUndefined();
});

test("no row, or no answer: nothing", async () => {
  await shown({ ...BOARD, rows: [] });
  expect(screen.queryByTestId("resort-board")).toBeNull();
  await shown(null);
  expect(screen.queryByTestId("resort-board")).toBeNull();
});
