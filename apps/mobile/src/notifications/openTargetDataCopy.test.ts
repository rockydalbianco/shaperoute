/** A copy of one's data ready opens «Settings»; a booked yoga class
 * cancelled opens the yoga classes (TASK-574 part C2, ADR-0447). */
import { askedNutrition } from "../nutrition/nutritionDoor";
import { askedYogaClasses, closeYogaClasses } from "../yoga/classes/yogaClassesDoor";
import {
  DATA_COPY_READY_KIND,
  tapTarget,
  YOGA_CLASS_CANCELLED_KIND,
} from "./notificationTap";
import { type Opens, openTarget } from "./openTarget";

const CLASS_ID = "6f1c2a7e-3b4d-4e8f-9a01-2b3c4d5e6f70";

function opens(): Opens & { openSettings: jest.Mock } {
  return {
    openDrawing: jest.fn(),
    openProfile: jest.fn(),
    openPlay: jest.fn(),
    openChallenge: jest.fn(),
    openSettings: jest.fn(),
  };
}

afterEach(() => {
  closeYogaClasses();
});

test("the two kinds are the API's", () => {
  expect(DATA_COPY_READY_KIND).toBe("data_copy_ready");
  expect(YOGA_CLASS_CANCELLED_KIND).toBe("yoga_class_cancelled");
});

test("a copy ready is «Settings», whatever else the data carry", () => {
  expect(tapTarget({ kind: "data_copy_ready" })).toEqual({ kind: "settings" });
  expect(
    tapTarget({
      kind: "data_copy_ready",
      public_id: "0b6f3a52-8a0e-4b6e-9d3c-2f1e4a5b6c7d",
      username: "ada",
    }),
  ).toEqual({ kind: "settings" });
});

test("a class cancelled is the yoga classes, with or without its id", () => {
  expect(tapTarget({ kind: "yoga_class_cancelled", yoga_class_id: CLASS_ID })).toEqual({
    kind: "yoga_classes",
  });
  expect(tapTarget({ kind: "yoga_class_cancelled" })).toEqual({ kind: "yoga_classes" });
});

test("touched, a copy ready opens «Settings» and nothing else", () => {
  const all = opens();
  const target = tapTarget({ kind: "data_copy_ready" });
  if (target !== null) openTarget(target, all);

  expect(all.openSettings).toHaveBeenCalledTimes(1);
  expect(all.openPlay).not.toHaveBeenCalled();
  expect(all.openProfile).not.toHaveBeenCalled();
  expect(askedYogaClasses()).toBeNull();
});

test("without «Settings» to open, a copy ready opens nothing, not «Play»", () => {
  const { openSettings: _unused, ...rest } = opens();
  const target = tapTarget({ kind: "data_copy_ready" });
  if (target !== null) openTarget(target, rest);

  expect(rest.openPlay).not.toHaveBeenCalled();
});

test("touched, a class cancelled asks the classes through their door", () => {
  const all = opens();
  expect(askedYogaClasses()).toBeNull();
  const target = tapTarget({ kind: "yoga_class_cancelled", yoga_class_id: CLASS_ID });
  if (target !== null) openTarget(target, all);

  expect(askedYogaClasses()).toEqual({ page: "yoga_classes" });
  expect(askedNutrition()).toBeNull();
  expect(all.openSettings).not.toHaveBeenCalled();
  expect(all.openPlay).not.toHaveBeenCalled();
  expect(all.openDrawing).not.toHaveBeenCalled();
});
