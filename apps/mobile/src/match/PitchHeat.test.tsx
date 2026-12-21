/**
 * «Where you played» at the end of a match (TASK-552 part B5b, ADR-0436):
 * the pitch of OpenStreetMap asked of the API, kept in the match under way
 * for «Save», and the heat map drawn on it; signed out, with the API
 * saying no, or with no pitch holding the match, nothing is drawn.
 */
import near from "@shaperoute/shared-types/fixtures/pitches.json";
import type { LatLon, Pitch, Pitches } from "@shaperoute/shared-types";
import { render, screen, waitFor } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { fromPlane } from "../mapdraw/plane";
import type { FreeRun } from "../navigation/freeRun";
import type { Track, TrackFix } from "../navigation/trackRecorder";
import { Doors } from "../sportmode/testing";
import { MatchEnd } from "./MatchEnd";
import { newMatch } from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";
import { PitchHeat, PitchHeatCells } from "./PitchHeat";
import { frameOf } from "./pitchMap";

jest.mock("../settings/useSport", () => ({ useSport: () => "football" }));
jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));
jest.mock("react-native-webview");

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const PITCHES = near as Pitches;
const [ELEVEN] = PITCHES.pitches as [Pitch];
const T0 = Date.UTC(2026, 11, 5, 18);
const STEP_MS = 5000;

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
});

function at(s: number, t: number): LatLon {
  const frame = frameOf(ELEVEN.corners);
  return fromPlane(frame.origin, [
    frame.start[0] + s * frame.u[0] + t * frame.v[0],
    frame.start[1] + s * frame.u[1] + t * frame.v[1],
  ]);
}

/** Up and down the right wing for ten minutes, a fix every five seconds;
 * or, `off`, a hundred metres off the pitch. */
function wing(off = false): Track {
  const fixes: TrackFix[] = Array.from({ length: 121 }, (_, i) => ({
    point: off ? at(-100 - (i % 10), 10) : at(60 + (i % 20) * 2, 58),
    timeMs: T0 + i * STEP_MS,
    accuracyM: 5,
  }));
  return { fixes, distanceM: 1200 };
}

function finished(track: Track): FreeRun {
  return { version: 1, route: [], track, status: "stopped", activity: "running" };
}

function pitchesApi(status = 200, body: unknown = PITCHES): jest.Mock {
  return jest.fn(async (url: string) => {
    if (url.includes("/pitches?")) {
      return Response.json(body, { status });
    }
    throw new Error(`Not asked here: ${url}`);
  });
}

async function end(track: Track, fetchFn: jest.Mock, signedIn = true, on = true) {
  saveMatch(newMatch("football", T0));
  const last = track.fixes[track.fixes.length - 1].timeMs;
  await render(
    <Doors signedIn={signedIn}>
      <MatchEnd
        run={finished(track)}
        activity="football"
        now={() => last + 1000}
        fetchFn={fetchFn}
        pitchesOn={on}
      />
    </Doors>,
  );
}

test("the heat map: a zone for each place with time, none elsewhere", async () => {
  const track = wing();
  await render(
    <PitchHeat
      pitch={{ corners: ELEVEN.corners, source: "osm" }}
      fixes={track.fixes}
      halves={[]}
    />,
  );
  expect(screen.getByText("Where you played")).toBeOnTheScreen();
  const zones = screen.queryAllByTestId(/^pitch-heat-zone-/);
  // 60 to 98 m along 100, 58 up of 64: the top row, columns 7 to 11.
  expect(zones.map((zone) => zone.props.testID)).toEqual(
    [7, 8, 9, 10, 11].map((column) => `pitch-heat-zone-${column}`),
  );
});

