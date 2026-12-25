/**
 * The monthly reminder of the body measurements touched (TASK-674 part A):
 * a notification of the phone itself, set for one account. Touched under
 * that account it asks for «Nutrition» and the form of the measurements;
 * under another account, or without one in its data, nothing.
 */
import { setCurrentOwner } from "../account/currentOwner";
import {
  MEASURE_NOTICE_KIND,
  measuresFormAsked,
  measuresFormShown,
} from "../body/measuresDoor";
import { askedNutrition, nutritionShown } from "../nutrition/nutritionDoor";
import { tapTarget } from "./notificationTap";
import { type Opens, openTarget } from "./openTarget";

function opens(): Opens {
  return {
    openDrawing: jest.fn(),
    openProfile: jest.fn(),
    openPlay: jest.fn(),
    openChallenge: jest.fn(),
  };
}

afterEach(() => {
  nutritionShown();
  measuresFormShown();
  setCurrentOwner(null);
});

test("its data are read without trusting them", () => {
  expect(MEASURE_NOTICE_KIND).toBe("measure_month");
  expect(tapTarget({ kind: "measure_month", owner: 12 })).toEqual({
    kind: "measures",
    owner: 12,
  });
  expect(tapTarget({ kind: "measure_month" })).toBeNull();
  expect(tapTarget({ kind: "measure_month", owner: "12" })).toBeNull();
  expect(tapTarget({ kind: "measure_month", owner: 1.5 })).toBeNull();
});

test("under its account it opens «Nutrition» and the form, nothing else", () => {
  setCurrentOwner(12);
  const all = opens();
  const target = tapTarget({ kind: "measure_month", owner: 12 });
  if (target !== null) openTarget(target, all);
  expect(askedNutrition()).toEqual({ page: "nutrition" });
  expect(measuresFormAsked()).toBe(true);
  expect(all.openPlay).not.toHaveBeenCalled();
  expect(all.openProfile).not.toHaveBeenCalled();
});

test("under another account, or none, it opens nothing", () => {
  for (const owner of [13, null]) {
    setCurrentOwner(owner);
    const all = opens();
    const target = tapTarget({ kind: "measure_month", owner: 12 });
    if (target !== null) openTarget(target, all);
    expect(askedNutrition()).toBeNull();
    expect(measuresFormAsked()).toBe(false);
    expect(all.openPlay).not.toHaveBeenCalled();
  }
});
