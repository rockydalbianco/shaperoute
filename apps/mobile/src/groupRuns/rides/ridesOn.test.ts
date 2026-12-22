import { GROUP_RIDES_ON } from "./ridesOn";

test("car rides stay off until the switch-on part", () => {
  expect(GROUP_RIDES_ON).toBe(false);
});
