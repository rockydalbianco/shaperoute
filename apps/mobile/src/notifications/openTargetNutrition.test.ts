/** «Your food list is ready.» touched asks for «Nutrition», never for a
 * person or «Play» (TASK-489 part M). */
import { askedNutrition, nutritionShown } from "../nutrition/nutritionDoor";
import { FOOD_LIST_READY_KIND, tapTarget } from "./notificationTap";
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
});

test("the push of a food photo's list is the API's kind and opens «Nutrition»", () => {
  expect(FOOD_LIST_READY_KIND).toBe("food_list_ready");
  expect(tapTarget({ kind: "food_list_ready" })).toEqual({ kind: "nutrition" });
});

test("whatever else the data carry, it is never a person or a drawing", () => {
  const more = {
    kind: "food_list_ready",
    public_id: "0b6f3a52-8a0e-4b6e-9d3c-2f1e4a5b6c7d",
    username: "ada",
    drawing_id: "6f1c2a7e-3b4d-4e8f-9a01-2b3c4d5e6f70",
  };
  expect(tapTarget(more)).toEqual({ kind: "nutrition" });
});

test("touched, it asks the page through its door and opens nothing else", () => {
  const all = opens();
  const target = tapTarget({ kind: "food_list_ready" });
  expect(target).not.toBeNull();
  expect(askedNutrition()).toBeNull();

  if (target !== null) openTarget(target, all);

  expect(askedNutrition()).toEqual({ page: "nutrition" });
  expect(all.openPlay).not.toHaveBeenCalled();
  expect(all.openProfile).not.toHaveBeenCalled();
  expect(all.openDrawing).not.toHaveBeenCalled();
  expect(all.openChallenge).not.toHaveBeenCalled();
});
