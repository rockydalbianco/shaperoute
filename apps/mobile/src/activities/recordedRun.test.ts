import type { LatLon, Walk } from "@shaperoute/shared-types";
import walkedRequest from "@shaperoute/shared-types/fixtures/activity-request-walks.json";
import request from "@shaperoute/shared-types/fixtures/activity-request.json";

import type { ActivityFix, ActivityRequest } from "../api/activities";
import {
  MAX_PAUSES as MAX_IMPORTED_PAUSES,
  MAX_POINTS as MAX_IMPORTED_POINTS,
} from "../imports/importFile";
import type { SavedRun } from "../navigation/trackStore";
import { MAX_WATCH_FIXES } from "../watch/watchTrack";
import { activityKey } from "./activityKey";
import {
  MAX_SENT_FIXES,
  MAX_SENT_PAUSES,
  recordedRun,
  sameLine,
  sentRequest,
} from "./recordedRun";

const ROUTE = request.points as LatLon[];
const FIXES = request.track.map((fix) => ({
  point: fix.point as LatLon,
  timeMs: fix.time_ms,
  accuracyM: fix.accuracy_m,
}));

/** The run of the API's example, as the phone has it in its file. */
const RUN: SavedRun = {
  version: 1,
  route: ROUTE,
  similarity: request.similarity,
  track: {
    fixes: FIXES,
    distanceM: 4007,
    pauses: [{ fromMs: 1790000300000, toMs: 1790000360000, auto: true }],
  },
  status: "arrived",
};
const STAR = { shape: "star", word: null, style: null, title: null };

test("a run along a route is the API's example", () => {
  const recorded = recordedRun(RUN, STAR);
  expect(recorded).toEqual({ id: activityKey(FIXES[0]), request });
});

test("a run without a route has neither a route nor what it draws", () => {
  const recorded = recordedRun({ ...RUN, route: [], similarity: undefined }, STAR);
  expect(recorded?.request).toMatchObject({
    points: null,
    similarity: null,
    shape: null,
    word: null,
    style: null,
    title: null,
  });
  expect(recorded?.request.track).toEqual(request.track);
});

test("a route without its similarity is not sent: a file of long ago", () => {
  const recorded = recordedRun({ ...RUN, similarity: undefined }, STAR);
  expect(recorded?.request).toMatchObject({ points: null, similarity: null });
});

test("what the route draws may be unknown", () => {
  expect(recordedRun(RUN, null)?.request).toMatchObject({
    points: ROUTE,
    similarity: request.similarity,
    shape: null,
    word: null,
    style: null,
    title: null,
  });
});

test("the pauses go as they were: the runner's, the app's, never an open one", () => {
  const recorded = recordedRun(
    {
      ...RUN,
      track: {
        ...RUN.track,
        pauses: [
          { fromMs: 1790000100000, toMs: 1790000160000 },
          { fromMs: 1790000300000, toMs: 1790000360000, auto: true },
          { fromMs: 1790001200000, toMs: null },
        ],
      },
    },
    STAR,
  );
  expect(recorded?.request.pauses).toEqual([
    { from_ms: 1790000100000, to_ms: 1790000160000, auto: false },
    { from_ms: 1790000300000, to_ms: 1790000360000, auto: true },
  ]);
});

test("a track of before the pauses has none", () => {
  const { pauses: _, ...track } = RUN.track;
  expect(recordedRun({ ...RUN, track }, STAR)?.request.pauses).toEqual([]);
});

test("less than a line is not a run", () => {
  const track = { ...RUN.track, fixes: FIXES.slice(0, 1) };
  expect(recordedRun({ ...RUN, track }, STAR)).toBeNull();
  expect(recordedRun({ ...RUN, track: { fixes: [], distanceM: 0 } }, null)).toBeNull();
});

test("texts longer than the API takes are cut, and a similarity kept in 0–1", () => {
  const recorded = recordedRun(
    { ...RUN, similarity: 1.0000001 },
    { shape: null, word: "W".repeat(50), style: "block", title: "T".repeat(70) },
  );
  expect(recorded?.request.word).toHaveLength(40);
  expect(recorded?.request.title).toHaveLength(60);
  expect(recorded?.request.style).toBe("block");
  expect(recorded?.request.similarity).toBe(1);
});

// --- A word with the pen up (TASK-199) ---

