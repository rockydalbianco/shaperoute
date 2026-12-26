import { FISHING_ON } from "./fishingOn";

test("fishing is off until the user's yes", () => {
  expect(FISHING_ON).toBe(false);
});
