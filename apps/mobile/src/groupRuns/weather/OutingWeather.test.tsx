/**
 * The weather of a group outing (TASK-616 part B, ADR-0477): the card in
 * the 48 hours before the start, the line before them, nothing from the
 * start, without a forecast or with an error; asked again when the app
 * comes back to the front, never at intervals. Off, nothing is asked.
 */
import outing from "@shaperoute/shared-types/fixtures/group-outing.json";
import answer from "@shaperoute/shared-types/fixtures/outing-weather.json";
import type { GroupOutingDetail, OutingForecast } from "@shaperoute/shared-types";
import { act, render, screen } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import { answers } from "../../account/testing";
import { timeOfDay } from "../../units/timeOfDay";
import { appUnits } from "../../units/units";
import { forecastLines, OutingWeather } from "./OutingWeather";

const mockOn = { value: true };
jest.mock("./outingWeatherOn", () => ({
  get OUTING_WEATHER_ON() {
    return mockOn.value;
  },
}));

const HOUR = 60 * 60 * 1000;
const NOW = Date.parse("2026-12-26T15:00:00Z");
const FORECAST = answer.weather as OutingForecast;

/** The fixture's outing, starting `hours` after NOW. */
function outingIn(
  hours: number,
  status: GroupOutingDetail["status"] = "upcoming",
): GroupOutingDetail {
  return {
    ...(outing as unknown as GroupOutingDetail),
    status,
    starts_at: new Date(NOW + hours * HOUR).toISOString(),
  };
}

let listeners: ((next: AppStateStatus) => void)[] = [];
function goTo(next: AppStateStatus) {
  return act(async () => listeners.forEach((listener) => listener(next)));
}

