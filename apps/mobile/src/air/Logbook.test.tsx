/**
 * The flight logbook (TASK-617 part A2, the user's answers and texts of
 * 2026-12-17): «Logbook» under «Your flights», this year and in total; its
 * page with the years, the wings and the takeoffs. Its switch is on here
 * only, as if turned on.
 */
import calendar from "@shaperoute/shared-types/fixtures/activity-calendar.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { ActivityCalendar, Gear, LatLon, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import type { Activity } from "../api/activities";
import { forgetMyGear } from "../gear/gearStore";
import { DrawingsContext, type DrawingsDoor } from "../social/drawingsDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { FlightPage } from "./FlightPage";
import { TOP_TAKEOFFS } from "./logbook";
import { forgetLogbook } from "./logbookData";
import { hoursText, partialLine, sumsLine } from "./LogbookSums";
import { viewOf } from "./useLogbook";

jest.mock("./logbookSwitch", () => ({ LOGBOOK_ON: true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const AVENA: LatLon = [46.0222, 11.7975];
const THIS_YEAR = new Date().getFullYear();

function north(from: LatLon, m: number): LatLon {
  return [from[0] + m / 111_195, from[1]];
}

function flight(i: number, over: Partial<Activity> = {}): Activity {
  return {
    id: `f${String(i).padStart(15, "0")}`,
    started_at: new Date(THIS_YEAR, 5, 1 + i, 10).toISOString(),
    place: "Feltre",
    shape: null,
    word: null,
    style: null,
    title: null,
    distance_m: 10_000,
    duration_s: 3600,
    score: null,
    fidelity: null,
    activity: "paragliding",
    route_preview: null,
    track_preview: [AVENA],
    ...over,
  };
}

const WING: Gear = {
  id: "w1",
  kind: "paraglider",
  brand: "Ozone",
  model: "Rush 6",
  retired: false,
  totals: { distance_m: 10_000, duration_s: 3600, activities: 1 },
  created_at: "2026-01-01T00:00:00Z",
};

const MONTH: ActivityCalendar = {
  ...(calendar as ActivityCalendar),
  sport: "paragliding",
};

function fakeApi(runs: Activity[], gear: Gear[] = [WING]) {
  return jest.fn(async (url: string) => {
    if (url.includes("/me/activities")) {
      return Response.json({ activities: runs, next: null, total: runs.length });
    }
    if (url.includes("/me/gear")) {
      return Response.json({ gear });
    }
    if (url.includes("/flying-sites")) {
      return Response.json({
        sites: [
          {
            id: 1,
            kind: "takeoff",
            lat: AVENA[0],
            lon: AVENA[1],
            name: "Monte Avena",
            ele_m: 1430,
            orientation: [],
            official: null,
            osm_url: "https://www.openstreetmap.org/node/1",
            away_m: null,
          },
        ],
        more: false,
        attribution: "© OpenStreetMap contributors",
      });
    }
    if (url.includes("/me/activity-calendar")) {
      return Response.json(MONTH);
    }
    if (url.includes("/me/flight-bests")) {
      return Response.json({
        highest: null,
        longest: null,
        farthest: null,
        fastest: null,
      });
    }
    throw new Error(`Not asked here: ${url}`);
  });
}

async function shown(fetchFn: jest.Mock, total: number) {
  await render(
    <FollowsContext.Provider
      value={
        {
          apiUrl: "http://api",
          account: {
            state: { status: "signedIn", session: session as Session },
            sessionEnded: () => {},
          },
          openProfile: () => {},
        } as unknown as FollowsDoor
      }
    >
      <ActivitiesContext.Provider
        value={{ open: jest.fn(), total } as unknown as ActivitiesDoor}
      >
        <DrawingsContext.Provider
          value={{ open: jest.fn() } as unknown as DrawingsDoor}
        >
          <FlightPage fetchFn={fetchFn} watch={async () => () => {}} />
        </DrawingsContext.Provider>
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>,
  );
  await act(async () => {});
}

beforeEach(() => {
  files.clear();
  forgetLogbook();
  forgetMyGear();
});

test("the card under «Your flights»: this year and in total", async () => {
  const runs = [
    flight(1),
    flight(2, { duration_s: 1800 }),
    flight(3, { activity: "running" }),
    flight(4, { started_at: "2024-07-01T10:00:00Z" }),
  ];
  await shown(fakeApi(runs), runs.length);
  expect(screen.getByTestId("logbook-card")).toBeOnTheScreen();
  expect(screen.getByText("Logbook")).toBeOnTheScreen();
  const year = screen.getByTestId("logbook-year", { includeHiddenElements: true });
  expect(year).toHaveTextContent(/This year.*2 flights.*1 h 30 min.*20\.0 km/);
  const total = screen.getByTestId("logbook-total", { includeHiddenElements: true });
  expect(total).toHaveTextContent(/In total.*3 flights.*2 h 30 min.*30\.0 km/);
  expect(screen.queryByTestId("logbook-partial")).toBeNull();
});

test("the page: years, wings with «No wing», takeoffs named after OpenStreetMap", async () => {
  const runs = [
    flight(1),
    flight(2, { started_at: "2024-07-01T10:00:00Z" }),
    flight(3, { track_preview: [north(AVENA, 5000)], place: "Arsiè" }),
  ];
  const fetchFn = fakeApi(runs);
  await shown(fetchFn, runs.length);
  expect(
    fetchFn.mock.calls.some((call) => String(call[0]).includes("/flying-sites")),
  ).toBe(false);
  await fireEvent.press(screen.getByTestId("logbook-card"));
  await act(async () => {});
  expect(screen.getByTestId("logbook-page")).toBeOnTheScreen();
  expect(screen.getByTestId(`logbook-year-${THIS_YEAR}`)).toHaveTextContent(
    `${THIS_YEAR}2 flights · 2 h 00 min · 20.0 km`,
  );
  expect(screen.getByTestId("logbook-year-2024")).toBeOnTheScreen();
  expect(screen.getByTestId("logbook-wing-w1")).toHaveTextContent(
    "Ozone Rush 61 flight · 1 h 00 min · 10.0 km",
  );
  expect(screen.getByTestId("logbook-no-wing")).toHaveTextContent(
    "No wing2 flights · 2 h 00 min · 20.0 km",
  );
  expect(
    screen.getByText(
      "Hours of a wing count every flight it is linked to in your gear.",
    ),
  ).toBeOnTheScreen();
  // Asked as the page opened, kept for the next time.
  expect(screen.getByTestId("logbook-takeoff-0")).toHaveTextContent(
    /^Monte Avena2 flights/,
  );
  expect(screen.getByTestId("logbook-takeoff-1")).toHaveTextContent(/^Arsiè1 flight/);
  await fireEvent.press(screen.getByTestId("logbook-close"));
  expect(screen.queryByTestId("logbook-page")).toBeNull();
});

test("the 10 takeoffs with most hours, then «Show all takeoffs»", async () => {
  const runs = Array.from({ length: TOP_TAKEOFFS + 2 }, (_, i) =>
    flight(i, { track_preview: [north(AVENA, 2000 * i)], duration_s: 600 + i }),
  );
  await shown(fakeApi(runs, []), runs.length);
  await fireEvent.press(screen.getByTestId("logbook-card"));
  await act(async () => {});
  expect(screen.queryByTestId(`logbook-takeoff-${TOP_TAKEOFFS}`)).toBeNull();
  // No wings in the gear: every flight is «No wing», shown alone.
  expect(screen.getByTestId("logbook-no-wing")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("logbook-all-takeoffs"));
  expect(screen.getByTestId(`logbook-takeoff-${TOP_TAKEOFFS + 1}`)).toBeOnTheScreen();
  expect(screen.queryByTestId("logbook-all-takeoffs")).toBeNull();
});

test("«Export CSV» shares the file; a failure says «Not available»", async () => {
  const runs = [flight(1)];
  const fetchFn = fakeApi(runs);
  await shown(fetchFn, runs.length);
  await fireEvent.press(screen.getByTestId("logbook-card"));
  await act(async () => {});
  fetchFn.mockImplementation(async (url: string) => {
    if (url.includes("/gear")) {
      throw new Error("offline");
    }
    return Response.json({});
  });
  await fireEvent.press(screen.getByTestId("logbook-export"));
  await act(async () => {});
  expect(screen.getByTestId("logbook-export-failed")).toHaveTextContent(
    "Not available",
  );
});

test("no flights yet: the card says so", async () => {
  await shown(fakeApi([flight(1, { activity: "running" })], []), 1);
  expect(screen.getByTestId("logbook-card")).toHaveTextContent(
    /Logbook.*No flights yet/,
  );
});

test("nothing while the flights cannot be read", async () => {
  const down = jest.fn(async () => {
    throw new Error("offline");
  });
  await shown(down, 1);
  expect(screen.queryByTestId("logbook-card")).toBeNull();
});

test("the words of the sums", () => {
  expect(hoursText(0)).toBe("0 h 00 min");
  expect(hoursText(1500)).toBe("25 min");
  expect(hoursText(67_200)).toBe("18 h 40 min");
  expect(sumsLine({ flights: 1, durationS: 3600, distanceM: 1609.344 }, "mi")).toBe(
    "1 flight · 1 h 00 min · 1.0 mi",
  );
  const store = {
    owner: "1",
    total: 6000,
    newestMs: null,
    read: 5000,
    partial: true,
    flights: [],
    sites: {},
  };
  const view = viewOf(store, null, Date.UTC(2026, 6, 1));
  expect(partialLine(view)).toBe("Partial: your first 5000 activities only");
  expect(view.wings).toBeNull();
  expect(partialLine({ partialOf: null })).toBeNull();
});
