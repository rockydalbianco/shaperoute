import readingExample from "@shaperoute/shared-types/fixtures/food-photo-reading.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { DiaryView } from "../DiaryView";
import { HowWeCalculate } from "../HowWeCalculate";
import { forgetNutrition } from "../useNutrition";
import { FOOD_PHOTO_ON } from "./foodPhotoOn";
import { keepMealPhoto } from "./mealPhotos";
import { forgetMealPhotos, showMealPhoto } from "./mealPhotoStore";
import type { MemoryDisk } from "./memoryDisk";
import { forgetPhotoReading } from "./photoReadingStore";
import { newPhotoReading, savePhotoReading } from "./photoReadings";

// «Add from a photo» is off (TASK-489 part M): until it is switched on the
// app shows none of it, whatever the phone has kept.

jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk").memoryDisk());

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

afterEach(async () => {
  await act(async () => {
    forgetPhotoReading();
    forgetMealPhotos();
    forgetNutrition();
  });
  disk.files.clear();
});

const TODAY = "2026-12-03";
const PHOTO = "nutrition-photo-2026-12-03-lunch-1764760000000.jpg";

test("off, the diary has no link, no line and no photo", async () => {
  expect(FOOD_PHOTO_ON).toBe(false);
  keepMealPhoto(PHOTO, "QUJD");
  showMealPhoto(PHOTO);
  savePhotoReading({
    ...newPhotoReading(readingExample.id, TODAY, "lunch", PHOTO, 1_764_760_000_000),
    state: "ready",
    items: readingExample.items,
  });
  await render(<DiaryView today={TODAY} />);
  expect(screen.queryByTestId("meal-lunch-photo")).toBeNull();
  expect(screen.queryByText("Check the list")).toBeNull();
  expect(screen.queryByText("Add from a photo")).toBeNull();
  await fireEvent.press(screen.getByTestId("meal-lunch-add"));
  expect(screen.getByTestId("add-food-search")).toBeOnTheScreen();
  expect(screen.queryByText("Add from a photo")).toBeNull();
});

test("off, «How we calculate» says what it said", async () => {
  await render(<HowWeCalculate visible onClose={jest.fn()} />);
  expect(screen.queryByTestId("how-food-photo")).toBeNull();
  expect(
    screen.getByText(
      "Only you see this page. What you write here stays on your phone; a barcode you look up goes to Open Food Facts.",
    ),
  ).toBeOnTheScreen();
});
