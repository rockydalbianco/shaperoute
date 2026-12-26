import gymExample from "../../../../packages/shared-types/fixtures/gym-session-health.json";
import poolExample from "../../../../packages/shared-types/fixtures/pool-swim-health.json";
import stretchExample from "../../../../packages/shared-types/fixtures/stretch-session-health.json";
import {
  lengthsOf,
  pickSport,
  saveTrackless,
  saveTracklessAsChosen,
  sportsFor,
  type TracklessPick,
  tracklessReason,
  tracklessRequest,
} from "./healthTrackless";

// A workout of Apple Health with no route (TASK-672 part A): which can be
// added, and what the API is sent — the examples the API's tests read too.

const NOW = Date.UTC(2026, 10, 6, 9, 0);
const HEALTH_ID = "1B9D6BCD-BBFD-4B2D-9B5D-AB8DFBBD4BED";
const HEART = { avgBpm: 118, maxBpm: 164 };

function pick(changes: Partial<TracklessPick> = {}): TracklessPick {
  return {
    healthId: HEALTH_ID,
    activityType: 50,
    startMs: Date.parse(gymExample.started_at),
    endMs: Date.parse(gymExample.ended_at),
    metres: null,
    isMuw: false,
    ...changes,
  };
}

const SWIM = pick({
  activityType: 46,
  startMs: Date.parse(poolExample.started_at),
  endMs: Date.parse(poolExample.ended_at),
  metres: 1500,
});

const YOGA = pick({
  activityType: 57,
  startMs: Date.parse(stretchExample.started_at),
  endMs: Date.parse(stretchExample.ended_at),
});

function whole(text: string): string {
  return new Date(text).toISOString();
}

test("the sport is the one Apple's number says", () => {
  expect(pickSport(pick())).toBe("gym");
  expect(pickSport(YOGA)).toBe("yoga");
  expect(pickSport(pick({ activityType: 80 }))).toBe("stretching");
  expect(pickSport(SWIM)).toBe("swimming");
  // Tennis: not added without a track.
  expect(pickSport(pick({ activityType: 48 }))).toBeNull();
});

test("a row stays grey with its reason", () => {
  expect(tracklessReason(pick(), NOW)).toBeNull();
  expect(tracklessReason(pick({ activityType: 48 }), NOW)).toBe("sport");
  expect(tracklessReason(pick({ isMuw: true }), NOW)).toBe("muw");
  expect(tracklessReason(pick({ healthId: "abc" }), NOW)).toBe("key");
  const old = Date.UTC(2019, 11, 31, 10);
  expect(tracklessReason(pick({ startMs: old, endMs: old + 3_600_000 }), NOW)).toBe(
    "date",
  );
  // Not over yet, or of no time.
  expect(tracklessReason(pick({ endMs: NOW + 1 }), NOW)).toBe("date");
  expect(tracklessReason(pick({ endMs: pick().startMs + 400 }), NOW)).toBe("date");
});

test("yoga and stretching stop at four hours, the gym does not", () => {
  const long = { endMs: YOGA.startMs + 4 * 3_600_000 + 1000 };
  expect(tracklessReason({ ...YOGA, ...long }, NOW)).toBe("long");
  expect(tracklessReason({ ...YOGA, ...long, activityType: 62 }, NOW)).toBe("long");
  expect(tracklessReason({ ...YOGA, ...long, activityType: 50 }, NOW)).toBeNull();
  expect(
    tracklessReason({ ...YOGA, endMs: YOGA.startMs + 4 * 3_600_000 }, NOW),
  ).toBeNull();
});

test("a swim without metres stays grey", () => {
  expect(tracklessReason(SWIM, NOW)).toBeNull();
  expect(tracklessReason({ ...SWIM, metres: null }, NOW)).toBe("metres");
  expect(tracklessReason({ ...SWIM, metres: 0 }, NOW)).toBe("metres");
});

