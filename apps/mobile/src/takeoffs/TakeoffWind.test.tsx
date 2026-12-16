import { fireEvent, render, screen } from "@testing-library/react-native";

import { answers } from "../account/testing";
import type { HourWinds, Winds } from "../api/winds";
import {
  DAY_HOURS,
  forgetTakeoffWinds,
  runText,
  TAKEOFF_WIND_NOTICE,
  TAKEOFF_WIND_TITLE,
  TakeoffWind,
  windDays,
} from "./TakeoffWind";

const API = "http://api";
const PLACE: [number, number] = [46.0123, 11.2987];

// Local times, so the tests read the same in every time zone.
const at = (dayOffset: number, hour: number, minute = 0) =>
  new Date(2026, 11, 16 + dayOffset, hour, minute).getTime();
const NOW = at(0, 10, 20);

const row = (ms: number, speed = 5, from = 217): HourWinds => ({
  time: new Date(ms).toISOString(),
  winds: [
    { hpa: 850, speed_ms: null, from_deg: null },
    { hpa: 700, speed_ms: speed, from_deg: from },
    { hpa: 600, speed_ms: 7.5, from_deg: 230 },
    { hpa: 500, speed_ms: 12, from_deg: 250 },
  ],
});

/** Made-up winds in the form of GET /winds, a row at each of `hours`. */
const winds = (times: number[], run = new Date(at(0, 6)).toISOString()): Winds => ({
  source: "icon-d2",
  run,
  attribution: "DWD ICON-D2, CC BY 4.0",
  lat: 46.01,
  lon: 11.3,
  levels: [850, 700, 600, 500],
  hours: times.map((ms) => row(ms)),
});

// ICON-D2: every hour from now to tomorrow night.
const hourly = winds(Array.from({ length: 38 }, (_, i) => at(0, 10 + i)));
// ECMWF: every 3 hours, here at 10, 13, 16, 19… local time.
const threeHourly = winds(Array.from({ length: 16 }, (_, i) => at(0, 10 + 3 * i)));

beforeEach(() => {
  forgetTakeoffWinds();
});

const timesOf = (hours: HourWinds[]) => hours.map((h) => Date.parse(h.time));

test("today's hours still to come and tomorrow's, at 9, 12, 15 and 18", () => {
  expect(DAY_HOURS).toEqual([9, 12, 15, 18]);
  const days = windDays(hourly, NOW);
  expect(days.map((d) => d.day)).toEqual(["today", "tomorrow"]);
  // 9:00 is gone at 10:20.
  expect(timesOf(days[0].hours)).toEqual([at(0, 12), at(0, 15), at(0, 18)]);
  expect(timesOf(days[1].hours)).toEqual([at(1, 9), at(1, 12), at(1, 15), at(1, 18)]);
});

test("the hour now still counts: at 18:30 today's 18:00 shows, at 19:00 only tomorrow", () => {
  const evening = winds(Array.from({ length: 30 }, (_, i) => at(0, 18 + i)));
  expect(windDays(evening, at(0, 18, 30))[0].day).toBe("today");
  const later = winds(Array.from({ length: 30 }, (_, i) => at(0, 19 + i)));
  expect(windDays(later, at(0, 19)).map((d) => d.day)).toEqual(["tomorrow"]);
});

test("a model every 3 hours: the nearest row, with its own time", () => {
  const days = windDays(threeHourly, NOW);
  expect(timesOf(days[0].hours)).toEqual([at(0, 13), at(0, 16), at(0, 19)]);
  expect(timesOf(days[1].hours)).toEqual([at(1, 10), at(1, 13), at(1, 16), at(1, 19)]);
});

test("no row near an hour: that hour is left out, and a day without rows too", () => {
  expect(windDays(winds([at(0, 12)]), NOW)).toEqual([
    { day: "today", hours: [row(at(0, 12))] },
  ]);
  expect(windDays(winds([]), NOW)).toEqual([]);
});

