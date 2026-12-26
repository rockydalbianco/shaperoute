import readingExample from "@shaperoute/shared-types/fixtures/food-photo-reading.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ComponentProps } from "react";

import { TODAY } from "../day/day.testing";
import { mealPhotoName } from "../photo/mealPhotos";
import type { MemoryDisk } from "../photo/memoryDisk";
import { forgetPhotoReading } from "../photo/photoReadingStore";
import { newPhotoReading, savePhotoReading } from "../photo/photoReadings";
import { forgetNutrition } from "../useNutrition";
import { AddFoodPage } from "./AddFoodPage";

// «Add from a photo» (TASK-489 part M) in the new «Add food» (TASK-694 part
// A2), as it will be once switched on: the fourth way to a food.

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

afterEach(async () => {
  await act(async () => {
    forgetPhotoReading();
    forgetNutrition();
  });
  disk.files.clear();
});

async function show(fields: Partial<ComponentProps<typeof AddFoodPage>> = {}) {
  await render(
    <AddFoodPage visible day={TODAY} meal="dinner" onClose={jest.fn()} {...fields} />,
  );
}

const LOG_IN = "Log in to add food from a photo.";

test("the photo is one more way, on a page of its own", async () => {
  await show();
  await fireEvent.press(screen.getByRole("button", { name: "Add from a photo" }));
  // No account on this phone: the step asks for one, and sends nothing.
  expect(screen.getByText(LOG_IN)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByTestId("add-food-search")).toBeOnTheScreen();
});

test("the page can open on it, with the lists behind", async () => {
  await show({ photoFirst: true });
  expect(screen.getByText(LOG_IN)).toBeOnTheScreen();
  await fireEvent(screen.getByTestId("add-food"), "requestClose");
  expect(screen.getByTestId("add-food-search")).toBeOnTheScreen();
});

test("while one photo is being read no other is offered", async () => {
  const sentAt = Date.now();
  const photo = mealPhotoName(TODAY, "lunch", sentAt);
  savePhotoReading(newPhotoReading(readingExample.id, TODAY, "lunch", photo, sentAt));
  await show();
  expect(screen.queryByTestId("add-food-photo")).toBeNull();
  expect(screen.getByTestId("add-food-barcode")).toBeOnTheScreen();
});
