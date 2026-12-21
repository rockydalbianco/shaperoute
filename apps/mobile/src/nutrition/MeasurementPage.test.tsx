import { act, fireEvent, render, screen } from "@testing-library/react-native";

import {
  appMeasurements,
  forgetMeasurements,
  NO_MEASUREMENTS,
  saveMeasurements,
  withMeasures,
} from "../body/measurements";
import { saveLanguageChoice } from "../i18n/language";
import { saveUnitsChoice } from "../units/units";
import { WeightPage } from "./WeightPage";

// The body measurements on the weight page (TASK-624 part B), with the
// switch on: the section, «Add measurements», a measurement's page and one
// of its entries.

jest.mock("../body/measurementsOn", () => ({ MEASUREMENTS_ON: true }));

jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// The phone's documents folder, in memory, as in WeightPage.test.tsx.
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

const TODAY = "2026-12-18";
const NOW = new Date(2026, 11, 18, 12);
const HIDDEN = { includeHiddenElements: true } as const;

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
    forgetMeasurements();
  });
  disk.files.clear();
});

function page() {
  return render(<WeightPage visible today={TODAY} now={NOW} onClose={() => {}} />);
}

function written() {
  let m = withMeasures(NO_MEASUREMENTS, "2026-11-20", { waist: 86, arm: 33 });
  m = withMeasures(m, "2026-12-04", { waist: 85 });
  m = withMeasures(m, "2026-12-18", { waist: 83 });
  saveMeasurements(m);
}

test("with none, the section says so and offers to add them", async () => {
  await page();
  expect(screen.getByTestId("measurements-none")).toHaveTextContent(
    "No measurements yet",
  );
  expect(screen.getByTestId("measurements-add")).toHaveTextContent("Add measurements");
});

test("the form writes only the boxes filled, for today", async () => {
  await page();
  await fireEvent.press(screen.getByTestId("measurements-add"));
  expect(screen.getByText("Write only the ones you want.")).toBeTruthy();
  const save = screen.getByTestId("measurements-form-save");
  expect(save).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId("measure-input-waist"), "84,5");
  await fireEvent.changeText(screen.getByTestId("measure-input-thigh"), "58");
  await fireEvent.press(save);
  expect(appMeasurements().waist).toEqual([{ day: TODAY, cm: 84.5 }]);
  expect(appMeasurements().thigh).toEqual([{ day: TODAY, cm: 58 }]);
  expect(appMeasurements().hips).toEqual([]);
  expect(screen.getByTestId("measure-row-waist")).toHaveTextContent("Waist84.5 cm ›");
});

test("a box out of range says the range and holds the save", async () => {
  await page();
  await fireEvent.press(screen.getByTestId("measurements-add"));
  await fireEvent.changeText(screen.getByTestId("measure-input-hips"), "98");
  await fireEvent.changeText(screen.getByTestId("measure-input-arm"), "330");
  expect(screen.getByTestId("measure-wrong-arm")).toHaveTextContent(
    "Write a measurement between 15 cm and 80 cm.",
  );
  expect(screen.getByTestId("measurements-form-save")).toBeDisabled();
});

test("each row shows the latest and the change from the first", async () => {
  written();
  await page();
  expect(screen.getByTestId("measure-row-waist")).toHaveTextContent(
    "Waist83 cm · −3 cm ›",
  );
  expect(screen.getByTestId("measure-row-waist")).toHaveProp(
    "accessibilityLabel",
    "Waist, 83 cm, −3 cm since the first",
  );
  expect(screen.getByTestId("measure-row-arm")).toHaveTextContent("Arm33 cm ›");
  expect(screen.queryByTestId("measure-row-hips")).toBeNull();
});

test("a measurement's page: the line, the change, all its entries", async () => {
  written();
  await page();
  await fireEvent.press(screen.getByTestId("measure-row-waist"));
  expect(screen.getByTestId("measure-big")).toHaveTextContent("83 cm");
  expect(screen.getByTestId("measure-sub")).toHaveTextContent(
    "Since your first measurement, 20 Nov",
  );
  await fireEvent(screen.getByTestId("measure-chart", HIDDEN), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 120 } },
  });
  expect(screen.getAllByTestId("measure-chart-dot", HIDDEN)).toHaveLength(3);
  await fireEvent.press(screen.getByTestId("measure-mode-change"));
  expect(screen.getByTestId("measure-big")).toHaveTextContent("−3 cm");
  expect(screen.getByText("All measurements")).toBeTruthy();
  expect(screen.getByTestId("measure-entry-2026-11-20")).toHaveTextContent(
    "20 Nov86 cm ›",
  );
});

test("one entry only: no line yet", async () => {
  written();
  await page();
  await fireEvent.press(screen.getByTestId("measure-row-arm"));
  expect(screen.getByTestId("measure-one")).toHaveTextContent(
    "One measurement so far: the line starts with the next.",
  );
});

test("an entry is changed, or taken away after asking, and the others stay", async () => {
  written();
  await page();
  await fireEvent.press(screen.getByTestId("measure-row-waist"));
  await fireEvent.press(screen.getByTestId("measure-entry-2026-12-04"));
  await fireEvent.changeText(screen.getByTestId("measure-input-waist"), "84");
  await fireEvent.press(screen.getByTestId("measure-entry-save"));
  expect(appMeasurements().waist[1]).toEqual({ day: "2026-12-04", cm: 84 });
  expect(screen.getByTestId("measure-page-waist")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("measure-entry-2026-11-20"));
  await fireEvent.press(screen.getByTestId("measure-entry-delete"));
  expect(screen.getByText("Delete this measurement?")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("measure-entry-delete-yes"));
  expect(appMeasurements().waist.map((entry) => entry.day)).toEqual([
    "2026-12-04",
    "2026-12-18",
  ]);
  expect(appMeasurements().arm).toEqual([{ day: "2026-11-20", cm: 33 }]);
});

test("the texts in Italian", async () => {
  written();
  await act(async () => {
    saveLanguageChoice("it");
  });
  await page();
  expect(screen.getByText("Misure")).toBeTruthy();
  expect(screen.getByTestId("measure-row-waist")).toHaveTextContent(
    "Vita83 cm · −3 cm ›",
  );
});

test("inches for who uses miles; a box in inches is kept in centimetres", async () => {
  await act(async () => {
    saveUnitsChoice("mi");
  });
  await page();
  await fireEvent.press(screen.getByTestId("measurements-add"));
  await fireEvent.changeText(screen.getByTestId("measure-input-waist"), "32.5");
  await fireEvent.press(screen.getByTestId("measurements-form-save"));
  expect(appMeasurements().waist[0]?.cm).toBeCloseTo(82.55, 6);
  expect(screen.getByTestId("measure-row-waist")).toHaveTextContent("Waist32.5 in ›");
  await act(async () => {
    saveUnitsChoice("phone");
  });
});
