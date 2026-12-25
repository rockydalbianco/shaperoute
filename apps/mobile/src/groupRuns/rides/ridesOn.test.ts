import { GROUP_RIDES_ON } from "./ridesOn";

// The preview, where they are on, is in updates/previewOnly.test.ts.
test("car rides stay off outside the testers' preview until the switch-on part", () => {
  expect(GROUP_RIDES_ON).toBe(false);
});
