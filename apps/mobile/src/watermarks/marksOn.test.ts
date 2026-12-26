import { WATER_MARKS_ON } from "./marksOn";

test("the marks on the water are off until the user's yes", () => {
  expect(WATER_MARKS_ON).toBe(false);
});