/** The run along «II» of the API's example, the pen up between the letters. */
const WALKED: SavedRun = {
  version: 1,
  route: walkedRequest.points as LatLon[],
  similarity: walkedRequest.similarity,
  walks: walkedRequest.walks as Walk[],
  track: {
    fixes: walkedRequest.track.map((fix) => ({
      point: fix.point as LatLon,
      timeMs: fix.time_ms,
      accuracyM: fix.accuracy_m,
    })),
    distanceM: 4003,
    pauses: [{ fromMs: 1790000600000, toMs: 1790000900000, pen: true }],
  },
  status: "arrived",
};
const WORD = { shape: null, word: "II", style: "block" as const, title: null };

test("a run along any other route sends what it sent before, byte for byte", () => {
  // The same text the app sent before TASK-199: an older API refuses any
  // field it does not know.
  const before = JSON.stringify(request);
  expect(JSON.stringify(recordedRun(RUN, STAR)?.request)).toBe(before);
  // No walks in the file, or none: the same.
  expect(JSON.stringify(recordedRun({ ...RUN, walks: [] }, STAR)?.request)).toBe(
    before,
  );
  // A pause of the pen without walks to go with it is the runner's.
  const penned = {
    ...RUN,
    track: {
      ...RUN.track,
      pauses: [{ fromMs: 1790000300000, toMs: 1790000360000, pen: true as const }],
    },
  };
  const sent = recordedRun(penned, STAR)?.request;
  expect(sent?.pauses).toStrictEqual([
    { from_ms: 1790000300000, to_ms: 1790000360000, auto: false },
  ]);
  expect(sent).not.toHaveProperty("walks");
});

test("a run along a word with the pen up sends its walks and the pen", () => {
  const recorded = recordedRun(WALKED, WORD);
  expect(recorded?.id).toBe(activityKey(WALKED.track.fixes[0]));
  // The API's example, field for field and in its order.
  expect(JSON.stringify(recorded?.request)).toBe(JSON.stringify(walkedRequest));
});

test("the pauses of the runner stay the runner's on a word with the pen up", () => {
  const recorded = recordedRun(
    {
      ...WALKED,
      track: {
        ...WALKED.track,
        pauses: [
          { fromMs: 1790000600000, toMs: 1790000900000, pen: true },
          { fromMs: 1790001300000, toMs: 1790001320000 },
          { fromMs: 1790001400000, toMs: 1790001410000, auto: true },
        ],
      },
    },
    WORD,
  );
  expect(recorded?.request.pauses).toStrictEqual([
    { from_ms: 1790000600000, to_ms: 1790000900000, auto: false, pen: true },
    { from_ms: 1790001300000, to_ms: 1790001320000, auto: false },
    { from_ms: 1790001400000, to_ms: 1790001410000, auto: true },
  ]);
});

test("walks that do not fit the route are not sent, nor is the pen", () => {
  for (const walks of [
    [[2, 99]],
    [[5, 2]],
    [
      [2, 5],
      [3, 6],
    ],
  ] as Walk[][]) {
    const sent = recordedRun({ ...WALKED, walks }, WORD)?.request;
    expect(sent).not.toHaveProperty("walks");
    expect(sent?.pauses).toStrictEqual([
      { from_ms: 1790000600000, to_ms: 1790000900000, auto: false },
    ]);
  }
  // Nor without the route they are stretches of.
  const free = recordedRun({ ...WALKED, similarity: undefined }, WORD)?.request;
  expect(free).not.toHaveProperty("walks");
  expect(free?.points).toBeNull();
});

test("two lines are the same when their points are", () => {
  expect(
    sameLine(
      ROUTE,
      ROUTE.map(([lat, lon]) => [lat, lon]),
    ),
  ).toBe(true);
  expect(sameLine(ROUTE, ROUTE.slice(1))).toBe(false);
  expect(sameLine(ROUTE, [...ROUTE].reverse())).toBe(false);
  expect(sameLine([], [])).toBe(true);
});