test("the run's time: today, yesterday, or with its date (English clock)", () => {
  expect(runText(new Date(at(0, 6)).toISOString(), NOW)).toBe("6:00 AM");
  expect(runText(new Date(at(-1, 18)).toISOString(), NOW)).toBe("Yesterday 6:00 PM");
  expect(runText(new Date(at(-2, 12)).toISOString(), NOW)).toBe("2026-12-14 12:00 PM");
});

test("the card: title, the days, arrows and km/h, the run and the notice", async () => {
  const fetchFn = answers({ status: 200, body: hourly });
  await render(
    <TakeoffWind
      siteId={101}
      place={PLACE}
      baseUrl={API}
      fetchFn={fetchFn as jest.Mock}
      nowMs={NOW}
    />,
  );
  expect(await screen.findByTestId("takeoff-wind-today")).toBeTruthy();
  expect(screen.getByText(TAKEOFF_WIND_TITLE)).toBeTruthy();
  expect(screen.getByText("Today")).toBeTruthy();
  expect(screen.getByText("Tomorrow")).toBeTruthy();
  expect(screen.getAllByTestId("takeoff-wind-hour")).toHaveLength(7);
  // 5 m/s from 217°: 18 km/h, an arrow turned to where it comes from.
  expect(screen.getAllByLabelText("217° 18")).toHaveLength(7);
  expect(screen.getAllByText("–").length).toBeGreaterThan(0);
  expect(screen.getByText("km/h")).toBeTruthy();
  expect(screen.getByTestId("takeoff-wind-run").props.children).toBe(
    "DWD ICON-D2, CC BY 4.0 · run of 6:00 AM",
  );
  expect(screen.getByTestId("takeoff-wind-notice").props.children).toBe(
    TAKEOFF_WIND_NOTICE,
  );
  // The takeoff's point, rounded to about a kilometre, as in «Ready to fly».
  expect(fetchFn.mock.calls[0][0]).toBe(`${API}/winds?lat=46.01&lon=11.30`);
});

test("no word that judges the conditions", async () => {
  const fetchFn = answers({ status: 200, body: hourly });
  await render(
    <TakeoffWind
      siteId={101}
      place={PLACE}
      baseUrl={API}
      fetchFn={fetchFn as jest.Mock}
      nowMs={NOW}
    />,
  );
  await screen.findByTestId("takeoff-wind-today");
  const words = [TAKEOFF_WIND_TITLE, TAKEOFF_WIND_NOTICE].join(" ").toLowerCase();
  for (const judging of ["flyable", "safe", "good", "bad", "danger", "ok"]) {
    expect(words).not.toMatch(new RegExp(`\\b${judging}\\b`));
  }
});

test("the same takeoff in the same hour is asked once", async () => {
  const fetchFn = answers({ status: 200, body: hourly });
  const card = () => (
    <TakeoffWind
      siteId={101}
      place={PLACE}
      baseUrl={API}
      fetchFn={fetchFn as jest.Mock}
      nowMs={NOW}
    />
  );
  const first = await render(card());
  await screen.findByTestId("takeoff-wind-today");
  await first.unmount();
  await render(card());
  expect(await screen.findByTestId("takeoff-wind-today")).toBeTruthy();
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("without winds (503): «Not available» and «Try again»", async () => {
  const fetchFn = answers({ status: 503 }, { status: 200, body: hourly });
  await render(
    <TakeoffWind
      siteId={101}
      place={PLACE}
      baseUrl={API}
      fetchFn={fetchFn as jest.Mock}
      nowMs={NOW}
    />,
  );
  expect(await screen.findByText("Not available")).toBeTruthy();
  expect(screen.queryByTestId("takeoff-wind-notice")).toBeNull();
  await fireEvent.press(screen.getByTestId("takeoff-wind-retry"));
  expect(await screen.findByTestId("takeoff-wind-today")).toBeTruthy();
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

test("no network: «Not available», nothing thrown", async () => {
  const fetchFn = answers(new Error("offline"));
  await render(
    <TakeoffWind
      siteId={101}
      place={PLACE}
      baseUrl={API}
      fetchFn={fetchFn as jest.Mock}
      nowMs={NOW}
    />,
  );
  expect(await screen.findByTestId("takeoff-wind-retry")).toBeTruthy();
});
