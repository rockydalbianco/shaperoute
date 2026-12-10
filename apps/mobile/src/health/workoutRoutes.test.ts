import {
  appleHealthRoutes,
  HEALTH_ROUTES_ON,
  healthRoutes,
  isMuw,
  type KitRouteLocation,
  type KitRouteWorkout,
  MOST_WORKOUTS,
  ROUTE_READ_TYPES,
  routePoints,
  type RouteKitModule,
  sportOfWorkout,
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
