import { fireEvent, render, screen, within } from "@testing-library/react-native";
import type { ComponentProps } from "react";
import { StyleSheet } from "react-native";

import { NO_BODY } from "../../body/bodyProfile";
import { color, MIN_TAP_SIZE } from "../../theme/tokens";
import { type DayEnergy, dayEnergy } from "../activityEnergy";
import { NO_EDITS } from "../energyEdits";
import { DayHero, plainKcal } from "./DayHero";
import type { DayTarget } from "./dayTarget";
import { EVENING, YESTERDAY } from "./day.testing";

// The day in numbers on the new «Diary» (TASK-694, rules 2, 3 and 4).

jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

const mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));

afterEach(() => {
  mockWindow.fontScale = 1;
  mockWindow.width = 390;
});

/** A day that is over, on which the body used `kcal`; null while its
 * activities are on their way. */
function energyOf(kcal: number | null): DayEnergy {
  return dayEnergy({
    day: YESTERDAY,
    now: EVENING,
    hub: kcal === null ? "loading" : "ready",
    list: [],
    body: NO_BODY,
    edits: { ...NO_EDITS, restKcalPerDay: kcal },
  });
}

const NO_TARGET: DayTarget = { kcal: null, kind: null, byRule: "rest" };
const TARGET: DayTarget = { ...NO_TARGET, kcal: 2100 };
const MACROS = { proteinG: 45, carbsG: 120, fatG: 20, complete: true };

type Props = ComponentProps<typeof DayHero>;

async function show(fields: Partial<Props> = {}) {
  const onUsed = jest.fn();
  const onTarget = jest.fn();
  const onKind = jest.fn();
  await render(
    <DayHero
      eaten={1025}
      energy={energyOf(2400)}
      target={TARGET}
      macros={MACROS}
      onUsed={onUsed}
      onTarget={onTarget}
      onKind={onKind}
      {...fields}
    />,
  );
  return { onUsed, onTarget, onKind };
}

const hidden = { includeHiddenElements: true };

test("«1075», «−150»: a true minus, and no plus", () => {
  expect(plainKcal(1075)).toBe("1075");
  expect(plainKcal(0)).toBe("0");
  expect(plainKcal(-150)).toBe("−150");
});

test("«Left» of the target in the middle; beside it Eaten, Used and Balance", async () => {
  await show();
  expect(screen.getByLabelText("Left, 1075 kcal")).toBeOnTheScreen();
  expect(screen.getByTestId("diary-middle-number")).toHaveTextContent("1075");
  expect(screen.getByLabelText("Eaten, 1025 kcal")).toBeOnTheScreen();
  expect(screen.getByLabelText("Used (est.), 2400 kcal")).toBeOnTheScreen();
  expect(screen.getByLabelText("Balance, −1375 kcal, Deficit")).toBeOnTheScreen();
  expect(screen.getByTestId("diary-target-name")).toHaveTextContent(
    "My daily target 2100 kcal (set by you)",
  );
});

test("past the target it is a number under zero, with no word or colour for it", async () => {
  await show({ eaten: 2250 });
  expect(screen.getByLabelText("Left, −150 kcal")).toBeOnTheScreen();
  expect(
    StyleSheet.flatten(screen.getByTestId("diary-middle-number").props.style),
  ).toEqual(expect.not.objectContaining({ color: color.error }));
  const drawn = JSON.stringify(screen.toJSON());
  expect(drawn).not.toContain(color.error);
  expect(drawn).not.toContain(color.warning);
});

test("without a target the middle says «Eaten», once to a screen reader", async () => {
  await show({ target: NO_TARGET });
  expect(screen.queryByText("Left")).toBeNull();
  expect(screen.getByTestId("diary-middle-number", hidden)).toHaveTextContent("1025");
  expect(screen.getAllByLabelText("Eaten, 1025 kcal")).toHaveLength(1);
  expect(screen.queryByTestId("diary-middle")).toBeNull();
  // The line under the numbers is the way to write one.
  expect(screen.getByTestId("diary-target")).toHaveTextContent("Set my daily target");
  expect(screen.queryByTestId("diary-ring-target", hidden)).toBeNull();
});

test("the two rings, each in the colour of its dot, and the notch of the target", async () => {
  await show();
  const rings = screen.getByTestId("diary-rings");
  expect(within(rings).getByTestId("diary-ring-used", hidden)).toBeTruthy();
  expect(within(rings).getByTestId("diary-ring-eaten", hidden)).toBeTruthy();
  expect(screen.getByTestId("diary-dot-eaten", hidden)).toHaveStyle({
    backgroundColor: color.food,
  });
  expect(screen.getByTestId("diary-dot-used", hidden)).toHaveStyle({
    backgroundColor: color.energy,
  });
  // What was used is the whole turn: 2100 of 2400 is 315 degrees.
  expect(screen.getByTestId("diary-ring-target", hidden)).toHaveStyle({
    transform: [{ rotate: "315deg" }],
  });
});

test("where the target is the whole turn there is no notch", async () => {
  await show({ energy: energyOf(1800) });
  expect(screen.queryByTestId("diary-ring-target", hidden)).toBeNull();
});