describe("a track longer than the API takes (TASK-701)", () => {
  const START = 1_790_000_000_000;
  /** A ride of six hours, a fix a second, with a stop of ten minutes for a
   * coffee after two hours and a pause the app made near the end. */
  const PAUSE_FROM = START + 7_200_000;
  const PAUSE_TO = PAUSE_FROM + 600_000;
  const AUTO_FROM = START + 20_000_500;
  const AUTO_TO = AUTO_FROM + 90_000;
  const fixes: SavedRun["track"]["fixes"] = [];
  for (let s = 0; s <= 6 * 3600; s += 1) {
    const timeMs = START + s * 1000;
    if (
      (timeMs > PAUSE_FROM && timeMs < PAUSE_TO) ||
      (timeMs > AUTO_FROM && timeMs < AUTO_TO)
    ) {
      continue;
    }
    fixes.push({
      point: [46.01 + s * 0.00005, 11.3 + s * 0.00003],
      timeMs,
      accuracyM: 5,
      altitudeM: 450 + (s % 100),
    });
  }
  const RIDE: SavedRun = {
    version: 1,
    route: [],
    track: {
      fixes,
      distanceM: 150_000,
      pauses: [
        { fromMs: PAUSE_FROM, toMs: PAUSE_TO },
        { fromMs: AUTO_FROM, toMs: AUTO_TO, auto: true },
      ],
    },
    status: "stopped",
  };
  const recorded = recordedRun(RIDE, null);
  if (recorded === null) {
    throw new Error("the ride has a line");
  }
  const whole = recorded.request;
  const sent = sentRequest(whole);
  const times = sent.track.map((fix) => fix.time_ms);

  test("the ride was refused before: more fixes than the API takes", () => {
    // The API's MAX_TRACK_FIXES (schemas.py: 2 × 50 km / 5 m), the same
    // number the imported files and the watch keep: no constant is shared
    // with the API, so the three copies of the app agree here.
    expect(MAX_SENT_FIXES).toBe(20_000);
    expect(MAX_IMPORTED_POINTS).toBe(MAX_SENT_FIXES);
    expect(MAX_WATCH_FIXES).toBe(MAX_SENT_FIXES);
    // And the API's MAX_PAUSES (activities.py), as the imported files keep.
    expect(MAX_SENT_PAUSES).toBe(1_000);
    expect(MAX_IMPORTED_PAUSES).toBe(MAX_SENT_PAUSES);
    expect(whole.track.length).toBe(fixes.length);
    expect(whole.track.length).toBeGreaterThan(MAX_SENT_FIXES);
  });

  test("now it goes with as many fixes as the API takes, in time order", () => {
    expect(sent.track).toHaveLength(MAX_SENT_FIXES);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(times).size).toBe(times.length);
  });

  test("the first fix and the last stay: the same key, the same end", () => {
    expect(sent.track[0]).toEqual(whole.track[0]);
    expect(sent.track[sent.track.length - 1]).toEqual(
      whole.track[whole.track.length - 1],
    );
    expect(activityKey(fixes[0])).toBe(recorded.id);
  });

  test("the fix on each side of each pause stays, and the pauses go whole", () => {
    expect(sent.pauses).toEqual(whole.pauses);
    expect(sent.pauses).toEqual([
      { from_ms: PAUSE_FROM, to_ms: PAUSE_TO, auto: false },
      { from_ms: AUTO_FROM, to_ms: AUTO_TO, auto: true },
    ]);
    // The coffee stop: the fixes at its two ends.
    expect(times).toContain(PAUSE_FROM);
    expect(times).toContain(PAUSE_TO);
    // The app's pause starts between two fixes: the one before, the one after.
    expect(times).toContain(START + 20_000_000);
    expect(times).toContain(START + 20_091_000);
  });

  test("the fixes kept are the recorded ones, with their heights", () => {
    const recordedByTime = new Map(whole.track.map((fix) => [fix.time_ms, fix]));
    for (const fix of sent.track) {
      expect(fix).toBe(recordedByTime.get(fix.time_ms));
    }
    expect(sent.track[0].altitude_m).toBe(450);
  });

  test("they are spread over the whole ride, no long hole", () => {
    let longest = 0;
    for (let i = 1; i < times.length; i += 1) {
      const inPause =
        (times[i - 1] === PAUSE_FROM && times[i] === PAUSE_TO) ||
        (times[i - 1] === START + 20_000_000 && times[i] === START + 20_091_000);
      if (!inPause) {
        longest = Math.max(longest, times[i] - times[i - 1]);
      }
    }
    expect(longest).toBeLessThanOrEqual(3_000);
  });

  test("its body fits the API's door: far under 16 MB (deploy/Caddyfile)", () => {
    // Every number as long as a phone gives it.
    const full = {
      ...sent,
      track: sent.track.map((fix, i) => ({
        point: [fix.point[0] + 1e-9 * (i % 7), fix.point[1] + 1e-9 * (i % 5)],
        time_ms: fix.time_ms + 0.123,
        accuracy_m: 4.123456789012345,
        altitude_m: 451.98765432101234,
      })),
    };
    expect(JSON.stringify(full).length).toBeLessThan(4 * 1024 * 1024);
  });

  // Nothing of the run points at a fix by its place in the track: the
  // pauses are by time, the walks are by place in the route (`points`),
  // which goes whole; what goes after the run (stats, matches) is by time
  // and read from the whole track on the phone.
  test("the rest of the run goes as it was", () => {
    expect({ ...sent, track: whole.track }).toEqual(whole);
  });

  test("the same ride is thinned the same way each time", () => {
    expect(sentRequest(whole)).toEqual(sent);
  });

  test("a run the API takes goes as it is, the same object", () => {
    const short = recordedRun(RUN, STAR)?.request;
    if (short === undefined) {
      throw new Error("the example has a line");
    }
    expect(sentRequest(short)).toBe(short);
  });

  test("a run of exactly as many fixes as the API takes goes as it is", () => {
    const exact = { ...whole, track: whole.track.slice(0, MAX_SENT_FIXES) };
    expect(sentRequest(exact)).toBe(exact);
  });
});

