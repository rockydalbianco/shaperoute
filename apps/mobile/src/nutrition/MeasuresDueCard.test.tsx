/**
 * «Time for your measurements» in the diary (TASK-674 part A): on the
 * phone's real day from the 1st of a month without measurements, to who
 * wrote one already; «Not now» for a week, for this account; «Add
 * measurements», or the monthly notification touched, opens the five boxes
 * in a sheet. Switched off: nothing at all, nothing asked, nothing
 * scheduled.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import {
  appMeasurements,
  forgetMeasurements,
  NO_MEASUREMENTS,
  saveMeasurements,
  withMeasures,
} from "../body/measurements";
import { appMeasureMonth, forgetMeasureMonth } from "../body/measureReminder";
import {
  measuresFormAsked,
  measuresFormShown,
  openMeasuresForm,
} from "../body/measuresDoor";
import { saveLanguageChoice } from "../i18n/language";
import { saveUnitsChoice } from "../units/units";
import { MeasuresDueCard } from "./MeasuresDueCard";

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

jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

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
    move(to: File): void {
      files.set(to.uri, files.get(this.uri) ?? "");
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
const notifications = jest.requireMock<{
  scheduleNotificationAsync: jest.Mock;
  requestPermissionsAsync: jest.Mock;
}>("expo-notifications");

/** 9:30 on 3 December 2026, on the phone's clock. */
const NOW = new Date(2026, 11, 3, 9, 30);

beforeEach(() => {
  mockSwitch.on = true;
  setCurrentOwner(12);
});

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
    saveUnitsChoice("phone");
    setCurrentOwner(null);
    forgetMeasurements();
    forgetMeasureMonth();
    measuresFormShown();
  });
  disk.files.clear();
  jest.clearAllMocks();
});

function writtenInNovember() {
  saveMeasurements(withMeasures(NO_MEASUREMENTS, "2026-11-14", { waist: 92 }));
}

test("from the 1st, after November's measurements, the card asks for December's", async () => {
  writtenInNovember();
  await render(<MeasuresDueCard shown now={NOW} />);
  expect(
    screen.getByRole("header", { name: "Time for your measurements" }),
  ).toBeOnTheScreen();
  expect(screen.getByText("Last time: 14 Nov")).toBeOnTheScreen();
  // Only numbers of a day: no judgement, no praise.
  expect(screen.queryByText(/great|well done|too|ideal/i)).toBeNull();
});

test("no card before a first measurement, nor once December's are written", async () => {
  await render(<MeasuresDueCard shown now={NOW} />);
  expect(screen.queryByTestId("measures-due-card")).toBeNull();

  await act(async () => {
    saveMeasurements(withMeasures(NO_MEASUREMENTS, "2026-12-02", { arm: 33 }));
  });
  expect(screen.queryByTestId("measures-due-card")).toBeNull();
});

test("the phone's real day decides, not the day the diary was left on", async () => {
  writtenInNovember();
  // The diary may still think it is 30 November; the phone says 3 December.
  await render(<MeasuresDueCard shown now={NOW} />);
  expect(screen.getByTestId("measures-due-card")).toBeOnTheScreen();
  await render(<MeasuresDueCard shown now={new Date(2026, 10, 30, 23)} />);
  expect(screen.queryByTestId("measures-due-card")).toBeNull();
});

test("not on another day of the diary", async () => {
  writtenInNovember();
  await render(<MeasuresDueCard shown={false} now={NOW} />);
  expect(screen.queryByTestId("measures-due-card")).toBeNull();
});

test("«Not now» takes it away for a week, for this account only", async () => {
  writtenInNovember();
  await render(<MeasuresDueCard shown now={NOW} />);
  await fireEvent.press(screen.getByTestId("measures-due-not-now"));
  expect(screen.queryByTestId("measures-due-card")).toBeNull();
  expect(appMeasureMonth().notNow).toBe("2026-12-03");

  await render(<MeasuresDueCard shown now={new Date(2026, 11, 10, 9)} />);
  expect(screen.getByTestId("measures-due-card")).toBeOnTheScreen();

  // Another account on the same phone has its own setting.
  await act(async () => {
    setCurrentOwner(13);
  });
  expect(appMeasureMonth().notNow).toBeNull();
});

test("«Add measurements» opens the five boxes, and saving closes them", async () => {
  writtenInNovember();
  await render(<MeasuresDueCard shown now={NOW} />);
  await fireEvent.press(screen.getByTestId("measures-due-add"));
  expect(screen.getByTestId("measurements-form")).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByTestId("measure-input-waist"), "90");
  await fireEvent.press(screen.getByTestId("measurements-form-save"));
  expect(appMeasurements().waist.at(-1)).toEqual({ day: "2026-12-03", cm: 90 });
  expect(screen.queryByTestId("measurements-form")).toBeNull();
  expect(screen.queryByTestId("measures-due-card")).toBeNull();
});

test("the notification touched opens the form, even with the card not due", async () => {
  await render(<MeasuresDueCard shown={false} now={NOW} />);
  await act(async () => {
    openMeasuresForm();
  });
  expect(screen.getByTestId("measurements-form")).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByTestId("measure-input-arm"), "33");
  await fireEvent.press(screen.getByTestId("measurements-form-save"));
  expect(screen.queryByTestId("measurements-form")).toBeNull();
  expect(measuresFormAsked()).toBe(false);
});

test("switched off: nothing shown, nothing asked, nothing scheduled", async () => {
  mockSwitch.on = false;
  writtenInNovember();
  await render(<MeasuresDueCard shown now={NOW} />);
  expect(screen.toJSON()).toBeNull();
  await act(async () => {
    openMeasuresForm();
    setCurrentOwner(13);
    setCurrentOwner(12);
  });
  expect(screen.toJSON()).toBeNull();
  expect(notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  expect(notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  // The request waits, harmless, as `nutritionDoor` does.
  expect(measuresFormAsked()).toBe(true);
});
