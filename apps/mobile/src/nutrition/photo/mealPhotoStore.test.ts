import { keepMealPhoto, mealPhotoUri } from "./mealPhotos";
import {
  forgetMealPhoto,
  forgetMealPhotos,
  MEAL_PHOTOS_FILE,
  mealPhotosFrom,
  photosOf,
  showMealPhoto,
} from "./mealPhotoStore";
import type { MemoryDisk } from "./memoryDisk";

// Which photos stand beside the meals (TASK-489 part M): only those whose
// list went to the diary, until the user removes them.

jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk").memoryDisk());

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

afterEach(() => {
  forgetMealPhotos();
  disk.files.clear();
  disk.state.failing = false;
});

const LUNCH = "nutrition-photo-2026-12-03-lunch-1764760000000.jpg";
const LATER = "nutrition-photo-2026-12-03-lunch-1764763600000.jpg";
const DINNER = "nutrition-photo-2026-12-03-dinner-1764780000000.jpg";
const INDEX = `file:///documents/${MEAL_PHOTOS_FILE}`;

function kept(): unknown {
  return JSON.parse(disk.files.get(INDEX) ?? "[]");
}

test("a photo stands beside its meal once its list went to the diary", () => {
  keepMealPhoto(LUNCH, "QUJD");
  keepMealPhoto(DINNER, "QUJD");
  expect(showMealPhoto(LUNCH)).toBe(true);
  expect(showMealPhoto(DINNER)).toBe(true);
  expect(showMealPhoto(LUNCH)).toBe(true);
  expect(kept()).toEqual([LUNCH, DINNER]);
});

test("a photo the phone does not have is not shown", () => {
  expect(showMealPhoto(LUNCH)).toBe(false);
  expect(showMealPhoto("nutrition-plan.json")).toBe(false);
  expect(disk.files.has(INDEX)).toBe(false);
});

test("a meal has its own photos, in the order they were added", () => {
  const all = [LUNCH, DINNER, LATER];
  expect(photosOf(all, "2026-12-03", "lunch")).toEqual([LUNCH, LATER]);
  expect(photosOf(all, "2026-12-03", "dinner")).toEqual([DINNER]);
  expect(photosOf(all, "2026-12-02", "lunch")).toEqual([]);
});

test("«Remove photo» takes the file away and the meal no longer shows it", () => {
  keepMealPhoto(LUNCH, "QUJD");
  keepMealPhoto(LATER, "QUJD");
  showMealPhoto(LUNCH);
  showMealPhoto(LATER);
  forgetMealPhoto(LUNCH);
  expect(mealPhotoUri(LUNCH)).toBeNull();
  expect(mealPhotoUri(LATER)).not.toBeNull();
  expect(kept()).toEqual([LATER]);
});

test("what the phone kept is read again; anything else in the file is left out", () => {
  expect(mealPhotosFrom([LUNCH, "nutrition-plan.json", 3, LUNCH, DINNER])).toEqual([
    LUNCH,
    DINNER,
  ]);
  expect(mealPhotosFrom({ photos: [LUNCH] })).toEqual([]);

  keepMealPhoto(LUNCH, "QUJD");
  keepMealPhoto(DINNER, "QUJD");
  disk.files.set(INDEX, JSON.stringify([LUNCH]));
  showMealPhoto(DINNER);
  expect(kept()).toEqual([LUNCH, DINNER]);

  forgetMealPhotos();
  // The file and the copy it is written through (TASK-566) both broken.
  disk.files.set(INDEX, "not json");
  disk.files.set(`${INDEX}.copy`, "not json");
  showMealPhoto(DINNER);
  expect(kept()).toEqual([DINNER]);
});

/** Makes each write of `uri` fail after the file was emptied: the app
 * closed by iOS in between, or the phone full (TASK-566). */
function failWritesOf(uri: string): jest.SpyInstance {
  const write = disk.File.prototype.write;
  return jest.spyOn(disk.File.prototype, "write").mockImplementation(function (
    this: { uri: string },
    text: string,
  ) {
    if (this.uri === uri) {
      throw new Error("No space left on device");
    }
    write.call(this, text);
  });
}

test("a save cut short after the list was emptied hides no photo", () => {
  keepMealPhoto(LUNCH, "QUJD");
  keepMealPhoto(DINNER, "QUJD");
  expect(showMealPhoto(LUNCH)).toBe(true);
  const spy = failWritesOf(INDEX);
  try {
    expect(showMealPhoto(DINNER)).toBe(false);
  } finally {
    spy.mockRestore();
  }
  expect(disk.files.get(INDEX)).toBe("");
  // The next opening reads the copy.
  forgetMealPhotos();
  keepMealPhoto(LATER, "QUJD");
  expect(showMealPhoto(LATER)).toBe(true);
  expect(kept()).toEqual([LUNCH, DINNER, LATER]);
});

test("a list kept before the copy existed is read as it is", () => {
  keepMealPhoto(LUNCH, "QUJD");
  keepMealPhoto(DINNER, "QUJD");
  disk.files.set(INDEX, JSON.stringify([LUNCH]));
  expect(showMealPhoto(DINNER)).toBe(true);
  expect(kept()).toEqual([LUNCH, DINNER]);
});
