/**
 * «Weight» and «Height» in «Add measurements» (TASK-674 part B): the
 * weight is the day's weigh-in of the weight page, one a day (written
 * again, it replaces the day's; never a second one), and the body's weight
 * follows; the height is the body's only one, in centimetres or in feet and
 * inches. Left as they were, nothing changes. Switched off, the form is as
 * before.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { appBody, saveBody } from "../body/bodyProfile";
import { cmOfFeetInches } from "../body/bodyUnits";
import {
  appMeasurements,
  forgetMeasurements,
  noMeasurements,
} from "../body/measurements";
import {
  appWeighIns,
  forgetWeighIns,
  NO_WEIGH_INS,
  saveWeighIns,
  withWeighIn,
} from "../body/weighIns";
import { saveLanguageChoice } from "../i18n/language";
import { saveUnitsChoice } from "../units/units";
import { AddMeasurementsForm } from "./MeasurementsForm";

const mockSwitch = { on: true };

jest.mock("../body/measureMonthOn", () => ({
  get MEASURE_MONTH_ON() {
    return mockSwitch.on;
  },
  measuresPaused: () => false,
}));

jest.mock("../body/measurementsOn", () => ({ MEASUREMENTS_ON: true }));

jest.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { MONTHLY: "monthly" },
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  scheduleNotificationAsync: jest.fn(async () => "id"),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  getPermissionsAsync: jest.fn(async () => ({ status: "granted", granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ status: "granted", granted: true })),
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

const TODAY = "2026-12-01";

beforeEach(() => {
  mockSwitch.on = true;
  saveBody({ sex: "male", weightKg: 80, heightCm: 178, birthYear: 1990 });
  saveWeighIns(withWeighIn(withWeighIn(NO_WEIGH_INS, "2026-11-20", 81), TODAY, 80));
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

function todays(): number[] {
  return appWeighIns()
    .entries.filter((entry) => entry.day === TODAY)
    .map((entry) => entry.kg);
}

test("the boxes show the day's weigh-in and the body's height, each saying where it goes", async () => {
  await render(<AddMeasurementsForm today={TODAY} onDone={jest.fn()} />);
  expect(screen.getByTestId("month-weight")).toHaveDisplayValue("80");
  expect(screen.getByTestId("month-height-cm")).toHaveDisplayValue("178");
  expect(screen.getByText("Saved as today's weigh-in.")).toBeOnTheScreen();
  expect(screen.getByText("Your height in Settings changes too.")).toBeOnTheScreen();
  // Nothing changed yet: nothing to save.
  expect(screen.getByTestId("measurements-form-save")).toBeDisabled();
});

test("a weight written replaces the day's weigh-in, never a second one", async () => {
  const done = jest.fn();
  await render(<AddMeasurementsForm today={TODAY} onDone={done} />);
  await fireEvent.changeText(screen.getByTestId("month-weight"), "79,6");
  await fireEvent.press(screen.getByTestId("measurements-form-save"));
  expect(todays()).toEqual([79.6]);
  expect(appWeighIns().entries).toHaveLength(2);
  // The latest weigh-in: the body's weight follows, as from the diary.
  expect(appBody().weightKg).toBe(79.6);
  expect(appBody().heightCm).toBe(178);
  expect(noMeasurements(appMeasurements())).toBe(true);
  expect(done).toHaveBeenCalled();
});

test("a day without a weigh-in gets one", async () => {
  saveWeighIns(withWeighIn(NO_WEIGH_INS, "2026-11-20", 81));
  await render(<AddMeasurementsForm today={TODAY} onDone={jest.fn()} />);
  expect(screen.getByTestId("month-weight")).toHaveDisplayValue("");
  await fireEvent.changeText(screen.getByTestId("month-weight"), "79");
  await fireEvent.press(screen.getByTestId("measurements-form-save"));
  expect(todays()).toEqual([79]);
});

test("the height changed is the body's, and the measurements are kept beside", async () => {
  await render(<AddMeasurementsForm today={TODAY} onDone={jest.fn()} />);
  await fireEvent.changeText(screen.getByTestId("month-height-cm"), "180");
  await fireEvent.changeText(screen.getByTestId("measure-input-waist"), "90");
  await fireEvent.press(screen.getByTestId("measurements-form-save"));
  expect(appBody().heightCm).toBe(180);
  expect(todays()).toEqual([80]);
  expect(appMeasurements().waist).toEqual([{ day: TODAY, cm: 90 }]);
});

test("emptied, a box changes nothing", async () => {
  await render(<AddMeasurementsForm today={TODAY} onDone={jest.fn()} />);
  await fireEvent.changeText(screen.getByTestId("month-weight"), "");
  await fireEvent.changeText(screen.getByTestId("month-height-cm"), "");
  expect(screen.getByTestId("measurements-form-save")).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId("measure-input-arm"), "33");
  await fireEvent.press(screen.getByTestId("measurements-form-save"));
  expect(todays()).toEqual([80]);
  expect(appBody().heightCm).toBe(178);
});

test("a mistake says why and keeps nothing", async () => {
  await render(<AddMeasurementsForm today={TODAY} onDone={jest.fn()} />);
  await fireEvent.changeText(screen.getByTestId("month-weight"), "20");
  expect(screen.getByTestId("month-weight-wrong")).toHaveTextContent(
    "Enter a weight between 30 and 300 kg.",
  );
  await fireEvent.changeText(screen.getByTestId("measure-input-waist"), "90");
  expect(screen.getByTestId("measurements-form-save")).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId("month-height-cm"), "300");
  expect(screen.getByTestId("month-height-wrong")).toBeOnTheScreen();
});

test("with miles: pounds, feet and inches", async () => {
  saveUnitsChoice("mi");
  await render(<AddMeasurementsForm today={TODAY} onDone={jest.fn()} />);
  // 80 kg, 178 cm.
  expect(screen.getByTestId("month-weight")).toHaveDisplayValue("176.4");
  expect(screen.getByTestId("month-height-feet")).toHaveDisplayValue("5");
  expect(screen.getByTestId("month-height-inches")).toHaveDisplayValue("10");
  expect(screen.queryByTestId("month-height-cm")).toBeNull();
  await fireEvent.changeText(screen.getByTestId("month-height-inches"), "11");
  await fireEvent.changeText(screen.getByTestId("month-weight"), "175");
  await fireEvent.press(screen.getByTestId("measurements-form-save"));
  expect(appBody().heightCm).toBeCloseTo(cmOfFeetInches({ feet: 5, inches: 11 }), 5);
  expect(todays()[0]).toBeCloseTo(79.38, 2);
});

test("switched off, the form is as before", async () => {
  mockSwitch.on = false;
  await render(<AddMeasurementsForm today={TODAY} onDone={jest.fn()} />);
  expect(screen.queryByTestId("month-weight")).toBeNull();
  expect(screen.queryByTestId("month-height-cm")).toBeNull();
  expect(screen.queryByText("Saved as today's weigh-in.")).toBeNull();
  expect(screen.getByTestId("measurements-form-save")).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId("measure-input-waist"), "90");
  await fireEvent.press(screen.getByTestId("measurements-form-save"));
  expect(todays()).toEqual([80]);
  expect(appBody().heightCm).toBe(178);
});
