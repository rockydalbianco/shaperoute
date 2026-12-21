import {
  keepMealPhoto,
  mealOfPhoto,
  mealPhotoName,
  mealPhotoUri,
  removeMealPhoto,
} from "./mealPhotos";
import type { MemoryDisk } from "./memoryDisk";

// The photo of a meal stays on the phone, beside the meal (TASK-489 part
// M): a file of the documents, like the rest of «Nutrition».

jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk").memoryDisk());

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

afterEach(() => {
  disk.files.clear();
  disk.state.failing = false;
});

const NAME = "nutrition-photo-2026-12-03-lunch-1764760000000.jpg";

test("a photo's name says its day and its meal", () => {
  expect(mealPhotoName("2026-12-03", "lunch", 1764760000000.7)).toBe(NAME);
  expect(mealOfPhoto(NAME)).toEqual({ day: "2026-12-03", meal: "lunch" });
});

test("a name that is not a meal's photo is never read, kept or removed", () => {
  for (const name of [
    "nutrition-plan.json",
    "nutrition-photo-2026-12-03-brunch-1.jpg",
    "nutrition-photo-2026-13-03-lunch-1.jpg",
    "../nutrition-photo-2026-12-03-lunch-1.jpg",
    "nutrition-photo-2026-12-03-lunch-1.jpg.json",
    "",
  ]) {
    expect(mealOfPhoto(name)).toBeNull();
    expect(keepMealPhoto(name, "QUJD")).toBe(false);
    expect(mealPhotoUri(name)).toBeNull();
    expect(removeMealPhoto(name)).toBe(false);
  }
  expect(mealOfPhoto(12)).toBeNull();
  expect(disk.files.size).toBe(0);
});

test("the photo is kept among the documents, shown from there, and removed", () => {
  expect(mealPhotoUri(NAME)).toBeNull();
  expect(keepMealPhoto(NAME, "QUJD")).toBe(true);
  expect(mealPhotoUri(NAME)).toBe(`file:///documents/${NAME}`);
  expect(disk.files.get(`file:///documents/${NAME}`)).toBe("QUJD");
  expect(removeMealPhoto(NAME)).toBe(true);
  expect(mealPhotoUri(NAME)).toBeNull();
  // Removing one that is not there is done all the same.
  expect(removeMealPhoto(NAME)).toBe(true);
});

test("a full phone keeps no photo, and says so", () => {
  disk.state.failing = true;
  expect(keepMealPhoto(NAME, "QUJD")).toBe(false);
  expect(keepMealPhoto(NAME, "")).toBe(false);
});