test("the form offers its own sport first, a swim only with metres", () => {
  expect(sportsFor(YOGA, NOW)).toEqual(["yoga", "gym", "stretching"]);
  expect(sportsFor(SWIM, NOW)).toEqual(["swimming", "gym", "yoga", "stretching"]);
  expect(sportsFor(pick({ isMuw: true }), NOW)).toEqual([]);
});

test("the lengths are the metres over the pool", () => {
  expect(lengthsOf(1500, 25)).toBe(60);
  expect(lengthsOf(1510, 25)).toBe(60);
  expect(lengthsOf(10, 50)).toBe(1);
  expect(lengthsOf(1500, 5)).toBeNull();
  expect(lengthsOf(0, 25)).toBeNull();
  expect(lengthsOf(60_000, 25)).toBeNull();
});

test("a workout at the gym is sent as the example", () => {
  const built = tracklessRequest(pick(), {
    sport: "gym",
    poolLengthM: null,
    heart: HEART,
    showHeart: true,
  });
  expect(built).toEqual({
    ok: true,
    request: {
      kind: "gym",
      body: {
        ...gymExample,
        started_at: whole(gymExample.started_at),
        ended_at: whole(gymExample.ended_at),
        heart_shown: true,
      },
    },
  });
});

test("a yoga class is sent as the example, its minutes at most an hour", () => {
  const choice = {
    sport: "yoga" as const,
    poolLengthM: null,
    heart: { avgBpm: 96, maxBpm: 131 },
    showHeart: false,
  };
  expect(tracklessRequest(YOGA, choice)).toEqual({
    ok: true,
    request: {
      kind: "stretch",
      body: {
        ...stretchExample,
        started_at: whole(stretchExample.started_at),
        ended_at: whole(stretchExample.ended_at),
        heart_shown: false,
      },
    },
  });
  const long = tracklessRequest(
    { ...YOGA, endMs: YOGA.startMs + 2 * 3_600_000 },
    choice,
  );
  expect(long.ok && long.request.kind === "stretch" && long.request.body.minutes).toBe(
    60,
  );
});

test("a swim is sent as the example with the pool chosen", () => {
  const choice = {
    sport: "swimming" as const,
    poolLengthM: 25,
    heart: { avgBpm: 142, maxBpm: 171 },
    showHeart: true,
  };
  expect(tracklessRequest(SWIM, choice)).toEqual({
    ok: true,
    request: {
      kind: "pool",
      body: {
        ...poolExample,
        started_at: whole(poolExample.started_at),
        ended_at: whole(poolExample.ended_at),
        heart_shown: true,
      },
    },
  });
});

test("a swim needs its pool, and one that makes sense", () => {
  const choice = { sport: "swimming" as const, heart: null, showHeart: true };
  expect(tracklessRequest(SWIM, { ...choice, poolLengthM: null })).toEqual({
    ok: false,
    problem: "pool",
  });
  expect(tracklessRequest(SWIM, { ...choice, poolLengthM: 5 })).toEqual({
    ok: false,
    problem: "pool",
  });
  // 1500 m in ten seconds.
  const fast = { ...SWIM, endMs: SWIM.startMs + 10_000 };
  expect(tracklessRequest(fast, { ...choice, poolLengthM: 25 })).toEqual({
    ok: false,
    problem: "speed",
  });
});

test("without a heart rate none is sent, the choice always is", () => {
  const built = tracklessRequest(pick(), {
    sport: "gym",
    poolLengthM: null,
    heart: null,
    showHeart: false,
  });
  expect(built.ok && built.request.body).toEqual({
    started_at: whole(gymExample.started_at),
    ended_at: whole(gymExample.ended_at),
    source: "file",
    heart_shown: false,
  });
});

