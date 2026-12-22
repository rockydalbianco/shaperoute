import { GROUP_SERIES_ON } from "./groupSeriesOn";

test("the repeating outings stay off until the switch-on part", () => {
  expect(GROUP_SERIES_ON).toBe(false);
});
