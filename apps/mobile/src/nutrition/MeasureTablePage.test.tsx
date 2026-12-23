/**
 * «Monthly table» on the weight page (TASK-674 part C): the link only when
 * on; a row a month, the latest first, the month's column standing while
 * the others slide; under each value its change, small and grey whether up
 * or down; the summary of 3, 6, 12 months or all, with no step a month for
 * two values less than a month apart; nothing to judge. Off, the weight
 * page is as before. Paused, no summary and no changes.
 */
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import {
  forgetMeasurements,
  NO_MEASUREMENTS,
  saveMeasurements,
  withMeasures,
} from "../body/measurements";
import {
  forgetWeighIns,
  NO_WEIGH_INS,
  saveWeighIns,
  withWeighIn,
} from "../body/weighIns";
import { saveLanguageChoice } from "../i18n/language";
import { color } from "../theme/tokens";
import { saveUnitsChoice } from "../units/units";
import { MeasurementsSection } from "./MeasurementsSection";
import { WeightPage } from "./WeightPage";

const mockSwitch = { on: true, paused: false };

jest.mock("../body/measureMonthOn", () => ({
  get MEASURE_MONTH_ON() {
    return mockSwitch.on;
  },
  measuresPaused: () => mockSwitch.paused,
}));

jest.mock("../body/measurementsOn", () => ({ MEASUREMENTS_ON: true }));

jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

jest.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { MONTHLY: "monthly" },
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  scheduleNotificationAsync: jest.fn(async () => "id"),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  getPermissionsAsync: jest.fn(async () => ({ status: "granted", granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ status: "granted", granted: true })),
}));

// The phone's window, with the size of its text a test sets.
const mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));

// The phone's documents folder, in memory, as in WeighInCard.test.tsx.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get name(): string {
      return this.uri.slice(this.uri.lastIndexOf("/") + 1);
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
  class Directory {
    uri: string;
    constructor(directory: { uri: string }) {
      this.uri = directory.uri;
    }
    list(): File[] {
      return [...files.keys()]
        .filter((uri) => uri.startsWith(this.uri))
        .map((uri) => new File({ uri: this.uri }, uri.slice(this.uri.length)));
    }
  }
  return { File, Directory, Paths: { document: { uri: "file:///documents/" } }, files };
});

const disk = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const TODAY = "2026-12-30";
const NOW = new Date(2026, 11, 30, 12);

function written() {
  let weighIns = withWeighIn(NO_WEIGH_INS, "2026-09-10", 84);
  weighIns = withWeighIn(weighIns, "2026-10-28", 82.4);
  weighIns = withWeighIn(weighIns, TODAY, 81);
  saveWeighIns(weighIns);
  let m = withMeasures(NO_MEASUREMENTS, "2026-09-12", { waist: 92 });
  m = withMeasures(m, "2026-11-30", { waist: 90 });
  m = withMeasures(m, "2026-12-01", { waist: 89.5 });
  saveMeasurements(m);
}

async function table() {
  await render(<WeightPage visible today={TODAY} now={NOW} onClose={() => {}} />);
  await fireEvent.press(screen.getByTestId("measurements-table"));
}

beforeEach(() => {
  mockSwitch.on = true;
  mockSwitch.paused = false;
  mockWindow.fontScale = 1;
});

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
    saveUnitsChoice("phone");
    forgetWeighIns();
    forgetMeasurements();
  });
  disk.files.clear();
});

it("off, no link, and the section is as before", async () => {
  mockSwitch.on = false;
  written();
  await render(<WeightPage visible today={TODAY} now={NOW} onClose={() => {}} />);
  expect(screen.queryByTestId("measurements-table")).toBeNull();
  const section = await render(
    <MeasurementsSection onAdd={() => {}} onOpen={() => {}} onTable={() => {}} />,
  );
  const withLink = JSON.stringify(section.toJSON());
  await section.rerender(<MeasurementsSection onAdd={() => {}} onOpen={() => {}} />);
  expect(JSON.stringify(section.toJSON())).toBe(withLink);
});

it("a row a month, the latest first, the last value of each", async () => {
  written();
  await table();
  expect(screen.getByText("Monthly table")).toBeTruthy();
  const months = screen
    .getAllByTestId(/^measure-month-/)
    .map((row) => row.props.testID as string);
  expect(months).toEqual([
    "measure-month-2026-12",
    "measure-month-2026-11",
    "measure-month-2026-10",
    "measure-month-2026-09",
  ]);
  expect(screen.getByTestId("measure-month-2026-12")).toHaveTextContent("Dec 2026");
  // The 30th and the 1st, each in its month.
  expect(screen.getByTestId("measure-cell-2026-12-waist")).toHaveTextContent(
    "89.5−0.5",
  );
  expect(screen.getByTestId("measure-cell-2026-11-waist")).toHaveTextContent("90−2");
  expect(screen.getByTestId("measure-cell-2026-11-weight")).toHaveTextContent("—");
  // December's weight from October's: November has none.
  expect(screen.getByTestId("measure-cell-2026-12-weight")).toHaveTextContent("81−1.4");
  expect(screen.getByTestId("measure-cell-2026-09-weight")).toHaveTextContent(/^84$/);
  expect(
    screen.getByTestId("measure-cell-2026-12-waist").props.accessibilityLabel,
  ).toBe("Waist, Dec 2026: 89.5 cm, −0.5 cm from the month before");
  expect(
    screen.getByTestId("measure-cell-2026-09-waist").props.accessibilityLabel,
  ).toBe("Waist, Sep 2026: 92 cm");
});

