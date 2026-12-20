import mine from "@shaperoute/shared-types/fixtures/ski-resort-mine.json";
import type { SkiResortMine } from "@shaperoute/shared-types";
import { act, render, screen } from "@testing-library/react-native";

import { DrawingsContext, type DrawingsDoor } from "../social/drawingsDoor";
import { saveUnitsChoice } from "../units/units";
import { doneOfTotal, ResortMine, shownNames } from "./ResortMine";

// One's own days at a resort, on its page (TASK-549 part F2): the days
// there, then the pistes and lifts used where the resort's map is known.

const MINE = mine as SkiResortMine;

async function shown(answer: SkiResortMine | null, resortId = "6a0f3b1c") {
  const skiResortMineOf = jest.fn(async () => answer);
  await render(
    <DrawingsContext.Provider value={{ skiResortMineOf } as unknown as DrawingsDoor}>
      <ResortMine resortId={resortId} />
    </DrawingsContext.Provider>,
  );
  await act(async () => {});
  return skiResortMineOf;
}

beforeEach(() => saveUnitsChoice("km"));

test("«18 of 31»; the names shown only where the map is known", () => {
  expect(doneOfTotal(MINE.pistes)).toBe("18 of 31");
  expect(shownNames(MINE, MINE.pistes)).toBe(true);
  expect(shownNames({ ...MINE, covered: false }, MINE.pistes)).toBe(false);
  expect(shownNames(MINE, { done: 0, total: 0, missing: [] })).toBe(false);
});

test("asks for the resort's days and shows them", async () => {
  const asked = await shown(MINE);
  expect(asked).toHaveBeenCalledWith("6a0f3b1c");
  expect(screen.getByRole("header", { name: "Your days here" })).toBeOnTheScreen();
  expect(screen.getByLabelText("Days: 5")).toBeOnTheScreen();
  expect(screen.getByLabelText("Vertical: 13,900 m")).toBeOnTheScreen();
  expect(screen.getByLabelText("Descents: 62")).toBeOnTheScreen();
  expect(screen.getByLabelText("Lifts: 66")).toBeOnTheScreen();
});

test("the pistes and lifts used, with the pistes still to ski", async () => {
  await shown(MINE);
  expect(screen.getByLabelText("Pistes skied: 18 of 31")).toBeOnTheScreen();
  expect(screen.getByLabelText("Lifts taken: 9 of 14")).toBeOnTheScreen();
  expect(screen.getByTestId("resort-mine-pistes-missing")).toHaveTextContent(
    "Still to ski: Dosso Larici, Lupo Bianco, Olimpionica 3, Selletta, Vagliana",
  );
  expect(screen.queryByTestId("resort-mine-lifts-missing")).toBeNull();
});

test("a resort whose map MuW does not know: the days only", async () => {
  await shown({ ...MINE, covered: false });
  expect(screen.getByLabelText("Days: 5")).toBeOnTheScreen();
  expect(screen.queryByTestId("resort-mine-pistes")).toBeNull();
  expect(screen.queryByTestId("resort-mine-lifts")).toBeNull();
});

test("the metres down in feet with miles", async () => {
  saveUnitsChoice("mi");
  await shown(MINE);
  expect(screen.getByLabelText("Vertical: 45,604 ft")).toBeOnTheScreen();
});

test("no day there yet: the invitation, without numbers", async () => {
  await shown({ ...MINE, days: 0, days_with_parts: 0, vertical_m: 0 });
  expect(screen.getByTestId("resort-mine-none")).toHaveTextContent(
    "No days here yet: choose this resort at the end of a day.",
  );
  expect(screen.queryByLabelText("Days: 0")).toBeNull();
});

test("nobody signed in, or no answer: nothing", async () => {
  await shown(null);
  expect(screen.queryByTestId("resort-mine")).toBeNull();
});
