import {
  appleDistanceReader,
  type DistanceKitModule,
  HEART_RATE_TYPE,
  MATCH_READ_TYPES,
  WALKING_RUNNING_TYPE,
} from "./distanceReader";

// The metres walked and run from Apple Health, for a match indoors
// (TASK-552 part B6b).

const FROM = new Date(2026, 11, 4, 19, 0).getTime();
const TO = new Date(2026, 11, 4, 20, 10).getTime();

function kit(sum: { unit: string; quantity: number } | undefined) {
  const module = {
    isHealthDataAvailable: jest.fn(() => true),
    requestAuthorization: jest.fn(async () => true),
    queryStatisticsForQuantity: jest.fn(async () =>
      sum === undefined ? {} : { sumQuantity: sum },
    ),
  };
  return module as typeof module & DistanceKitModule;
}

test("one sheet asks the metres and the heart rate, and nothing else", async () => {
  const health = kit(undefined);
  await appleDistanceReader(health).ask();
  expect(health.requestAuthorization).toHaveBeenCalledWith({
    toRead: [WALKING_RUNNING_TYPE, HEART_RATE_TYPE],
  });
  expect(MATCH_READ_TYPES).toEqual([
    "HKQuantityTypeIdentifierDistanceWalkingRunning",
    "HKQuantityTypeIdentifierHeartRate",
  ]);
});

test("the metres are Health's sum for the window, each source once", async () => {
  const health = kit({ unit: "m", quantity: 5432.6 });
  expect(await appleDistanceReader(health).metres(FROM, TO)).toBeCloseTo(5432.6);
  expect(health.queryStatisticsForQuantity).toHaveBeenCalledWith(
    WALKING_RUNNING_TYPE,
    ["cumulativeSum"],
    {
      filter: { date: { startDate: new Date(FROM), endDate: new Date(TO) } },
      unit: "m",
    },
  );
});

test("another unit is read in metres", async () => {
  const reader = appleDistanceReader(kit({ unit: "km", quantity: 5.4 }));
  expect(await reader.metres(FROM, TO)).toBeCloseTo(5400);
});

test("none, nothing, or reading refused: no metres", async () => {
  expect(await appleDistanceReader(kit(undefined)).metres(FROM, TO)).toBeNull();
  expect(
    await appleDistanceReader(kit({ unit: "m", quantity: 0 })).metres(FROM, TO),
  ).toBeNull();
  expect(
    await appleDistanceReader(kit({ unit: "count", quantity: 9 })).metres(FROM, TO),
  ).toBeNull();
});

test("an empty window asks nothing", async () => {
  const health = kit({ unit: "m", quantity: 100 });
  expect(await appleDistanceReader(health).metres(TO, TO)).toBeNull();
  expect(health.queryStatisticsForQuantity).not.toHaveBeenCalled();
});