describe("thinning never breaks on its pauses (TASK-701)", () => {
  /** `count` fixes, one a second from 0. */
  function requestOf(
    count: number,
    pauses: ActivityRequest["pauses"],
  ): ActivityRequest {
    const track: ActivityFix[] = Array.from({ length: count }, (_, i) => ({
      point: [46 + i * 1e-5, 11],
      time_ms: i * 1000,
      accuracy_m: 5,
    }));
    return {
      track,
      pauses,
      points: null,
      similarity: null,
      shape: null,
      word: null,
      style: null,
      title: null,
    };
  }

  function checked(request: ActivityRequest, most: number): number[] {
    const sent = sentRequest(request, most);
    const times = sent.track.map((fix) => fix.time_ms);
    expect(sent.track.length).toBeLessThanOrEqual(most);
    expect(sent.track.length).toBe(Math.min(most, request.track.length));
    expect(times[0]).toBe(request.track[0].time_ms);
    expect(times[times.length - 1]).toBe(
      request.track[request.track.length - 1].time_ms,
    );
    expect(times).toEqual([...new Set(times)].sort((a, b) => a - b));
    // Only those of no length go: the API leaves them out already.
    expect(sent.pauses).toEqual(request.pauses.filter((p) => p.to_ms > p.from_ms));
    return times;
  }

  test("more pauses than fixes to keep: never over the limit", () => {
    const pauses = Array.from({ length: 40 }, (_, i) => ({
      from_ms: i * 2500 + 200,
      to_ms: i * 2500 + 1200,
      auto: i % 2 === 0,
    }));
    checked(requestOf(120, pauses), 10);
    checked(requestOf(120, pauses), 2);
  });

  test("pauses end to end, one inside another, the same pause twice", () => {
    const pauses = [
      { from_ms: 10_000, to_ms: 20_000, auto: false },
      { from_ms: 20_000, to_ms: 30_000, auto: true },
      { from_ms: 12_000, to_ms: 15_000, auto: true },
      { from_ms: 10_000, to_ms: 20_000, auto: false },
    ];
    const times = checked(requestOf(200, pauses), 20);
    for (const ms of [10_000, 20_000, 30_000, 12_000, 15_000]) {
      expect(times).toContain(ms);
    }
  });

  test("pauses before the first fix, after the last, of no length", () => {
    const pauses = [
      { from_ms: -50_000, to_ms: -10_000, auto: true },
      { from_ms: 500_000, to_ms: 600_000, auto: false },
      { from_ms: 40_500, to_ms: 40_500, auto: false },
    ];
    const times = checked(requestOf(100, pauses), 10);
    expect(times).toContain(40_000);
    expect(times).toContain(41_000);
  });

  test("a pause in each second: the fixes taken evenly among them", () => {
    const pauses = Array.from({ length: 1000 }, (_, i) => ({
      from_ms: i * 1000 + 100,
      to_ms: i * 1000 + 900,
      auto: true,
    }));
    checked(requestOf(30_000, pauses), MAX_SENT_FIXES);
  });
  /** `count` pauses one every `every` ms, of the lengths `lengthOf` gives. */
  function pausesOf(
    count: number,
    every: number,
    lengthOf: (i: number) => number,
    auto: (i: number) => boolean,
  ): ActivityRequest["pauses"] {
    return Array.from({ length: count }, (_, i) => ({
      from_ms: i * every + 200,
      to_ms: i * every + 200 + lengthOf(i),
      auto: auto(i),
    }));
  }

  /** Whether `kept` holds the longest of `all` the app made, in time order. */
  function longestAuto(
    all: ActivityRequest["pauses"],
    kept: ActivityRequest["pauses"],
  ) {
    const length = (p: { from_ms: number; to_ms: number }) => p.to_ms - p.from_ms;
    const dropped = all.filter((p) => p.auto && !kept.includes(p));
    const shortestKept = Math.min(...kept.filter((p) => p.auto).map(length));
    const longestDropped = Math.max(...dropped.map(length));
    expect(shortestKept).toBeGreaterThanOrEqual(longestDropped);
    const starts = kept.map((p) => p.from_ms);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
  }

  test("a slow hike of 1,560 pauses: 1,000 go, all the runner's, then the longest", () => {
    // 2,304 fixes, nearly each closing a pause the app made, and a few of
    // the runner's and one of the pen, short ones.
    const pauses = pausesOf(
      1_560,
      1_400,
      (i) => 1_000 + ((i * 37) % 50) * 20,
      (i) => i % 300 !== 7,
    );
    pauses[100] = { ...pauses[100], auto: false, pen: true };
    const whole = requestOf(2_304, pauses);
    const sent = sentRequest(whole);
    expect(sent.pauses).toHaveLength(MAX_SENT_PAUSES);
    for (const own of pauses.filter((p) => !p.auto)) {
      expect(sent.pauses).toContain(own);
    }
    longestAuto(pauses, sent.pauses);
    // The track is short enough: it goes whole.
    expect(sent.track).toBe(whole.track);
  });

  test("a phone's clock ahead of the GPS: 1,440 pauses of no length leave", () => {
    const empty = pausesOf(
      1_440,
      10_000,
      () => 0,
      () => true,
    );
    const real = pausesOf(
      120,
      10_000,
      (i) => 2_000 + i,
      () => true,
    ).map((p) => ({
      ...p,
      from_ms: p.from_ms + 5_000,
      to_ms: p.to_ms + 5_000,
    }));
    const pauses = [...empty, ...real].sort((a, b) => a.from_ms - b.from_ms);
    const whole = requestOf(15_000, pauses);
    const sent = sentRequest(whole);
    expect(sent.pauses).toEqual(real);
    expect(sent.track).toBe(whole.track);
  });

  test("more than 1,000 of the runner's: the 1,000 longest, never over", () => {
    const pauses = pausesOf(
      1_200,
      2_000,
      (i) => 100 + ((i * 53) % 1_200),
      () => false,
    );
    const sent = sentRequest(requestOf(3_000, pauses));
    expect(sent.pauses).toHaveLength(MAX_SENT_PAUSES);
    const length = (p: { from_ms: number; to_ms: number }) => p.to_ms - p.from_ms;
    const dropped = pauses.filter((p) => !sent.pauses.includes(p));
    expect(Math.min(...sent.pauses.map(length))).toBeGreaterThanOrEqual(
      Math.max(...dropped.map(length)),
    );
    const starts = sent.pauses.map((p) => p.from_ms);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
  });

  test("too many fixes and too many pauses together: both capped", () => {
    const pauses = pausesOf(
      1_560,
      16_000,
      (i) => 1_000 + ((i * 37) % 14_000),
      () => true,
    );
    const whole = requestOf(25_000, pauses);
    const sent = sentRequest(whole);
    expect(sent.track).toHaveLength(MAX_SENT_FIXES);
    expect(sent.pauses).toHaveLength(MAX_SENT_PAUSES);
    longestAuto(pauses, sent.pauses);
    // The fixes were chosen with all the pauses: both sides of each stay.
    const times = new Set(sent.track.map((fix) => fix.time_ms));
    for (const pause of pauses) {
      expect(times.has(Math.floor(pause.from_ms / 1000) * 1000)).toBe(true);
      expect(times.has(Math.ceil(pause.to_ms / 1000) * 1000)).toBe(true);
    }
  });
});