beforeEach(() => {
  mockOn.value = true;
  listeners = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    listeners.push(listener as (next: AppStateStatus) => void);
    return {
      remove: () => {
        listeners = listeners.filter((other) => other !== listener);
      },
    } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => jest.restoreAllMocks());

async function shown(run: GroupOutingDetail, fetchFn: jest.Mock, now = NOW) {
  await render(
    <OutingWeather
      run={run}
      apiUrl="http://api"
      token="the-token"
      fetchFn={fetchFn as unknown as typeof fetch}
      apiKey={null}
      now={() => now}
    />,
  );
  // Whatever was asked has answered.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const weatherCalls = (fetchFn: jest.Mock) =>
  fetchFn.mock.calls.filter(([url]) => String(url).endsWith("/weather"));

test("off, nothing shows and nothing is asked", async () => {
  mockOn.value = false;
  const fetchFn = answers({ status: 200, body: answer });
  await shown(outingIn(3), fetchFn);
  expect(screen.queryByTestId("outing-weather")).toBeNull();
  expect(screen.queryByTestId("outing-weather-early")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("in the 48 hours: the card, with its hour and its source", async () => {
  const run = outingIn(3);
  const fetchFn = answers({ status: 200, body: answer });
  await shown(run, fetchFn);
  const lines = forecastLines(FORECAST, appUnits());
  expect(await screen.findByTestId("outing-weather")).toBeTruthy();
  expect(screen.getByText("Weather at the meeting point")).toBeTruthy();
  expect(screen.getByText(lines.temperature)).toBeTruthy();
  expect(screen.getByText(lines.hour)).toBeTruthy();
  expect(screen.getByText(lines.details as string)).toBeTruthy();
  expect(screen.getByText(lines.source)).toBeTruthy();
  expect(screen.getByTestId("outing-weather").props.accessibilityLabel).toBe(
    lines.label,
  );
  expect(screen.queryByTestId("outing-weather-stale")).toBeNull();
  expect(weatherCalls(fetchFn)).toHaveLength(1);
  expect(weatherCalls(fetchFn)[0][0]).toBe(`http://api/group-runs/${run.id}/weather`);
});

test("more than 48 hours before: the line, and nothing asked", async () => {
  const fetchFn = answers();
  await shown(outingIn(49), fetchFn);
  expect(screen.getByText("The forecast shows from 48 hours before.")).toBeTruthy();
  expect(screen.queryByTestId("outing-weather")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test.each<[string, GroupOutingDetail]>([
  ["started", outingIn(3, "started")],
  ["over", outingIn(-3, "over")],
  ["cancelled", outingIn(3, "cancelled")],
  ["past its start", outingIn(-1)],
])("%s: nothing, and nothing asked", async (_case, run) => {
  const fetchFn = answers();
  await shown(run, fetchFn);
  expect(screen.queryByTestId("outing-weather")).toBeNull();
  expect(screen.queryByTestId("outing-weather-early")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("without a forecast, with an error or no network: no card, no error", async () => {
  for (const fetchFn of [
    answers({ status: 200, body: { ...answer, weather: null } }),
    answers({ status: 500, body: { error: { code: "internal", message: "…" } } }),
    answers({ status: 404 }),
    answers(new TypeError("Network request failed")),
  ]) {
    await shown(outingIn(3), fetchFn);
    expect(screen.queryByTestId("outing-weather")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(weatherCalls(fetchFn)).toHaveLength(1);
  }
});

test("an old forecast says so, up to 6 hours after MET Norway made it", async () => {
  const made = Date.parse(FORECAST.updated_at as string);
  const old = { ...answer, weather: { ...FORECAST, stale: true } };
  await shown(outingIn(3), answers({ status: 200, body: old }), made + 2 * HOUR);
  expect(await screen.findByTestId("outing-weather")).toBeTruthy();
  expect(screen.getByText("Older forecast: MET Norway is not answering.")).toBeTruthy();

  await shown(outingIn(3), answers({ status: 200, body: old }), made + 7 * HOUR);
  expect(screen.queryByTestId("outing-weather")).toBeNull();
});

test("back in front the app asks again; in the background it does not", async () => {
  const fetchFn = answers(
    { status: 200, body: answer },
    { status: 200, body: { ...answer, weather: null } },
  );
  await shown(outingIn(3), fetchFn);
  expect(await screen.findByTestId("outing-weather")).toBeTruthy();
  await goTo("background");
  expect(weatherCalls(fetchFn)).toHaveLength(1);
  await goTo("active");
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(weatherCalls(fetchFn)).toHaveLength(2);
  // The new answer has no forecast: the card goes.
  expect(screen.queryByTestId("outing-weather")).toBeNull();
});

describe("what the card writes", () => {
  test("in kilometres: °C, km/h and mm", () => {
    expect(forecastLines(FORECAST, "km")).toEqual({
      temperature: "3°",
      hour: `Forecast for ${timeOfDay(Date.parse(FORECAST.at))}`,
      details: "Wind 12 km/h · Rain 0.4 mm",
      source: `MET Norway · updated ${timeOfDay(Date.parse(FORECAST.updated_at as string))}`,
      label: `Weather at the meeting point at ${timeOfDay(Date.parse(FORECAST.at))}: 3°, wind 12 km/h, rain 0.4 mm`,
    });
  });

  test("in miles: °F, mph and inches", () => {
    const lines = forecastLines(FORECAST, "mi");
    expect(lines.temperature).toBe("38°");
    expect(lines.details).toBe("Wind 8 mph · Rain 0.02 in");
  });

  test("no rain says so; below zero has its sign", () => {
    const dry = forecastLines(
      { ...FORECAST, temperature_c: -4.4, precipitation_mm: 0 },
      "km",
    );
    expect(dry.temperature).toBe("−4°");
    expect(dry.details).toBe("Wind 12 km/h · No rain");
    expect(dry.label).toContain("rain 0 mm");
  });

  test("what MET Norway did not give is left out", () => {
    const bare = forecastLines(
      { ...FORECAST, wind_ms: null, precipitation_mm: null, updated_at: null },
      "km",
    );
    expect(bare.details).toBeNull();
    expect(bare.source).toBe("MET Norway");
    expect(bare.label).toBe(`Weather at the meeting point, ${bare.hour}, 3°`);
  });

  test("never a word on whether to go", () => {
    const text = JSON.stringify(forecastLines(FORECAST, "km")).toLowerCase();
    for (const word of ["good", "bad", "go out", "should"]) {
      expect(text).not.toContain(word);
    }
  });
});
