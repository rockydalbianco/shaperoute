import {
  appleHealthRoutes,
  HEALTH_ROUTES_ON,
  healthRoutes,
  isMuw,
  type KitRouteLocation,
  type KitRouteWorkout,
  MOST_KEPT,
  MOST_PAGES,
  MOST_WORKOUTS,
  MUW_BUNDLE,
  ROUTE_READ_TYPES,
  routePoints,
  type RouteKitModule,
  sportOfWorkout,
  WORKOUTS_PAGE,
} from "./workoutRoutes";

// «From Apple Health» (TASK-598 part A, ex TASK-312 D): the workouts of other
// apps and their routes, read on the phone.

const NOT_LOADED = () => {
  throw new Error("the health library must not be loaded without its native code");
};

jest.mock("@kingstinct/react-native-healthkit", () => {
  throw new Error("the health library must not be loaded without its native code");
});

const START = new Date(Date.UTC(2026, 11, 6, 7, 0));
const END = new Date(Date.UTC(2026, 11, 6, 7, 40));

function at(seconds: number, lat: number, lon: number, accuracy = 5): KitRouteLocation {
  return {
    latitude: lat,
    longitude: lon,
    altitude: 450,
    horizontalAccuracy: accuracy,
    date: new Date(START.getTime() + seconds * 1000),
  };
}

function workout(
  uuid: string,
  bundleIdentifier: string,
  routes: readonly { readonly locations: readonly KitRouteLocation[] }[],
  workoutActivityType = 37,
): KitRouteWorkout & { getWorkoutRoutes: jest.Mock } {
  return {
    uuid,
    workoutActivityType,
    startDate: START,
    endDate: END,
    totalDistance: { unit: "km", quantity: 8.2 },
    sourceRevision: { source: { name: "COROS", bundleIdentifier } },
    getWorkoutRoutes: jest.fn(async () => routes),
  };
}

const RUN_ROUTE = [
  {
    locations: [at(0, 46.01, 11.3), at(10, 46.0101, 11.3002), at(20, 46.0102, 11.3004)],
  },
];

function kit(workouts: readonly KitRouteWorkout[]) {
  const module = {
    isHealthDataAvailable: jest.fn(() => true),
    requestAuthorization: jest.fn(async () => true),
    queryWorkoutSamples: jest.fn(async () => workouts),
  };
  return module as typeof module & RouteKitModule;
}

test("the switch is on; without the library's native code (the tests, Expo Go) there is no reader, and the library is never loaded", () => {
  expect(HEALTH_ROUTES_ON).toBe(true);
  expect(healthRoutes()).toBeNull();
});

// The loader, switched on, on the phones it meets (TASK-598 part A, the
// switch-on): a fresh copy of the module each time, as its reader is kept
// once made.

type Phone = {
  os: "ios" | "android";
  /** Whether the build has the native code of Nitro modules. */
  nitro: boolean;
  /** What the library gives; none: it must not be loaded. */
  library?: RouteKitModule;
};

function loaderOn(phone: Phone): {
  healthRoutes: () => ReturnType<typeof healthRoutes>;
  required: jest.Mock;
} {
  const required = jest.fn(() => phone.library ?? NOT_LOADED());
  let fresh: typeof import("./workoutRoutes") | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const native = require("react-native") as typeof import("react-native");
    (native.Platform as { OS: string }).OS = phone.os;
    jest
      .spyOn(native.TurboModuleRegistry, "get")
      .mockImplementation((name: string) =>
        name === "NitroModules" && phone.nitro ? ({} as never) : null,
      );
    jest.doMock("@kingstinct/react-native-healthkit", required);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    fresh = require("./workoutRoutes") as typeof import("./workoutRoutes");
    // The first call, which loads the library, inside the fresh modules:
    // the reader is kept, and later calls give it back.
    fresh.healthRoutes();
  });
  if (fresh === undefined) {
    throw new Error("the module did not load");
  }
  return { healthRoutes: fresh.healthRoutes, required };
}

afterEach(() => {
  jest.doMock("@kingstinct/react-native-healthkit", NOT_LOADED);
});