test("each kind goes to its own route", async () => {
  const paths: string[] = [];
  const fetchFn = jest.fn(async (url: RequestInfo | URL) => {
    paths.push(String(url));
    return { ok: false, status: 500, json: async () => ({}) } as Response;
  });
  const key = "1b9d6bcdbbfd4b2d9b5dab8dfbbd4bed";
  for (const [sport, poolLengthM] of [
    ["gym", null],
    ["yoga", null],
    ["swimming", 25],
  ] as const) {
    const built = tracklessRequest(SWIM, {
      sport,
      poolLengthM,
      heart: null,
      showHeart: true,
    });
    if (!built.ok) {
      throw new Error("no request");
    }
    await saveTrackless("https://api.test", "token", key, built.request, {
      fetchFn: fetchFn as unknown as typeof fetch,
    });
  }
  expect(paths).toEqual([
    `https://api.test/me/gym-sessions/${key}`,
    `https://api.test/me/stretch-sessions/${key}`,
    `https://api.test/me/pool-swims/${key}`,
  ]);
});

// Part A2: «Show heart rate» as it was left, also when a first «Add» reached
// the API and its answer was lost.

const KEY = "1b9d6bcdbbfd4b2d9b5dab8dfbbd4bed";

function savedGym(heartShown: boolean | undefined) {
  return {
    id: KEY,
    started_at: gymExample.started_at,
    duration_s: 2700,
    rests: 0,
    rest_s: 0,
    show_exercises: true,
    sets: [],
    source: "file",
    ...(heartShown === undefined
      ? {}
      : { heart_avg_bpm: 118, heart_max_bpm: 164, heart_shown: heartShown }),
  };
}

function gymRequest(showHeart: boolean, heart: typeof HEART | null = HEART) {
  const built = tracklessRequest(pick(), {
    sport: "gym",
    poolLengthM: null,
    heart,
    showHeart,
  });
  if (!built.ok) {
    throw new Error("no request");
  }
  return built.request;
}

function calls(fetchFn: jest.Mock): string[] {
  return fetchFn.mock.calls.map(
    ([url, init]) => `${(init as RequestInit).method} ${String(url)}`,
  );
}

test("an answer that shows the heart rate as chosen is sent once", async () => {
  const fetchFn = jest.fn(async () => Response.json(savedGym(false), { status: 201 }));
  const outcome = await saveTracklessAsChosen(
    "https://api.test",
    "token",
    KEY,
    gymRequest(false),
    { fetchFn: fetchFn as unknown as typeof fetch },
  );
  expect(outcome.kind).toBe("ok");
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("a workout kept with the heart rate shown otherwise is taken away and sent again", async () => {
  const answers = [
    Response.json(savedGym(true), { status: 200 }),
    new Response(null, { status: 204 }),
    Response.json(savedGym(false), { status: 201 }),
  ];
  const fetchFn = jest.fn(async () => answers.shift() as Response);
  const outcome = await saveTracklessAsChosen(
    "https://api.test",
    "token",
    KEY,
    gymRequest(false),
    { fetchFn: fetchFn as unknown as typeof fetch },
  );
  expect(outcome).toMatchObject({ kind: "ok", value: { heart_shown: false } });
  expect(calls(fetchFn)).toEqual([
    `PUT https://api.test/me/gym-sessions/${KEY}`,
    `DELETE https://api.test/me/activities/${KEY}`,
    `PUT https://api.test/me/gym-sessions/${KEY}`,
  ]);
});

test("without a heart rate nothing is compared", async () => {
  const fetchFn = jest.fn(async () =>
    Response.json(savedGym(undefined), { status: 201 }),
  );
  await saveTracklessAsChosen(
    "https://api.test",
    "token",
    KEY,
    gymRequest(false, null),
    {
      fetchFn: fetchFn as unknown as typeof fetch,
    },
  );
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("a workout that cannot be taken away says the sending failed", async () => {
  const answers = [
    Response.json(savedGym(true), { status: 200 }),
    new Response(null, { status: 500 }),
  ];
  const fetchFn = jest.fn(async () => answers.shift() as Response);
  const outcome = await saveTracklessAsChosen(
    "https://api.test",
    "token",
    KEY,
    gymRequest(false),
    { fetchFn: fetchFn as unknown as typeof fetch },
  );
  expect(outcome.kind).not.toBe("ok");
  expect(fetchFn).toHaveBeenCalledTimes(2);
});
