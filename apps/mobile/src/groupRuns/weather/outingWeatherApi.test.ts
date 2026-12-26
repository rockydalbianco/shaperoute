import answer from "@shaperoute/shared-types/fixtures/outing-weather.json";
import type { OutingForecast } from "@shaperoute/shared-types";

import { answers, apiError } from "../../account/testing";
import {
  fetchOutingWeather,
  isOutingWeatherAnswer,
  MAX_STALE_MS,
  shownForecast,
  WINDOW_MS,
  weatherPhase,
} from "./outingWeatherApi";

const URL = "http://api";
const TOKEN = "the-token";
const ID = "9e4b1c7a-2f5d-4a8b-b6c3-7d1e0f2a3b4c";
const options = (fetchFn: jest.Mock) => ({ fetchFn, key: null });
const FORECAST = answer.weather as OutingForecast;
const HOUR = 60 * 60 * 1000;
const START = Date.parse("2026-12-26T18:15:00Z");

test("the example of the API is what the app reads", () => {
  expect(isOutingWeatherAnswer(answer)).toBe(true);
  expect(isOutingWeatherAnswer({ ...answer, weather: null })).toBe(true);
  expect(isOutingWeatherAnswer({ ...answer, source: null })).toBe(false);
  expect(isOutingWeatherAnswer({ weather: null })).toBe(false);
  const wrong: Record<string, unknown>[] = [
    { at: "tomorrow" },
    { temperature_c: "3" },
    { temperature_c: null },
    { symbol: 7 },
    { wind_ms: "3.4" },
    { precipitation_mm: Number.NaN },
    { updated_at: "soon" },
    { stale: "no" },
  ];
  for (const change of wrong) {
    expect(
      isOutingWeatherAnswer({ ...answer, weather: { ...FORECAST, ...change } }),
    ).toBe(false);
  }
  // What MET Norway may not give.
  expect(
    isOutingWeatherAnswer({
      ...answer,
      weather: {
        ...FORECAST,
        symbol: null,
        wind_ms: null,
        precipitation_mm: null,
        updated_at: null,
      },
    }),
  ).toBe(true);
  // A field the app does not know is left alone.
  expect(isOutingWeatherAnswer({ ...answer, something_new: 1 })).toBe(true);
});

test("the weather is read with the token, at the outing's address", async () => {
  const fetchFn = answers({ status: 200, body: answer });
  const outcome = await fetchOutingWeather(URL, TOKEN, ID, options(fetchFn));
  expect(outcome).toEqual({ kind: "ok", value: answer });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${URL}/group-runs/${ID}/weather`);
  expect(init).toMatchObject({
    method: "GET",
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
});

test("an outing not seen, and an API of before, give a 404", async () => {
  const fetchFn = answers({ status: 404, body: apiError("http_error", "Not Found") });
  const outcome = await fetchOutingWeather(URL, TOKEN, ID, options(fetchFn));
  expect(outcome).toMatchObject({ kind: "api_error", code: "http_error" });
});

test("a body that is not the weather is a bad answer", async () => {
  const fetchFn = answers({ status: 200, body: { weather: "sunny" } });
  const outcome = await fetchOutingWeather(URL, TOKEN, ID, options(fetchFn));
  expect(outcome).toEqual({ kind: "bad_answer", status: 200 });
});

describe("the phase of the weather", () => {
  const run = (status: "upcoming" | "started" | "over" | "cancelled") => ({
    status,
    starts_at: new Date(START).toISOString(),
  });

  test("more than 48 hours before: the line that says it comes", () => {
    expect(weatherPhase(run("upcoming"), START - WINDOW_MS - 1)).toBe("early");
    expect(weatherPhase(run("upcoming"), START - 72 * HOUR)).toBe("early");
  });

  test("in the 48 hours before the start: the card", () => {
    expect(weatherPhase(run("upcoming"), START - WINDOW_MS)).toBe("window");
    expect(weatherPhase(run("upcoming"), START - 3 * HOUR)).toBe("window");
    expect(weatherPhase(run("upcoming"), START - 1)).toBe("window");
  });

  test("from the start, and started, over or cancelled: nothing", () => {
    expect(weatherPhase(run("upcoming"), START)).toBe("none");
    expect(weatherPhase(run("upcoming"), START + HOUR)).toBe("none");
    for (const status of ["started", "over", "cancelled"] as const) {
      expect(weatherPhase(run(status), START - 3 * HOUR)).toBe("none");
      expect(weatherPhase(run(status), START - 72 * HOUR)).toBe("none");
    }
    expect(weatherPhase({ status: "upcoming", starts_at: "never" }, START)).toBe(
      "none",
    );
  });
});

describe("an old forecast (N5)", () => {
  const made = Date.parse(FORECAST.updated_at as string);

  test("a fresh one, and none, are as the API gave them", () => {
    expect(shownForecast(FORECAST, made + 30 * HOUR)).toBe(FORECAST);
    expect(shownForecast(null, made)).toBeNull();
  });

  test("an old one shows up to 6 hours after MET Norway made it", () => {
    const old = { ...FORECAST, stale: true };
    expect(shownForecast(old, made + HOUR)).toBe(old);
    expect(shownForecast(old, made + MAX_STALE_MS)).toBe(old);
    expect(shownForecast(old, made + MAX_STALE_MS + 1)).toBeNull();
  });

  test("an old one without its time is not shown", () => {
    expect(
      shownForecast({ ...FORECAST, stale: true, updated_at: null }, made),
    ).toBeNull();
  });
});