test("at the end, the pitch near is asked, kept with the match and drawn", async () => {
  const fetchFn = pitchesApi();
  await end(wing(), fetchFn);
  expect(await screen.findByTestId("pitch-heat")).toBeOnTheScreen();
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toMatch(/^http:\/\/api\/pitches\?lat=46\.06\d+&lon=11\.12\d+$/);
  expect((init.headers as Record<string, string>).Authorization).toMatch(/^Bearer /);
  expect(loadMatch()?.pitch).toEqual({ corners: ELEVEN.corners, source: "osm" });
  expect(fetchFn).toHaveBeenCalledTimes(1);
  // The heat map as drawn, in seconds, for the activity page (part B5e):
  // ten minutes on the top row, columns 7 to 11.
  await waitFor(() => expect(loadMatch()?.heat).toHaveLength(96));
  const heat = loadMatch()?.heat ?? [];
  expect(heat.reduce((a, b) => a + b, 0)).toBe(600);
  expect(heat.flatMap((seconds, i) => (seconds > 0 ? [i] : []))).toEqual([
    7, 8, 9, 10, 11,
  ]);
});

test("a heat map kept with a match is drawn as it was (part B5e)", async () => {
  const cells = Array.from({ length: 96 }, (_, i) => (i === 3 || i === 50 ? 40 : 0));
  await render(
    <PitchHeatCells pitch={{ corners: ELEVEN.corners, source: "osm" }} cells={cells} />,
  );
  expect(screen.getByText("Where you played")).toBeOnTheScreen();
  expect(
    screen.queryAllByTestId(/^pitch-heat-zone-/).map((zone) => zone.props.testID),
  ).toEqual(["pitch-heat-zone-3", "pitch-heat-zone-50"]);
  // No time anywhere: the pitch without zones.
  await render(
    <PitchHeatCells
      pitch={{ corners: ELEVEN.corners, source: "osm" }}
      cells={new Array<number>(96).fill(0)}
    />,
  );
  expect(screen.queryAllByTestId(/^pitch-heat-zone-/)).toHaveLength(0);
});

test("a match whose pitch was found is not asked again", async () => {
  const fetchFn = pitchesApi();
  saveMatch({
    ...newMatch("football", T0),
    pitch: { corners: ELEVEN.corners, source: "osm" },
  });
  const track = wing();
  const last = track.fixes[track.fixes.length - 1].timeMs;
  await render(
    <Doors signedIn>
      <MatchEnd
        run={finished(track)}
        activity="football"
        now={() => last + 1000}
        fetchFn={fetchFn}
        pitchesOn
      />
    </Doors>,
  );
  expect(screen.getByTestId("pitch-heat")).toBeOnTheScreen();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("played off every pitch: none is kept, the corners are asked", async () => {
  const fetchFn = pitchesApi();
  await end(wing(true), fetchFn);
  await waitFor(() => expect(loadMatch()?.pitch).toBeNull());
  expect(screen.queryByTestId("pitch-heat")).toBeNull();
  // Part B5c: two taps instead.
  expect(screen.getByTestId("pitch-corners")).toBeOnTheScreen();
});

test("signed out nothing is asked; OpenStreetMap not answering, two taps", async () => {
  const signedOut = pitchesApi();
  await end(wing(), signedOut, false);
  expect(signedOut).not.toHaveBeenCalled();
  expect(screen.queryByTestId("pitch-heat")).toBeNull();
  expect(screen.queryByTestId("pitch-corners")).toBeNull();
  written.clear();
  const down = pitchesApi(503, {
    error: { code: "map_data_unavailable", message: "No." },
  });
  await end(wing(), down);
  await waitFor(() => expect(down).toHaveBeenCalled());
  expect(loadMatch()?.pitch).toBeUndefined();
  expect(screen.queryByTestId("pitch-heat")).toBeNull();
  expect(await screen.findByTestId("pitch-corners")).toBeOnTheScreen();
});

test("while the mode is off, the point of a match never goes to /pitches", async () => {
  const fetchFn = pitchesApi();
  // MATCHES_ON as it is in matchesOn.ts: false until part B is switched on.
  await end(wing(), fetchFn, true, false);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(fetchFn).not.toHaveBeenCalled();
  expect(loadMatch()?.pitch).toBeUndefined();
  expect(screen.queryByTestId("pitch-heat")).toBeNull();
  expect(screen.queryByTestId("pitch-corners")).toBeNull();
});
