import type { KitRouteWorkout, RouteKitModule } from "./workoutRoutes";

// The reader of «From Apple Health» with the switch of the workouts with no
// route on (TASK-672): each listed workout says Apple's type and its active
// energy. With the switch off the list is today's, as workoutRoutes.test.ts
// checks with its expectations unchanged. Part A2 adds how long Health says
// it lasted and the pool of a swim.

const START = new Date(Date.UTC(2026, 11, 6, 7, 0));
const END = new Date(Date.UTC(2026, 11, 6, 7, 45));

function gymWorkout(energy?: { unit: string; quantity: number }): KitRouteWorkout {
  return {
    uuid: "1B9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED",
    workoutActivityType: 50,
    startDate: START,
    endDate: END,
    totalEnergyBurned: energy,
    sourceRevision: {
      source: { name: "Apple Watch", bundleIdentifier: "com.apple.health" },
    },
    getWorkoutRoutes: async () => [],
  };
}

function kit(workouts: readonly KitRouteWorkout[]): RouteKitModule {
  return {
    isHealthDataAvailable: () => true,
    requestAuthorization: async () => true,
    queryWorkoutSamples: async () => workouts,
  };
}

function readerWith(on: boolean): typeof import("./workoutRoutes") {
  let fresh: typeof import("./workoutRoutes") | undefined;
  jest.isolateModules(() => {
    jest.doMock("./tracklessWorkouts", () => ({
      ...jest.requireActual<typeof import("./tracklessWorkouts")>(
        "./tracklessWorkouts",
      ),
      HEALTH_TRACKLESS_ON: on,
    }));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    fresh = require("./workoutRoutes") as typeof import("./workoutRoutes");
  });
  if (fresh === undefined) {
    throw new Error("the reader did not load");
  }
  return fresh;
}

test("switched on, a workout with no route says Apple's type and its calories", async () => {
  const { appleHealthRoutes } = readerWith(true);
  const routes = appleHealthRoutes(kit([gymWorkout({ unit: "kcal", quantity: 310 })]));
  expect(await routes.workouts(END.getTime() + 1000)).toEqual([
    {
      id: "1B9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED",
      startMs: START.getTime(),
      endMs: END.getTime(),
      metres: null,
      sourceName: "Apple Watch",
      sport: null,
      hasRoute: false,
      activityType: 50,
      kcal: 310,
      durationS: null,
      poolLengthM: null,
    },
  ]);
});

test("switched on, a swim says how long Health says it lasted and its pool", async () => {
  const { appleHealthRoutes } = readerWith(true);
  const swim: KitRouteWorkout = {
    ...gymWorkout(),
    workoutActivityType: 46,
    duration: { unit: "s", quantity: 2400 },
    totalDistance: { unit: "m", quantity: 1500 },
    metadata: { HKLapLength: { unit: "m", quantity: 25 } },
  };
  const [listed] = await appleHealthRoutes(kit([swim])).workouts(END.getTime() + 1000);
  expect(listed.durationS).toBe(2400);
  expect(listed.poolLengthM).toBe(25);
  expect(listed.metres).toBe(1500);
});

test("switched on, a workout without energy has null calories", async () => {
  const { appleHealthRoutes } = readerWith(true);
  const [listed] = await appleHealthRoutes(kit([gymWorkout()])).workouts(
    END.getTime() + 1000,
  );
  expect(listed.kcal).toBeNull();
  expect(listed.activityType).toBe(50);
});

test("switched off, the listed workout has today's fields and no others", async () => {
  const { appleHealthRoutes } = readerWith(false);
  const [listed] = await appleHealthRoutes(
    kit([gymWorkout({ unit: "kcal", quantity: 310 })]),
  ).workouts(END.getTime() + 1000);
  expect(Object.keys(listed).sort()).toEqual(
    ["endMs", "hasRoute", "id", "metres", "sourceName", "sport", "startMs"].sort(),
  );
});

test("switched on, what MuW wrote itself is still left out of the list", async () => {
  const { appleHealthRoutes } = readerWith(true);
  const own: KitRouteWorkout = {
    ...gymWorkout(),
    uuid: "2C9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED",
    sourceRevision: {
      source: { name: "MuW", bundleIdentifier: "com.lppl1316.sgrava.watchkitapp" },
    },
  };
  const listed = await appleHealthRoutes(kit([own, gymWorkout()])).workouts(
    END.getTime() + 1000,
  );
  expect(listed.map((workout) => workout.id)).toEqual([
    "1B9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED",
  ]);
});

test("switched on, the same hour from a watch and from another app is two rows", async () => {
  // Health gives each its own id: nothing is compared (the user's choice 5).
  const { appleHealthRoutes } = readerWith(true);
  const other: KitRouteWorkout = {
    ...gymWorkout(),
    uuid: "3D9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED",
    sourceRevision: {
      source: { name: "Garmin Connect", bundleIdentifier: "com.garmin.connect.mobile" },
    },
  };
  const listed = await appleHealthRoutes(kit([gymWorkout(), other])).workouts(
    END.getTime() + 1000,
  );
  expect(listed.map((workout) => workout.sourceName)).toEqual([
    "Apple Watch",
    "Garmin Connect",
  ]);
});
