import { WHO_WAS_THERE_ON } from "./attendedOn";

test("«Who was there» stays off until the switch-on part", () => {
  expect(WHO_WAS_THERE_ON).toBe(false);
});
