import { FREE_ROUTE } from "../navigation/freeRun";
import { clearRun, saveRun, type SavedRun } from "../navigation/trackStore";
import { airLegsOf } from "../air/flightLegs";
import { snowLiftsOf } from "../activities/snowLifts";
import { loadSport, saveSport } from "../settings/sport";
import { keepGoneSport } from "./goneSport";
import { freeSportNow, goesOnAs, routeEndsAs } from "./goingOn";

jest.mock("./routesOnly", () => ({ ROUTES_ONLY: true }));
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const UPDATED = Date.UTC(2026, 11, 28, 9);
const MIN = 60_000;

/** A recording without a route, its fixes `minutes` from the update. */
function recorded(status: SavedRun["status"], ...minutes: number[]): SavedRun {
  return {
    version: 1,
    route: FREE_ROUTE,
    status,
    track: {
      fixes: minutes.map((m, i) => ({
        point: [46 + i / 1000, 11],
        timeMs: UPDATED + m * MIN,
        accuracyM: 5,
      })),
      distanceM: 100,
      pauses: [],
    },
  } as unknown as SavedRun;
}

beforeEach(() => {
  clearRun();
  saveSport("run");
  keepGoneSport("tennis", UPDATED);
});

test("a match opened again by the update goes on, and stops, as a match", () => {
  saveRun(recorded("running", -40, -20, -1));
  expect(goesOnAs(UPDATED + MIN)).toBe("tennis");
  expect(freeSportNow(UPDATED + MIN)).toBe("tennis");
  // Still itself at «Stop», with fixes of after the update.
  saveRun(recorded("running", -40, -1, 10, 30));
  expect(freeSportNow(UPDATED + 31 * MIN)).toBe("tennis");
});

test("a start taken back before the update gives its sport to no new run", () => {
  // One fix alone is not gone on with: the next recording is a new one.
  saveRun(recorded("stopped" as SavedRun["status"], -5));
  expect(goesOnAs(UPDATED + MIN)).toBeUndefined();
  expect(freeSportNow(UPDATED + MIN)).toBe("running");
  expect(loadSport()).toBe("run");
});

test("a run begun after the update is a run", () => {
  saveRun(recorded("running", 5, 10));
  expect(freeSportNow(UPDATED + 11 * MIN)).toBe("running");
});

test("a run is asked for no lifts nor flight, whatever is in «Settings»", () => {
  expect(snowLiftsOf(recorded("running", 5, 10), "run")).toBeNull();
  expect(airLegsOf(recorded("running", 5, 10), "run")).toBeNull();
});

test("a route ends as what it was followed with, whatever «Settings» has", () => {
  saveSport("bike");
  const route: SavedRun["route"] = [
    [46, 11],
    [46.002, 11],
  ];
  // The file of a run's route says no activity.
  const run = { ...recorded("stopped" as SavedRun["status"], 5, 10), route };
  expect(routeEndsAs(run)).toBe("running");
  expect(routeEndsAs({ ...run, activity: "paddling" })).toBe("paddling");
  // Begun before the update, with a sport gone.
  keepGoneSport("hike", UPDATED);
  const before = { ...recorded("stopped" as SavedRun["status"], -10, -5), route };
  expect(routeEndsAs(before)).toBe("hiking");
});
