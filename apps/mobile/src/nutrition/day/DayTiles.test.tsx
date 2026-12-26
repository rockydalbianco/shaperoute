import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { useState } from "react";
import { StyleSheet } from "react-native";

import {
  appWeighIns,
  forgetWeighIns,
  NO_WEIGH_INS,
  saveWeighIns,
} from "../../body/weighIns";
import { saveLanguageChoice } from "../../i18n/language";
import { color, MIN_TAP_SIZE } from "../../theme/tokens";
import { saveUnitsChoice } from "../../units/units";
import type { LocalDay } from "../localDay";
import type { MemoryDisk } from "../photo/memoryDisk";
import { addGlass, forgetWater } from "../waterStore";
import { TODAY, YESTERDAY } from "./day.testing";
import { DayTiles } from "./DayTiles";
import { WaterDaySheet } from "./WaterDaySheet";
import { WeighInSheet } from "./WeighInSheet";

// Water and weight on the new «Diary» (TASK-694, rule 5), with the sheets
// their numbers and their «+» open.

const mockWaterOn = { on: true };
jest.mock("../waterOn", () => ({
  get WATER_ON() {
    return mockWaterOn.on;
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

const mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

beforeEach(() => {
  mockWaterOn.on = true;
  mockWindow.fontScale = 1;
  mockWindow.width = 390;
});

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
    saveUnitsChoice("phone");
    forgetWater();
    forgetWeighIns();
  });
  disk.files.clear();
});

const WEIGHTS = {
  ...NO_WEIGH_INS,
  entries: [
    { day: "2026-12-04", kg: 72.4 },
    { day: "2026-12-11", kg: 72 },
    { day: "2026-12-17", kg: 71.8 },
  ],
};

/** The tiles with the sheets the page opens for them. */
function Tiles({ day = TODAY }: { day?: LocalDay }) {
  const [sheet, setSheet] = useState<string | null>(null);
  const close = () => setSheet(null);
  return (
    <>
      <DayTiles
        day={day}
        today={TODAY}
        onWeight={() => setSheet("weight")}
        onWeighIn={() => setSheet("weigh-in")}
        onWater={() => setSheet("water")}
      />
      <WeighInSheet visible={sheet === "weigh-in"} today={TODAY} onClose={close} />
      <WaterDaySheet visible={sheet === "water"} day={day} onClose={close} />
    </>
  );
}

test("«+» on the water is one more glass, of the size it says", async () => {
  await render(<Tiles />);
  // An empty day is not a day of no water.
  expect(screen.getByLabelText("Water, —")).toBeOnTheScreen();
  const more = screen.getByRole("button", { name: "Add a glass of 250 ml" });
  expect(more).toHaveStyle({ width: MIN_TAP_SIZE, height: MIN_TAP_SIZE });
  await fireEvent.press(more);
  await fireEvent.press(more);
  expect(screen.getByLabelText("Water, 500 ml")).toBeOnTheScreen();
});

test("the water touched opens its glasses: one less, and the size of a glass", async () => {
  await act(async () => {
    addGlass(TODAY, "km");
    addGlass(TODAY, "km");
  });
  await render(<Tiles />);
  await fireEvent.press(screen.getByTestId("water-tile"));
  const sheet = within(screen.getByTestId("water-day-sheet"));
  await fireEvent.press(sheet.getByTestId("water-less"));
  expect(sheet.getByTestId("water-total")).toHaveTextContent("250 ml ›");
  await fireEvent.press(sheet.getByTestId("water-open"));
  expect(screen.getByTestId("water-glass-4")).toBeOnTheScreen();
});

