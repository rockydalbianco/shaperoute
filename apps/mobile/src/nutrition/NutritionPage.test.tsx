import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { saveLanguageChoice } from "../i18n/language";
import { DIARY_CSV_ON } from "./diaryCsvOn";
import { FOOD_TABLE_SOURCE } from "./foodTable";
import { NutritionPage } from "./NutritionPage";
import { loadSettings } from "./nutritionStore";
import { forgetNutrition } from "./useNutrition";

// The page stands still, as with «Reduce Motion»: its numbers are there at
// once. What moves is tried in CountUp.test.tsx and Ring.test.tsx.
jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// The phone's documents folder, in memory, as in nutritionStore.test.ts.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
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
  return { File, Paths: { document: { uri: "file:///documents/" } }, files };
});

const disk = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const NO_DIETS =
  "MuW does not provide diets, meal plans or medical advice. The plan here is the one you write: your own, or the one your dietitian gave you.";

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
    forgetNutrition();
  });
  disk.files.clear();
});

/** Through the door of the first time (part J): what it does, the rules,
 * the question skipped, «Start». */
async function enter() {
  await fireEvent.press(screen.getByTestId("welcome-next"));
  await fireEvent.press(screen.getByTestId("nutrition-understood"));
  await fireEvent.press(screen.getByTestId("welcome-skip"));
  await fireEvent.press(screen.getByTestId("welcome-start-button"));
}

test("the first time, the page is its door: what it does, then «Before you start»", async () => {
  await render(<NutritionPage today="2026-11-23" />);
  expect(screen.getByRole("header", { name: "Nutrition" })).toBeOnTheScreen();
  expect(screen.getByTestId("welcome-how")).toBeOnTheScreen();
  expect(screen.getByText("Example")).toBeOnTheScreen();
  expect(screen.queryByTestId("nutrition-diary")).toBeNull();
  await fireEvent.press(screen.getByTestId("welcome-next"));
  expect(screen.getByRole("header", { name: "Before you start" })).toBeOnTheScreen();
  expect(screen.getByText(NO_DIETS)).toBeOnTheScreen();
  expect(
    screen.getByText(
      "Every number is an estimate, from food composition tables and from formulas for the energy you use.",
    ),
  ).toBeOnTheScreen();
  expect(
    screen.getByText(
      "If you have a medical condition, are pregnant or have a history of eating disorders, talk to a doctor or a dietitian before counting calories.",
    ),
  ).toBeOnTheScreen();
  // Nothing can be written before the notice is read.
  expect(screen.queryByTestId("nutrition-diary")).toBeNull();
});

test("«I understand» is remembered, and after the door the diary opens", async () => {
  const first = await render(<NutritionPage today="2026-11-23" />);
  await fireEvent.press(screen.getByTestId("welcome-next"));
  await fireEvent.press(screen.getByRole("button", { name: "I understand" }));
  expect(loadSettings().noticeSeen).toBe(true);
  // The door goes on: the page is not there yet.
  expect(screen.queryByTestId("nutrition-diary")).toBeNull();
  await fireEvent.press(screen.getByTestId("welcome-skip"));
  await fireEvent.press(screen.getByTestId("welcome-start-button"));
  expect(screen.getByTestId("nutrition-diary")).toBeOnTheScreen();
  expect(screen.queryByText(NO_DIETS)).toBeNull();
  expect(loadSettings().noticeSeen).toBe(true);

  // The app opened again: the diary at once.
  await first.unmount();
  await act(async () => forgetNutrition());
  await render(<NutritionPage today="2026-11-23" />);
  expect(screen.getByTestId("nutrition-diary")).toBeOnTheScreen();
  expect(screen.queryByTestId("nutrition-notice")).toBeNull();
});

test("the diary always says that the numbers are estimates and MuW gives no diets", async () => {
  await render(<NutritionPage today="2026-11-23" />);
  await enter();
  expect(
    screen.getByText("Estimates only. MuW does not provide diets or medical advice."),
  ).toBeOnTheScreen();
});

test("without a day given, the diary opens on the phone's today", async () => {
  await render(<NutritionPage />);
  await enter();
  expect(screen.getByTestId("diary-day")).toHaveTextContent("Today");
});

test("the notice is in the language of the app", async () => {
  await act(async () => saveLanguageChoice("it"));
  await render(<NutritionPage today="2026-11-23" />);
  expect(screen.getByRole("header", { name: "Alimentazione" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Avanti" }));
  expect(screen.getByRole("header", { name: "Prima di iniziare" })).toBeOnTheScreen();
  expect(
    screen.getByText(
      "MuW non fornisce diete, piani alimentari né consigli medici. Il piano qui è quello che scrivi tu: il tuo, o quello che ti ha dato il tuo dietista.",
    ),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Ho capito" }));
  await fireEvent.press(screen.getByRole("button", { name: "Salta" }));
  await fireEvent.press(screen.getByRole("button", { name: "Inizia" }));
  expect(
    screen.getByText("Solo stime. MuW non fornisce diete né consigli medici."),
  ).toBeOnTheScreen();
});

test("the page has three views, the diary first", async () => {
  await render(<NutritionPage today="2026-11-23" />);
  await enter();
  expect(screen.getByRole("button", { name: "Diary" })).toBeSelected();
  expect(screen.queryByTestId("nutrition-plan")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "My plan" }));
  expect(screen.getByTestId("nutrition-plan")).toBeOnTheScreen();
  expect(screen.queryByTestId("nutrition-diary")).toBeNull();
  expect(screen.queryByTestId("nutrition-recipes")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Recipes" }));
  expect(screen.getByTestId("nutrition-recipes")).toBeOnTheScreen();
  expect(screen.queryByTestId("nutrition-plan")).toBeNull();
  // The line on the estimates stays under all three.
  expect(
    screen.getByText("Estimates only. MuW does not provide diets or medical advice."),
  ).toBeOnTheScreen();
});

test("with its switch off, the page has no «Send to my dietitian»", async () => {
  // TASK-648 part A: off until the user's yes (DiarySendSheet.test.tsx
  // tries the sheet itself).
  expect(DIARY_CSV_ON).toBe(false);
  await render(<NutritionPage today="2026-11-23" />);
  await enter();
  expect(screen.queryByTestId("nutrition-send-dietitian")).toBeNull();
  expect(screen.queryByTestId("diary-send-sheet")).toBeNull();
});

test("«How we calculate» says where the numbers come from", async () => {
  await render(<NutritionPage today="2026-11-23" />);
  await enter();
  expect(screen.queryByTestId("how-we-calculate")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "How we calculate" }));
  expect(screen.getByRole("header", { name: "How we calculate" })).toBeOnTheScreen();
  expect(
    screen.getByText(/USDA FoodData Central \(SR Legacy, April 2018\)/),
  ).toBeOnTheScreen();
  expect(screen.getByText(/Mifflin-St Jeor/)).toBeOnTheScreen();
  expect(
    screen.getByText(
      "Real values change with the product, the recipe and the person. MuW does not provide diets or medical advice.",
    ),
  ).toBeOnTheScreen();
  expect(
    screen.getByText(
      "Only you see this page. What you write here stays on your phone; a barcode you look up goes to Open Food Facts.",
    ),
  ).toBeOnTheScreen();
});

test("the source said on the page is the one the table was made from", async () => {
  expect(FOOD_TABLE_SOURCE).toMatchObject({
    name: "USDA FoodData Central, SR Legacy",
    release: "2018-04",
  });
});
