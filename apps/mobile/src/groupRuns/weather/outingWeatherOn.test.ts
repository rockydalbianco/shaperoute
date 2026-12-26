import { OUTING_WEATHER_ON } from "./outingWeatherOn";

test("the weather of an outing stays off until the switch-on part", () => {
  expect(OUTING_WEATHER_ON).toBe(false);
});