test("on Android (part D) there is no reader: no «From Apple Health», the library never loaded", () => {
  const { healthRoutes: reader, required } = loaderOn({
    os: "android",
    nitro: true,
    library: kit([]),
  });
  expect(reader()).toBeNull();
  expect(required).not.toHaveBeenCalled();
});

test("on an iPhone without the library's native code there is no reader", () => {
  const { healthRoutes: reader, required } = loaderOn({ os: "ios", nitro: false });
  expect(reader()).toBeNull();
  expect(required).not.toHaveBeenCalled();
});

test("where Apple Health is not there (an iPad) there is no reader", () => {
  const library = kit([]);
  library.isHealthDataAvailable.mockReturnValue(false);
  const { healthRoutes: reader } = loaderOn({ os: "ios", nitro: true, library });
  expect(reader()).toBeNull();
  expect(library.isHealthDataAvailable).toHaveBeenCalled();
});

test("on an iPhone with Apple Health, a refused permission reads as no workouts", async () => {
  // Apple Health never says it was refused: the workouts are just not there.
  const library = kit([]);
  library.requestAuthorization.mockResolvedValue(false);
  const { healthRoutes: reader } = loaderOn({ os: "ios", nitro: true, library });
  const routes = reader();
  expect(routes).not.toBeNull();
  await routes?.ask();
  expect(library.requestAuthorization).toHaveBeenCalledTimes(1);
  await expect(routes?.workouts(START.getTime())).resolves.toEqual([]);
  // One reader for the whole app.
  expect(reader()).toBe(routes);
});

test("it asks to read the workouts and their routes, and nothing else", async () => {
  const phone = kit([]);
  await appleHealthRoutes(phone).ask();
  expect(phone.requestAuthorization).toHaveBeenCalledWith({
    toRead: ["HKWorkoutTypeIdentifier", "HKWorkoutRouteTypeIdentifier"],
  });
  expect(ROUTE_READ_TYPES).toHaveLength(2);
});

test("Apple's sports become MuW's sports with a track, the others none", () => {
  expect(sportOfWorkout(37)).toBe("running");
  expect(sportOfWorkout(13)).toBe("cycling");
  expect(sportOfWorkout(52)).toBe("walking");
  expect(sportOfWorkout(24)).toBe("hiking");
  expect(sportOfWorkout(31)).toBe("paddling");
  expect(sportOfWorkout(71)).toBe("wheelchair");
  // Strength training, yoga: no track to draw.
  expect(sportOfWorkout(50)).toBeNull();
  expect(sportOfWorkout(57)).toBeNull();
});

test("what MuW wrote, from the phone or the watch, is MuW's", () => {
  expect(isMuw("com.lppl1316.sgrava")).toBe(true);
  expect(isMuw("com.lppl1316.sgrava.watchkitapp")).toBe(true);
  expect(isMuw("com.lppl1316.sgravatar")).toBe(false);
  expect(isMuw("com.coros.coros")).toBe(false);
  expect(isMuw(null)).toBe(false);
});

test("the route's pieces become a file's points in time order, without a fix none", () => {
  const points = routePoints([
    { locations: [at(20, 46.02, 11.3), at(30, 46.03, 11.3, -1)] },
    { locations: [at(0, 46.0, 11.3), at(10, 0, 0)] },
  ]);
  expect(points.map((p) => p.timeMs! - START.getTime())).toEqual([
    0, 10_000, 20_000, 30_000,
  ]);
  expect(points.map((p) => p.point)).toEqual([[46.0, 11.3], null, [46.02, 11.3], null]);
});

