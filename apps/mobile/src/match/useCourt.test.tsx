/**
 * The court of a match at its end (TASK-552 part J2): asked of the API only
 * for basketball and tennis, signed in, with a good GPS and the court
 * matches on; kept with its heat map; two taps when none holds the match
 * or the API does not answer.
 */
import near from "@shaperoute/shared-types/fixtures/courts.json";
import type { Court, Courts, LatLon } from "@shaperoute/shared-types";
import { render, waitFor } from "@testing-library/react-native";
import { useCallback, useState } from "react";

import { fromPlane } from "../mapdraw/plane";
import type { TrackFix } from "../navigation/trackRecorder";
import { Doors } from "../sportmode/testing";
import type { CourtKept, TimedPeriod } from "./courtMap";
import { frameOf } from "./pitchMap";
import { type CourtShown, useCourt } from "./useCourt";

const COURTS = near as Courts;
const [FIRST] = COURTS.courts as [Court];
const T0 = Date.UTC(2026, 11, 17, 18);
const NO_PERIODS: TimedPeriod[] = [];

function at(s: number, t: number): LatLon {
  const frame = frameOf(FIRST.corners);
  return fromPlane(frame.origin, [
    frame.start[0] + s * frame.u[0] + t * frame.v[0],
    frame.start[1] + s * frame.u[1] + t * frame.v[1],
  ]);
}

/** Ten minutes at the near baseline of the first court; `off`, a hundred
 * metres away. */
function rally(accuracyM = 4, off = false): TrackFix[] {
  return Array.from({ length: 121 }, (_, i) => ({
    point: off ? at(-100, 5 + (i % 5)) : at(2 + (i % 3), 3 + (i % 12)),
    timeMs: T0 + i * 5000,
    accuracyM,
  }));
}

function courtsApi(status = 200, body: unknown = COURTS): jest.Mock {
  return jest.fn(async (url: string) => {
    if (url.includes("/courts?")) {
      return Response.json(body, { status });
    }
    throw new Error(`Not asked here: ${url}`);
  });
}

type Seen = { match: CourtKept; shown: CourtShown };

async function end(
  sport: string,
  fixes: TrackFix[],
  fetchFn: jest.Mock,
  { signedIn = true, on = true, kept = {} as CourtKept } = {},
): Promise<{ current: Seen }> {
  const seen = { current: { match: kept, shown: null } as Seen };
  function Harness() {
    const [match, setMatch] = useState<CourtKept>(kept);
    const update = useCallback(
      (change: (before: CourtKept) => CourtKept) =>
        setMatch((before) => change(before)),
      [],
    );
    const shown = useCourt(sport, match, update, fixes, NO_PERIODS, fetchFn, on);
    seen.current = { match, shown };
    return null;
  }
  await render(
    <Doors signedIn={signedIn}>
      <Harness />
    </Doors>,
  );
  return seen;
}

test("tennis: the court near is asked, kept, and its heat map worked out", async () => {
  const fetchFn = courtsApi();
  const seen = await end("tennis", rally(), fetchFn);
  await waitFor(() => expect(seen.current.shown).toBe("heat"));
  const [url] = fetchFn.mock.calls[0] as [string];
  expect(url).toMatch(/^http:\/\/api\/courts\?lat=46\.067&lon=11\.122&sport=tennis$/);
  expect(seen.current.match.court).toEqual({ corners: FIRST.corners, source: "osm" });
  await waitFor(() => expect(seen.current.match.heat).toHaveLength(6));
  const heat = seen.current.match.heat ?? [];
  // Ten minutes, all of them in the zones by the baseline.
  expect(heat.reduce((a, b) => a + b, 0)).toBe(600);
  expect(heat[1] + heat[2] + heat[4] + heat[5]).toBe(0);
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("basketball asks for its own courts", async () => {
  const fetchFn = courtsApi(200, { courts: [] });
  const seen = await end("basketball", rally(), fetchFn);
  await waitFor(() => expect(seen.current.shown).toBe("taps"));
  expect(fetchFn.mock.calls[0][0]).toMatch(/sport=basketball$/);
  expect(seen.current.match.court).toBeNull();
});

test("played off every court: none is kept, and two taps", async () => {
  const fetchFn = courtsApi();
  const seen = await end("tennis", rally(4, true), fetchFn);
  await waitFor(() => expect(seen.current.shown).toBe("taps"));
  expect(seen.current.match.court).toBeNull();
});

test("OpenStreetMap not answering: nothing kept, two taps", async () => {
  const fetchFn = courtsApi(503, {
    error: { code: "map_data_unavailable", message: "No." },
  });
  const seen = await end("tennis", rally(), fetchFn);
  await waitFor(() => expect(seen.current.shown).toBe("taps"));
  expect(seen.current.match.court).toBeUndefined();
});

test("a court already kept is not asked again", async () => {
  const fetchFn = courtsApi();
  const court = { corners: FIRST.corners, source: "taps" as const };
  const seen = await end("tennis", rally(), fetchFn, { kept: { court } });
  await waitFor(() => expect(seen.current.match.heat).toHaveLength(6));
  expect(seen.current.shown).toBe("heat");
  expect(fetchFn).not.toHaveBeenCalled();
});

test.each([
  ["padel", rally(), {}],
  ["tennis", rally(12), {}],
  ["tennis", rally(), { on: false }],
  ["tennis", rally(), { signedIn: false }],
  ["tennis", rally().slice(0, 1), {}],
])(
  "%s: nothing is asked and nothing shown (case %#)",
  async (sport, fixes, options) => {
    const fetchFn = courtsApi();
    const seen = await end(sport, fixes, fetchFn, options);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchFn).not.toHaveBeenCalled();
    expect(seen.current.shown).toBeNull();
    expect(seen.current.match.court).toBeUndefined();
  },
);
