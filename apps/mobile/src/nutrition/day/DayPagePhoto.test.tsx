import readingExample from "@shaperoute/shared-types/fixtures/food-photo-reading.json";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import { keepMealPhoto } from "../photo/mealPhotos";
import { forgetMealPhotos } from "../photo/mealPhotoStore";
import type { MemoryDisk } from "../photo/memoryDisk";
import { forgetPhotoReading } from "../photo/photoReadingStore";
import {
  newPhotoReading,
  type PhotoReadingState,
  savePhotoReading,
} from "../photo/photoReadings";
import { forgetNutrition } from "../useNutrition";
import { EVENING, TODAY } from "./day.testing";
import { DayPage } from "./DayPage";

// «Add from a photo» (TASK-489 part M) on the new «Diary» (TASK-694), as it
// will be once switched on: the reading under its meal, the list to check,
// the photo again.

jest.mock("../photo/foodPhotoOn", () => ({ FOOD_PHOTO_ON: true }));
jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);
jest.mock("expo-secure-store", () =>
  jest.requireActual("../../account/testing").memorySecureStore(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");
const SENT = 1_764_760_000_000;
const PHOTO = "nutrition-photo-2026-12-18-lunch-1764760000000.jpg";

afterEach(async () => {
  await act(async () => {
    forgetPhotoReading();
    forgetMealPhotos();
    forgetNutrition();
  });
  disk.files.clear();
});

/** A reading of today's lunch kept on the phone before the page opens. */
function kept(state: PhotoReadingState) {
  const sentAt = state === "waiting" ? Date.now() : SENT;
  keepMealPhoto(PHOTO, "QUJD");
  savePhotoReading({
    ...newPhotoReading(readingExample.id, TODAY, "lunch", PHOTO, sentAt),
    state,
    items: state === "ready" ? readingExample.items : null,
  });
}

test("the photo being read is said under its meal, and under no other", async () => {
  kept("waiting");
  await render(<DayPage today={TODAY} now={EVENING} />);
  const lunch = within(screen.getByTestId("meal-lunch"));
  expect(lunch.getByTestId("photo-reading-text")).toHaveTextContent(
    "Reading your photo…",
  );
  expect(
    within(screen.getByTestId("meal-dinner")).queryByTestId("photo-reading"),
  ).toBeNull();
});

test("the list read is checked in its own sheet, from the meal", async () => {
  kept("ready");
  await render(<DayPage today={TODAY} now={EVENING} />);
  await fireEvent.press(screen.getByTestId("photo-reading-check"));
  expect(screen.getByTestId("food-photo-result")).toBeOnTheScreen();
});

test("a photo that was not read goes to the search of its meal", async () => {
  kept("failed");
  await render(<DayPage today={TODAY} now={EVENING} />);
  await fireEvent.press(screen.getByTestId("photo-reading-search"));
  expect(screen.getByTestId("add-food-search")).toBeOnTheScreen();
  // The reading is over: its line goes.
  expect(screen.queryByTestId("photo-reading")).toBeNull();
});

test("or to another photo", async () => {
  kept("failed");
  await render(<DayPage today={TODAY} now={EVENING} />);
  await fireEvent.press(screen.getByTestId("photo-reading-again"));
  // No account on this phone: the step asks for one, and sends nothing.
  expect(screen.getByText("Log in to add food from a photo.")).toBeOnTheScreen();
});