test("the list leaves out MuW's own and says which have a route", async () => {
  const phone = kit([
    workout("muw", "com.lppl1316.sgrava", RUN_ROUTE),
    workout("coros", "com.coros.coros", RUN_ROUTE),
    workout("garmin", "com.garmin.connect.mobile", [], 13),
  ]);
  const shown = await appleHealthRoutes(phone).workouts(END.getTime());
  expect(shown).toEqual([
    {
      id: "coros",
      startMs: START.getTime(),
      endMs: END.getTime(),
      metres: 8200,
      sourceName: "COROS",
      sport: "running",
      hasRoute: true,
    },
    {
      id: "garmin",
      startMs: START.getTime(),
      endMs: END.getTime(),
      metres: 8200,
      sourceName: "COROS",
      sport: "cycling",
      hasRoute: false,
    },
  ]);
  expect(phone.queryWorkoutSamples).toHaveBeenCalledWith(
    expect.objectContaining({ ascending: false, limit: MOST_WORKOUTS * 2 }),
  );
});

test("a route that cannot be read is no route", async () => {
  const broken = workout("broken", "com.suunto", RUN_ROUTE);
  broken.getWorkoutRoutes.mockRejectedValue(new Error("denied"));
  const reader = appleHealthRoutes(kit([broken]));
  const [shown] = await reader.workouts(END.getTime());
  expect(shown.hasRoute).toBe(false);
  expect(await reader.track("broken")).toBeNull();
});

test("at most MOST_WORKOUTS are shown", async () => {
  const many = Array.from({ length: MOST_WORKOUTS + 5 }, (_, i) =>
    workout(`w${i}`, "com.coros.coros", RUN_ROUTE),
  );
  const shown = await appleHealthRoutes(kit(many)).workouts(END.getTime());
  expect(shown).toHaveLength(MOST_WORKOUTS);
});

test("the track of a listed workout is its route with its sport", async () => {
  const reader = appleHealthRoutes(
    kit([workout("coros", "com.coros.coros", RUN_ROUTE)]),
  );
  expect(await reader.track("coros")).toBeNull();
  await reader.workouts(END.getTime());
  const track = await reader.track("coros");
  expect(track?.sport).toBe("running");
  expect(track?.points).toHaveLength(3);
  expect(track?.points[0]).toEqual({ point: [46.01, 11.3], timeMs: START.getTime() });
  expect(await reader.track("unknown")).toBeNull();
});

// TASK-598 part F (the scan of 2026-12-10): paging past MuW's own, the
// listing from a date for the Feed's card, the route read once, and a list
// that still opens what it shows after another listing.

const HOUR = 60 * 60 * 1000;

/** A workout `hoursAgo` before END, of `bundle`. */
function workoutAt(uuid: string, bundle: string, hoursAgo: number) {
  const found = workout(uuid, bundle, RUN_ROUTE);
  const start = new Date(END.getTime() - hoursAgo * HOUR);
  return { ...found, startDate: start, endDate: new Date(start.getTime() + HOUR / 2) };
}

/** Apple Health as it answers: the workouts within the dates, the latest
 * first, at most `limit`. */
function pagedKit(workouts: readonly ReturnType<typeof workoutAt>[]) {
  const phone = kit([]);
  // The fake of `kit` takes no filter: this one does.
  (phone.queryWorkoutSamples as jest.Mock).mockImplementation(
    async ({ filter, limit }: Parameters<RouteKitModule["queryWorkoutSamples"]>[0]) =>
      workouts
        .filter(
          (w) =>
            w.startDate.getTime() <= filter.date.endDate.getTime() &&
            w.endDate.getTime() >= filter.date.startDate.getTime(),
        )
        .sort((a, b) => b.startDate.getTime() - a.startDate.getTime())
        .slice(0, limit),
  );
  return phone;
}

test("past many workouts of MuW's own, a COROS' further back is still listed", async () => {
  const muw = Array.from({ length: WORKOUTS_PAGE + 10 }, (_, i) =>
    workoutAt(`muw${i}`, MUW_BUNDLE, i + 1),
  );
  const coros = workoutAt("coros", "com.coros.coros", WORKOUTS_PAGE + 20);
  const phone = pagedKit([...muw, coros]);
  const shown = await appleHealthRoutes(phone).workouts(END.getTime());
  expect(shown.map((w) => w.id)).toEqual(["coros"]);
  expect(phone.queryWorkoutSamples.mock.calls.length).toBeLessThanOrEqual(MOST_PAGES);
});

