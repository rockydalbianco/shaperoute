/**
 * «Today» of the paragliding mode (TASK-526 part C, the sketch the user
 * approved on 2026-11-29): «Record your flight», «Ready to fly», «Last
 * flight», «Your flights», «Your best flights»; no «Takeoffs» row, which is
 * a tab of the mode.
 */
import calendar from "@shaperoute/shared-types/fixtures/activity-calendar.json";
import type { ActivityCalendar } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import type { WatchAccuracy } from "../air/useGpsAccuracy";
import { FlightToday } from "./FlightToday";
import { Doors } from "./testing";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

jest.mock("expo-file-system", () => {
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return false;
    }
    create(): void {}
    write(): void {}
    textSync(): string {
      return "";
    }
    delete(): void {}
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

const base = calendar as ActivityCalendar;
const flight = {
  ...base.days[0].activities[0],
  activity: "paragliding" as const,
  title: null,
};
const trend = (counts: Record<string, number>) =>
  base.trend.map((month) => ({ ...month, count: counts[month.month] ?? 0 }));
const NOVEMBER: ActivityCalendar = {
  ...base,
  sport: "paragliding",
  count: 2,
  distance_m: 30_000,
  duration_s: 9_000,
  days: [
    { day: 8, activities: [{ ...flight, id: "7c2e91a4b05d3f68" }] },
    {
      day: 22,
      activities: [
        {
          ...flight,
          id: "e5d0a83f19c7b246",
          started_at: "2026-11-22T10:40:00Z",
          duration_s: 4_320,
          distance_m: 34_000,
          place: "Monte Cucco",
        },
      ],
    },
  ],
  trend: trend({ "2026-11": 2 }),
};
const EMPTY_NOVEMBER: ActivityCalendar = {
  ...NOVEMBER,
  count: 0,
  distance_m: 0,
  duration_s: 0,
  days: [],
  trend: trend({ "2026-08": 1 }),
};
const AUGUST: ActivityCalendar = {
  ...NOVEMBER,
  month: "2026-08",
  count: 1,
  days: [
    {
      day: 15,
      activities: [
        {
          ...flight,
          id: "0a1b2c3d4e5f6071",
          started_at: "2026-08-15T09:00:00Z",
          duration_s: 1_800,
          distance_m: 8_000,
          place: "Bassano",
        },
      ],
    },
  ],
};
const NONE = { highest: null, longest: null, farthest: null, fastest: null };

/** The API by its path: the calendar of the month asked, and the bests. */
function api(months: Record<string, ActivityCalendar>, current = "2026-11") {
  return jest.fn(async (url: string) => {
    if (url.includes("/me/flight-bests")) {
      return Response.json(NONE, { status: 200 });
    }
    if (url.includes("/me/activity-calendar")) {
      const asked = new URL(url).searchParams.get("month") ?? current;
      return Response.json(months[asked], { status: 200 });
    }
    throw new Error(`Not asked here: ${url}`);
  });
}

const gps: WatchAccuracy = async (onAccuracy) => {
  onAccuracy(4);
  return () => {};
};

async function shown(
  fetchFn: jest.Mock,
  { signedIn = true, onRecord = jest.fn(), open = jest.fn() } = {},
) {
  await render(
    <Doors signedIn={signedIn} open={open}>
      <FlightToday onRecord={onRecord} fetchFn={fetchFn} watch={gps} />
    </Doors>,
  );
  await act(async () => {});
}

test("«Record your flight» starts the recording", async () => {
  const onRecord = jest.fn();
  await shown(api({ "2026-11": NOVEMBER }), { onRecord });
  expect(screen.getByRole("header", { name: "Today" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Record your flight" }));
  expect(onRecord).toHaveBeenCalledTimes(1);
});

test("ready to fly, the last flight, the month; no «Takeoffs» row", async () => {
  await shown(api({ "2026-11": NOVEMBER }));
  expect(screen.getByText("Ready to fly")).toBeOnTheScreen();
  expect(screen.getByText("Last flight")).toBeOnTheScreen();
  expect(screen.getByText("Sun 22 Nov 2026")).toBeOnTheScreen();
  expect(screen.getByTestId("last-flight-line")).toHaveTextContent(
    "1:12:00 · 34.00 km · Monte Cucco",
  );
  expect(screen.getByTestId("flights-month")).toBeOnTheScreen();
  expect(screen.queryByTestId("takeoffs-button")).toBeNull();
});

test("a touch on the last flight opens it", async () => {
  const open = jest.fn();
  await shown(api({ "2026-11": NOVEMBER }), { open });
  await fireEvent.press(screen.getByTestId("last-flight"));
  expect(open).toHaveBeenCalledWith({ id: "e5d0a83f19c7b246" });
});

test("none this month: the last flight of the most recent month with one", async () => {
  const fetchFn = api({ "2026-11": EMPTY_NOVEMBER, "2026-08": AUGUST });
  await shown(fetchFn);
  await act(async () => {});
  const asked = fetchFn.mock.calls.map((call) => String(call[0]));
  expect(asked.some((url) => url.includes("month=2026-08"))).toBe(true);
  expect(screen.getByTestId("last-flight-line")).toHaveTextContent(
    "30:00 · 8.00 km · Bassano",
  );
});

test("no flight in the year: no card, nothing more asked", async () => {
  const fetchFn = api({ "2026-11": { ...EMPTY_NOVEMBER, trend: trend({}) } });
  await shown(fetchFn);
  expect(screen.queryByTestId("last-flight")).toBeNull();
  const asked = fetchFn.mock.calls.map((call) => String(call[0]));
  expect(asked.filter((url) => url.includes("/me/activity-calendar"))).toHaveLength(1);
});

test("signed out: the button and the GPS, nothing asked", async () => {
  const fetchFn = api({ "2026-11": NOVEMBER });
  await shown(fetchFn, { signedIn: false });
  expect(screen.getByRole("button", { name: "Record your flight" })).toBeOnTheScreen();
  expect(screen.queryByTestId("last-flight")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("a button touched with the keyboard up is pressed, not only the keyboard closed (TASK-628)", async () => {
  await shown(api({ "2026-11": NOVEMBER }));
  expect(screen.getByTestId("flight-today").props.keyboardShouldPersistTaps).toBe(
    "handled",
  );
});
