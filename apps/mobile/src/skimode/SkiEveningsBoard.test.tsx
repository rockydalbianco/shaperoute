import board from "@shaperoute/shared-types/fixtures/ski-evenings-board.json";
import type {
  SkiEveningsBoard as Board,
  SkiEveningsRow,
} from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { StyleSheet } from "react-native";

import { DrawingsContext, useDrawingsDoor } from "../social/drawingsDoor";
import { eveningsLine, SkiEveningsBoard } from "./SkiEveningsBoard";

// «Evenings leaderboard» at the end of «Days» (TASK-549 part G, ADR-0433):
// oneself and whom one follows, by the evenings of après-ski and the
// average rating of the days shared.

const BOARD = board as Board;
const [first, mine, none] = BOARD.rows as [
  SkiEveningsRow,
  SkiEveningsRow,
  SkiEveningsRow,
];

function DoorWith({
  children,
  skiEveningsBoardOf,
}: {
  children: ReactNode;
  skiEveningsBoardOf: jest.Mock;
}) {
  const nothing = useDrawingsDoor();
  return (
    <DrawingsContext.Provider value={{ ...nothing, skiEveningsBoardOf }}>
      {children}
    </DrawingsContext.Provider>
  );
}

const shown = (answer: Board | null) => {
  const skiEveningsBoardOf = jest.fn(async (_from: string, _to: string) => answer);
  return {
    skiEveningsBoardOf,
    ui: (
      <DoorWith skiEveningsBoardOf={skiEveningsBoardOf}>
        <SkiEveningsBoard from="2026-11-01" to="2027-04-30" />
      </DoorWith>
    ),
  };
};

test("a row: the evenings, and the average when there is one", () => {
  expect(eveningsLine(first)).toBe("4 evenings · ★ 4.5");
  expect(eveningsLine({ ...first, evenings: 1 })).toBe("1 evening · ★ 4.5");
  expect(eveningsLine(none)).toBe("0 evenings");
});

test("one row a person, the first first, one's own marked", async () => {
  const { skiEveningsBoardOf, ui } = shown(BOARD);
  await render(ui);
  expect(skiEveningsBoardOf).toHaveBeenCalledWith("2026-11-01", "2027-04-30");
  expect(
    screen.getByRole("header", { name: "Evenings leaderboard" }),
  ).toBeOnTheScreen();
  expect(screen.getByText(first.user.username)).toBeOnTheScreen();
  const own = screen.getByTestId(`evenings-board-${mine.rank}-${mine.user.public_id}`);
  expect(StyleSheet.flatten(own.props.style).backgroundColor).toBeDefined();
  const other = screen.getByTestId(
    `evenings-board-${first.rank}-${first.user.public_id}`,
  );
  expect(StyleSheet.flatten(other.props.style).backgroundColor).toBeUndefined();
  expect(
    screen.getByLabelText(`1. ${first.user.username}, 4 evenings, Average rating 4.5`),
  ).toBeOnTheScreen();
  expect(
    screen.getByText("You and whom you follow, on published days."),
  ).toBeOnTheScreen();
});

test("nobody shared yet: it says so", async () => {
  await render(shown({ ...BOARD, rows: [] }).ui);
  expect(screen.getByText("No shared evenings yet.")).toBeOnTheScreen();
});

test("not loaded: it says so, and asks again", async () => {
  const { skiEveningsBoardOf, ui } = shown(null);
  await render(ui);
  expect(screen.getByText("The leaderboard could not load.")).toBeOnTheScreen();
  skiEveningsBoardOf.mockResolvedValue(BOARD);
  await act(async () => fireEvent.press(screen.getByTestId("evenings-board-again")));
  expect(skiEveningsBoardOf).toHaveBeenCalledTimes(2);
  expect(screen.getByText(first.user.username)).toBeOnTheScreen();
});
