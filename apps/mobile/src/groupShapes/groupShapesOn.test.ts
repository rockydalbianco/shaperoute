import { GROUP_SHAPES_ON } from "./groupShapesOn";

test("the group shapes stay off until the switch-on part", () => {
  expect(GROUP_SHAPES_ON).toBe(false);
});
