import { act, renderHook } from "@testing-library/react-native";

import {
  askedNutrition,
  nutritionShown,
  openNutrition,
  useAskedNutrition,
} from "./nutritionDoor";

afterEach(() => {
  nutritionShown();
});

test("nothing is asked until the door is used", () => {
  expect(askedNutrition()).toBeNull();
});

test("asking shows «Nutrition» until the page says it is on screen", () => {
  openNutrition();
  expect(askedNutrition()).toEqual({ page: "nutrition" });

  nutritionShown();
  expect(askedNutrition()).toBeNull();
});

test("each request is a new one, so the same page can be asked twice", () => {
  openNutrition();
  const first = askedNutrition();
  openNutrition();

  expect(askedNutrition()).not.toBe(first);
});

test("who listens is told of a request and of its end", async () => {
  const { result } = await renderHook(() => useAskedNutrition());
  expect(result.current).toBeNull();

  await act(async () => {
    openNutrition();
  });
  expect(result.current).toEqual({ page: "nutrition" });

  await act(async () => {
    nutritionShown();
  });
  expect(result.current).toBeNull();
});