test("the last weigh-in, and «+» writes the one of today", async () => {
  await act(async () => {
    saveWeighIns(WEIGHTS);
  });
  await render(<Tiles />);
  expect(screen.getByLabelText("Weight, 71.8 kg")).toBeOnTheScreen();
  const add = screen.getByRole("button", { name: "Add a weigh-in" });
  expect(add).toHaveStyle({ width: MIN_TAP_SIZE, height: MIN_TAP_SIZE });
  await fireEvent.press(add);

  const save = screen.getByTestId("weigh-in-sheet-save");
  expect(save).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId("weigh-in-sheet-input"), "5");
  expect(screen.getByTestId("weigh-in-sheet-wrong")).toHaveTextContent(
    /^Write a weight between /,
  );
  expect(save).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId("weigh-in-sheet-input"), "71,5");
  expect(screen.queryByTestId("weigh-in-sheet-wrong")).toBeNull();
  await fireEvent.press(save);
  expect(appWeighIns().entries.at(-1)).toEqual({ day: TODAY, kg: 71.5 });
  expect(screen.getByLabelText("Weight, 71.5 kg")).toBeOnTheScreen();
});

test("a weigh-in is of today: a day before has no «+», its water has", async () => {
  await act(async () => {
    saveWeighIns(WEIGHTS);
  });
  await render(<Tiles day={YESTERDAY} />);
  expect(screen.getByLabelText("Weight, 71.8 kg")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Add a weigh-in" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Add a glass of 250 ml" }));
  expect(screen.getByLabelText("Water, 250 ml")).toBeOnTheScreen();
});

test("with no weigh-in yet it says so, in words", async () => {
  await render(<Tiles />);
  expect(screen.getByLabelText("Weight, No weigh-ins yet")).toBeOnTheScreen();
});

test("in pounds and in fluid ounces, as the app's units", async () => {
  await act(async () => {
    saveUnitsChoice("mi");
    saveWeighIns(WEIGHTS);
  });
  await render(<Tiles />);
  expect(screen.getByLabelText("Weight, 158.3 lb")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Add a glass of 8 fl oz" }));
  expect(screen.getByLabelText("Water, 8 fl oz")).toBeOnTheScreen();
});

test("with the water off the weight is alone, with its little line", async () => {
  await act(async () => {
    saveWeighIns(WEIGHTS);
  });
  await render(<Tiles />);
  // Beside the water there is no room for it.
  expect(screen.queryByTestId("weight-tile-line")).toBeNull();
  mockWaterOn.on = false;
  await render(<Tiles />);
  expect(screen.queryByText("Water")).toBeNull();
  expect(screen.getByTestId("weight-tile-line")).toBeOnTheScreen();
});

test("one weigh-in alone makes no line", async () => {
  mockWaterOn.on = false;
  await act(async () => {
    saveWeighIns({ ...NO_WEIGH_INS, entries: WEIGHTS.entries.slice(-1) });
  });
  await render(<Tiles />);
  expect(screen.queryByTestId("weight-tile-line")).toBeNull();
});

test.each([
  { width: 390, fontScale: 1, way: "row" },
  { width: 360, fontScale: 1, way: "row" },
  { width: 320, fontScale: 1, way: "column" },
  { width: 390, fontScale: 2, way: "column" },
])(
  "on $width points with a text of $fontScale the tiles are in a $way",
  async ({ width, fontScale, way }) => {
    await act(async () => {
      saveWeighIns(WEIGHTS);
    });
    mockWindow.width = width;
    mockWindow.fontScale = fontScale;
    await render(<Tiles />);
    const tiles = screen.getByTestId("water-tile").parent?.parent;
    expect(StyleSheet.flatten(tiles?.props.style)?.flexDirection).toBe(way);
    // One under the other, the weight has room for its little line.
    expect(screen.queryAllByTestId("weight-tile-line")).toHaveLength(
      way === "row" ? 0 : 1,
    );
  },
);

test("the drop is blue and the scale yellow: never the red of an error", async () => {
  await render(<Tiles />);
  const drawn = JSON.stringify(screen.toJSON());
  expect(drawn).toContain(color.liveMap.water);
  expect(drawn).not.toContain(color.error);
});
