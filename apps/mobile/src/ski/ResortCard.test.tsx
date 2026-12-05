import resorts from "@shaperoute/shared-types/fixtures/ski-resorts.json";
import weather from "@shaperoute/shared-types/fixtures/ski-resort-weather.json";
import type { SkiResort, SkiResortWeather } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { answers, apiError } from "../account/testing";
import { highLow, nextDays, ResortCard, weatherLine, weekdayOf } from "./ResortCard";

// A resort of «Your resorts» as a card (TASK-549 part F1, TASK-429 E).

const API = "http://api";
const RESORT = resorts.resorts[0] as SkiResort;
const WEATHER = weather as SkiResortWeather;
const METRIC = "km";

test("the days after today, three at most", () => {
  expect(nextDays(WEATHER).map((day) => day.day)).toEqual([
    "2026-11-07",
    "2026-11-08",
    "2026-11-09",
  ]);
  const { days: _none, ...older } = WEATHER.base;
  expect(nextDays({ ...WEATHER, base: older })).toEqual([]);
});

test("the weekday of a day, from Monday", () => {
  expect(weekdayOf("2026-12-07")).toBe("Mon");
  expect(weekdayOf("2026-12-06")).toBe("Sun");
});

test("the highest and the lowest, or the one there is", () => {
  const day = nextDays(WEATHER)[0]!;
  expect(highLow(day, METRIC)).toBe("3° / −1°");
  expect(highLow({ ...day, high_c: null, low_c: null }, METRIC)).toBeNull();
  expect(weatherLine(WEATHER, METRIC)).toMatch(/now/);
});

test("the card: the weather now and the next three days; a touch opens it", async () => {
  const fetchFn: jest.Mock = answers({ status: 200, body: weather });
  const onPick = jest.fn();
  await render(
    <ResortCard
      resort={RESORT}
      apiUrl={API}
      onPick={onPick}
      fetchFn={fetchFn}
      apiKey={null}
    />,
  );
  expect(fetchFn.mock.calls[0][0]).toBe(`${API}/ski-resorts/${RESORT.id}/weather`);
  expect(screen.getByText(RESORT.name)).toBeOnTheScreen();
  expect(screen.getByTestId(`followed-${RESORT.id}-now`)).toHaveTextContent(/now/);
  expect(screen.getByText("Sat")).toBeOnTheScreen();
  expect(screen.getByText("Sun")).toBeOnTheScreen();
  expect(screen.getByText("Mon")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId(`followed-${RESORT.id}`));
  expect(onPick).toHaveBeenCalledWith(RESORT);
});

test("no weather: the card says so, and still opens", async () => {
  const fetchFn: jest.Mock = answers({
    status: 503,
    body: apiError("weather_unavailable"),
  });
  await render(
    <ResortCard
      resort={RESORT}
      apiUrl={API}
      onPick={jest.fn()}
      fetchFn={fetchFn}
      apiKey={null}
    />,
  );
  expect(screen.getByText("Weather unavailable right now.")).toBeOnTheScreen();
  expect(screen.queryByTestId(`followed-${RESORT.id}-days`)).toBeNull();
});