test("the listing stops after MOST_PAGES questions", async () => {
  const muw = Array.from({ length: WORKOUTS_PAGE * (MOST_PAGES + 1) }, (_, i) =>
    workoutAt(`muw${i}`, MUW_BUNDLE, i + 1),
  );
  const phone = pagedKit(muw);
  expect(await appleHealthRoutes(phone).workouts(END.getTime())).toEqual([]);
  expect(phone.queryWorkoutSamples).toHaveBeenCalledTimes(MOST_PAGES);
});

test("from a date, only the workouts after it are read, routes and all", async () => {
  const fresh = workoutAt("fresh", "com.coros.coros", 1);
  const old = workoutAt("old", "com.coros.coros", 48);
  const phone = pagedKit([fresh, old]);
  const shown = await appleHealthRoutes(phone).workouts(
    END.getTime(),
    END.getTime() - 24 * HOUR,
  );
  expect(shown.map((w) => w.id)).toEqual(["fresh"]);
  expect(old.getWorkoutRoutes).not.toHaveBeenCalled();
});

test("a route is read once: opening a listed workout reads nothing again", async () => {
  const coros = workoutAt("coros", "com.coros.coros", 1);
  const reader = appleHealthRoutes(pagedKit([coros]));
  await reader.workouts(END.getTime());
  expect(await reader.track("coros")).not.toBeNull();
  expect(coros.getWorkoutRoutes).toHaveBeenCalledTimes(1);
});

test("another listing (the Feed's card) does not empty what a list on the screen opens", async () => {
  const coros = workoutAt("coros", "com.coros.coros", 30);
  const reader = appleHealthRoutes(pagedKit([coros]));
  await reader.workouts(END.getTime());
  // The card looks from a later date, and finds nothing.
  expect(await reader.workouts(END.getTime(), END.getTime() - HOUR)).toEqual([]);
  expect(await reader.track("coros")).not.toBeNull();
});

// The review of #2270 (S3, S4): a route read once while the app is open,
// across listings; one with no route yet read again.

test("a later listing reuses the route read before: Apple Health reads it once", async () => {
  const coros = workoutAt("coros", "com.coros.coros", 1);
  const reader = appleHealthRoutes(pagedKit([coros]));
  await reader.workouts(END.getTime());
  await reader.workouts(END.getTime(), END.getTime() - 2 * HOUR);
  expect(coros.getWorkoutRoutes).toHaveBeenCalledTimes(1);
});

test("a workout with no route yet is read again: the watch may write it later", async () => {
  const coros = workoutAt("coros", "com.coros.coros", 1);
  coros.getWorkoutRoutes.mockResolvedValueOnce([]);
  const reader = appleHealthRoutes(pagedKit([coros]));
  const [first] = await reader.workouts(END.getTime());
  expect(first.hasRoute).toBe(false);
  const [again] = await reader.workouts(END.getTime());
  expect(again.hasRoute).toBe(true);
  expect(coros.getWorkoutRoutes).toHaveBeenCalledTimes(2);
});

test(`at most MOST_KEPT (${MOST_KEPT}) tracks are kept: the first kept go first`, async () => {
  const phone = Array.from({ length: MOST_WORKOUTS }, (_, i) =>
    workoutAt(`old${i}`, "com.coros.coros", 100 + i),
  );
  const reader = appleHealthRoutes(pagedKit(phone));
  await reader.workouts(END.getTime());
  // Later workouts, listed from a date as the Feed's card lists them.
  const extra = MOST_KEPT - MOST_WORKOUTS + 5;
  for (let i = 0; i < extra; i += 1) {
    phone.push(workoutAt(`new${i}`, "com.coros.coros", 1 + i / 10));
  }
  await reader.workouts(END.getTime(), END.getTime() - 50 * HOUR);
  // old0 was kept first: it went, with four more.
  expect(await reader.track("old0")).toBeNull();
  expect(await reader.track("old4")).toBeNull();
  expect(await reader.track("old5")).not.toBeNull();
  expect(await reader.track("new0")).not.toBeNull();
});