it("the summary of the period, with no step for days apart", async () => {
  written();
  await table();
  // Six months at first.
  expect(screen.getByTestId("measure-period-6").props.accessibilityState).toEqual({
    checked: true,
  });
  expect(screen.getByTestId("measure-summary-weight")).toHaveTextContent(
    "WeightFrom 84 to 81 kg−3 kg−1 kg",
  );
  expect(screen.getByTestId("measure-summary-waist")).toHaveTextContent(
    "WaistFrom 92 to 89.5 cm−2.5 cm−0.8 cm",
  );
  await fireEvent.press(screen.getByTestId("measure-period-3"));
  expect(screen.getByTestId("measure-summary-weight")).toHaveTextContent(
    "WeightFrom 82.4 to 81 kg−1.4 kg−0.7 kg",
  );
  // 30 November to 1 December: the change, and no step a month.
  expect(screen.getByTestId("measure-summary-waist")).toHaveTextContent(
    "WaistFrom 90 to 89.5 cm−0.5 cm—",
  );
});

it("one month only: the table, and no summary yet", async () => {
  saveWeighIns(withWeighIn(NO_WEIGH_INS, TODAY, 81));
  await table();
  expect(screen.getByTestId("measure-cell-2026-12-weight")).toHaveTextContent(/^81$/);
  expect(screen.getByTestId("measure-summary-none")).toHaveTextContent(
    "The summary starts with your second month.",
  );
});

it("nothing written: a word, no table", async () => {
  await table();
  expect(screen.getByTestId("measure-table-none")).toHaveTextContent(
    "The table starts with your first measurements.",
  );
  expect(screen.queryByTestId("measure-table-grid")).toBeNull();
});

it("in pounds and inches, rounded at the end", async () => {
  saveUnitsChoice("mi");
  written();
  await table();
  expect(screen.getByTestId("measure-cell-2026-12-weight")).toHaveTextContent(
    "178.6−3.1",
  );
  expect(screen.getByTestId("measure-cell-2026-12-waist")).toHaveTextContent(
    "35.2−0.2",
  );
  expect(screen.getByTestId("measure-summary-weight")).toHaveTextContent(
    "WeightFrom 185.2 to 178.6 lb−6.6 lb−2.2 lb",
  );
});

it("the month's column stands; the others slide; big text is not cut", async () => {
  mockWindow.fontScale = 2;
  written();
  await table();
  const slide = screen.getByTestId("measure-table-slide");
  expect(within(slide).queryAllByTestId(/^measure-month-/)).toHaveLength(0);
  expect(within(slide).getAllByTestId(/^measure-cell-/).length).toBeGreaterThan(0);
  const row = StyleSheet.flatten(
    screen.getByTestId("measure-month-2026-12").props.style,
  );
  expect(row.height).toBe(96);
  expect(row.width).toBe(168);
  const cell = StyleSheet.flatten(
    screen.getByTestId("measure-cell-2026-12-waist").props.style,
  );
  expect(cell.width).toBe(144);
  expect(JSON.stringify(screen.toJSON())).not.toMatch(/numberOfLines/);
});

it("up or down, the same grey: no colour to judge", async () => {
  let weighIns = withWeighIn(NO_WEIGH_INS, "2026-10-10", 80);
  weighIns = withWeighIn(weighIns, "2026-11-10", 81);
  weighIns = withWeighIn(weighIns, TODAY, 79);
  saveWeighIns(weighIns);
  await table();
  const up = within(screen.getByTestId("measure-cell-2026-11-weight")).getByText("+1");
  const down = within(screen.getByTestId("measure-cell-2026-12-weight")).getByText(
    "−2",
  );
  expect(StyleSheet.flatten(up.props.style).color).toBe(color.textMuted);
  expect(StyleSheet.flatten(down.props.style).color).toBe(color.textMuted);
});

it("paused, the values stay, without summary and changes", async () => {
  mockSwitch.paused = true;
  written();
  await table();
  expect(screen.queryByTestId("measure-summary")).toBeNull();
  expect(screen.getByTestId("measure-cell-2026-12-waist")).toHaveTextContent(/^89.5$/);
});