test("while the activities are on their way there is no number, and no unit", async () => {
  await show({ energy: energyOf(null) });
  expect(screen.getByLabelText("Used (est.), —")).toBeOnTheScreen();
  expect(screen.getByLabelText("Balance, —")).toBeOnTheScreen();
  expect(screen.getByTestId("diary-unit-eaten")).toBeOnTheScreen();
  expect(screen.queryByTestId("diary-unit-used")).toBeNull();
  expect(screen.queryByTestId("diary-unit-balance")).toBeNull();
});

test("«Used (est.)» opens what it is made of, the target its sheet", async () => {
  const { onUsed, onTarget } = await show();
  const used = screen.getByRole("button", { name: "Used (est.), 2400 kcal" });
  expect(used).toHaveStyle({ minHeight: MIN_TAP_SIZE });
  await fireEvent.press(used);
  expect(onUsed).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId("diary-target")).toHaveStyle({ minHeight: MIN_TAP_SIZE });
  await fireEvent.press(screen.getByTestId("diary-target"));
  expect(onTarget).toHaveBeenCalledTimes(1);
  // The other two numbers open nothing.
  expect(screen.queryByRole("button", { name: /^Eaten/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /^Balance/ })).toBeNull();
});

test("protein, carbs and fat in grams, each with its share in a bar of its colour", async () => {
  await show();
  // 180, 480 and 180 kcal of 840.
  for (const [kind, name, grams, percent] of [
    ["protein", "Protein", 45, 21],
    ["carbs", "Carbs", 120, 57],
    ["fat", "Fat", 20, 21],
  ] as const) {
    expect(
      screen.getByLabelText(`${name}, ${grams} g · ${percent}% of the energy`),
    ).toBeOnTheScreen();
    const column = within(screen.getByTestId(`diary-macro-${kind}`));
    expect(column.getByText(`${grams} g`)).toBeOnTheScreen();
    expect(column.getByText(`${percent}%`)).toBeOnTheScreen();
    expect(column.getByTestId(`diary-macro-${kind}-bar`)).toHaveStyle({
      backgroundColor: color[kind],
      transform: [{ scaleX: percent / 100 }],
    });
  }
  expect(screen.queryByTestId("diary-macros-partial")).toBeNull();
});

test("foods without the three numbers are said, and so is a day that has none", async () => {
  await show({ macros: { ...MACROS, complete: false } });
  expect(screen.getByTestId("diary-macros-partial")).toHaveTextContent(
    "Counted only for the foods that have these numbers.",
  );
  await show({ macros: null });
  expect(screen.getByTestId("diary-macros-none")).toHaveTextContent(
    "No protein, carbs or fat to count for this day.",
  );
});

test("a day with nothing written has its target whole, and nothing of the three", async () => {
  await show({ eaten: null, macros: null });
  expect(screen.getByLabelText("Left, 2100 kcal")).toBeOnTheScreen();
  expect(screen.getByLabelText("Eaten, —")).toBeOnTheScreen();
  expect(screen.queryByTestId("diary-macros")).toBeNull();
});

test("with a number for each kind of day, the line says which and lets it change", async () => {
  const { onKind } = await show({
    target: { kcal: 2500, kind: "training", byRule: "training" },
  });
  expect(screen.getByTestId("diary-target-name")).toHaveTextContent(
    "Training day · 2500 kcal (set by you)",
  );
  const other = screen.getByRole("button", { name: "Mark as rest day" });
  expect(other).toHaveStyle({ minHeight: MIN_TAP_SIZE });
  await fireEvent.press(other);
  expect(onKind).toHaveBeenCalledTimes(1);
});

test("with one number for every day there is no kind to change", async () => {
  await show();
  expect(screen.queryByTestId("diary-day-kind")).toBeNull();
});

test("the rest «counted up to now» is not said on the card: its sheet does", async () => {
  await show();
  expect(
    screen.queryByText("Today the energy at rest is counted up to now."),
  ).toBeNull();
});

test("with a large text nothing stands beside another to be cut", async () => {
  mockWindow.fontScale = 2;
  await show();
  const parent = screen.getByTestId("diary-rings").parent;
  expect(StyleSheet.flatten(parent?.props.style)).toMatchObject({
    flexDirection: "column",
  });
  const macros = screen.getByTestId("diary-macro-protein").parent;
  expect(StyleSheet.flatten(macros?.props.style)).toMatchObject({
    flexDirection: "column",
  });
});

test("on a narrow phone the figures are beside the rings while their words fit", async () => {
  const way = () =>
    StyleSheet.flatten(screen.getByTestId("diary-rings").parent?.props.style)
      ?.flexDirection;
  mockWindow.width = 320;
  await show();
  expect(way()).toBe("row");
  mockWindow.fontScale = 1.2;
  await show();
  expect(way()).toBe("column");
});

test("the name of a nutrient gets smaller, it is never on two lines", async () => {
  await show();
  const name = screen.getByText("Carbs");
  expect(name).toHaveProp("numberOfLines", 1);
  expect(name).toHaveProp("adjustsFontSizeToFit", true);
  // iOS shrinks to nothing a text that has a line height.
  expect(StyleSheet.flatten(name.props.style)?.lineHeight).toBeUndefined();
});
