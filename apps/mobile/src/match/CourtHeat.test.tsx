/**
 * «Where you played» on a court (TASK-552 part J2): half the court, the
 * share of the time in each zone, «Both ends in one half»; at the end of a
 * match of tennis or basketball, the court kept with its heat map and sent
 * at «Save»; never for padel; two taps make a court of the rules. Each
 * share is written in an ink that reads on its zone's own colour (TASK-666).
 */
import near from "@shaperoute/shared-types/fixtures/courts.json";
import type { Court, Courts, LatLon, MatchPitch } from "@shaperoute/shared-types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { fromPlane } from "../mapdraw/plane";
import type { FreeRun } from "../navigation/freeRun";
import type { Track, TrackFix } from "../navigation/trackRecorder";
import { Doors } from "../sportmode/testing";
import { matchHeat, matchHeatOf } from "../theme/matchHeat";
import { color, paletteIn } from "../theme/tokens";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, type ToneChoice, TONES } from "../theme/tone";
import { contrastOf, INK_CONTRAST, tintOver } from "../ui/tint";
import { BasketEnd } from "./BasketEnd";
import {
  basketRequest,
  basketWhistle,
  newBasket,
  withBasketSetup,
} from "./basketState";
import { CourtCorners } from "./CourtCorners";
import { CourtHeatCells, shareInkOn, zoneStrength } from "./CourtHeat";
import { loadCourtMatch, saveCourtMatch } from "./courtStore";
import { frameOf } from "./pitchMap";
import { TennisEnd } from "./TennisEnd";
import { newTennis, tennisRequest, withTennisSetup } from "./tennisState";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));
jest.mock("react-native-webview");
jest.mock("../settings/useSport", () => ({ useSport: () => "tennis" }));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );
const COURTS = near as Courts;
const [FIRST] = COURTS.courts as [Court];
const T0 = Date.UTC(2026, 11, 17, 18);
const STEP_MS = 5000;
const SETUP = { format: null, side: null, team: null, opponent: null };

beforeEach(() => {
  written.clear();
  injectJavaScript.mockClear();
  setCurrentOwner(7);
});

function at(s: number, t: number): LatLon {
  const frame = frameOf(FIRST.corners);
  return fromPlane(frame.origin, [
    frame.start[0] + s * frame.u[0] + t * frame.v[0],
    frame.start[1] + s * frame.u[1] + t * frame.v[1],
  ]);
}

/** Ten minutes at the near baseline of the first court of the example. */
function rally(accuracyM = 4): Track {
  const fixes: TrackFix[] = Array.from({ length: 121 }, (_, i) => ({
    point: at(2 + (i % 3), 3 + (i % 12)),
    timeMs: T0 + i * STEP_MS,
    accuracyM,
  }));
  return { fixes, distanceM: 600 };
}

function finished(track: Track): FreeRun {
  return { version: 1, route: [], track, status: "stopped", activity: "running" };
}

function courtsApi(body: unknown = COURTS): jest.Mock {
  return jest.fn(async (url: string) => {
    if (url.includes("/courts?")) {
      return Response.json(body);
    }
    throw new Error(`Not asked here: ${url}`);
  });
}

function lastMsOf(track: Track): number {
  return track.fixes[track.fixes.length - 1].timeMs;
}

test("half the court: a share in each zone, more colour for more time", async () => {
  await render(<CourtHeatCells sport="tennis" cells={[300, 100, 0, 100, 0, 0]} />);
  expect(screen.getByText("Where you played")).toBeOnTheScreen();
  expect(screen.getByText("Both ends in one half")).toBeOnTheScreen();
  expect(screen.getAllByTestId(/^court-heat-zone-/)).toHaveLength(6);
  expect(screen.getByTestId("court-heat-zone-0")).toHaveTextContent("60%");
  expect(screen.getByTestId("court-heat-zone-1")).toHaveTextContent("20%");
  expect(screen.getByTestId("court-heat-zone-2")).toHaveTextContent("0%");
});

test("basketball: three bands; a heat map without time writes no share", async () => {
  await render(<CourtHeatCells sport="basketball" cells={[0, 0, 0]} />);
  expect(screen.getAllByTestId(/^court-heat-zone-/)).toHaveLength(3);
  expect(screen.queryByText(/%$/)).toBeNull();
});

/** Every tone at every step of its brightness. */
const CHOICES: readonly ToneChoice[] = TONES.flatMap((tone) =>
  Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => ({
    ...DEFAULT_TONE,
    tone,
    [tone]: step,
  })),
);

/** The strengths a zone can have: none, then from next to no time to the
 * most of any zone, finely. */
const FINE = 400;
const STRENGTHS: readonly number[] = Array.from({ length: FINE + 1 }, (_, part) =>
  zoneStrength(part, FINE),
);

/** What a share keeps where the text's colour gives way. Halfway between
 * the app's dark and its white neither has `INK_CONTRAST`: the two are
 * 19.9:1 apart, and the most both can keep on one colour is its root. */
const SHARE_FLOOR = 4.4;

test.each([false, true])(
  "a share reads on its zone in every tone at every step (the look on: %s)",
  (look) => {
    const changed = new Set<string>();
    for (const choice of CHOICES) {
      const palette = paletteIn(choice, look);
      const heat = matchHeatOf(choice);
      for (const strength of STRENGTHS) {
        const zone = tintOver(heat, palette.surface, strength);
        const before = contrastOf(palette.text, zone);
        const ink = shareInkOn(strength, palette, heat);
        // A zone the text's colour reads on is written as it always was.
        if (before >= INK_CONTRAST) {
          expect(ink).toBe(palette.text);
          continue;
        }
        changed.add(`${choice.tone}: ${ink === palette.onBadge ? "white" : "dark"}`);
        expect([palette.onAccent, palette.onBadge]).toContain(ink);
        expect(contrastOf(ink, zone)).toBeGreaterThanOrEqual(SHARE_FLOOR);
        expect(contrastOf(ink, zone)).toBeGreaterThanOrEqual(before);
      }
      // An empty zone is the court itself.
      expect(shareInkOn(0, palette, heat)).toBe(palette.text);
    }
    // In the dark tone the zones with the most time are written in the dark;
    // in the light tone, where the heat is a dark orange, in the white.
    expect(changed).toContain("dark: dark");
    expect(changed).toContain("light: white");
  },
);

test("the zone with the most time reads as words, where it had as little as 2:1", () => {
  const most = zoneStrength(1, 1);
  const worstBefore = CHOICES.map((choice) => {
    const palette = paletteIn(choice, false);
    const heat = matchHeatOf(choice);
    const zone = tintOver(heat, palette.surface, most);
    expect(contrastOf(shareInkOn(most, palette, heat), zone)).toBeGreaterThanOrEqual(
      INK_CONTRAST,
    );
    return contrastOf(palette.text, zone);
  });
  expect(Math.min(...worstBefore)).toBeLessThan(2);
});

test("on the court: the hottest zone in the ink that reads on it, the others as before", async () => {
  await render(<CourtHeatCells sport="tennis" cells={[300, 100, 0, 100, 0, 0]} />);
  const inkOf = (share: string, which = 0) =>
    StyleSheet.flatten(screen.getAllByText(share)[which].props.style).color;
  // The tests run in the dark tone at its darkest: the dark on the orange.
  const hottest = tintOver(matchHeat, color.surface, zoneStrength(300, 300));
  expect(inkOf("60%")).toBe(color.onAccent);
  expect(contrastOf(color.onAccent, hottest)).toBeGreaterThanOrEqual(INK_CONTRAST);
  expect(contrastOf(color.text, hottest)).toBeLessThan(3);
  // A third of the most time is a pale zone, and no time is the court.
  expect(inkOf("20%")).toBe(color.text);
  expect(inkOf("20%", 1)).toBe(color.text);
  expect(inkOf("0%")).toBe(color.text);
});

test("tennis at its end: the court kept with its heat map, sent at «Save»", async () => {
  const track = rally();
  saveTennisMatch(withTennisSetup(newTennis("tennis", T0), SETUP, T0));
  const fetchFn = courtsApi();
  await render(
    <Doors signedIn>
      <TennisEnd
        sport="tennis"
        run={finished(track)}
        now={() => lastMsOf(track) + 1000}
        fetchFn={fetchFn}
        courtsOn
      />
    </Doors>,
  );
  expect(await screen.findByTestId("court-heat")).toBeOnTheScreen();
  await waitFor(() => expect(loadTennisMatch()?.heat).toHaveLength(6));
  const match = loadTennisMatch();
  expect(match?.court).toEqual({ corners: FIRST.corners, source: "osm" });
  const request = tennisRequest(match!, T0, lastMsOf(track));
  expect(request.court).toEqual(match?.court);
  expect(request.heat?.reduce((a, b) => a + b, 0)).toBe(600);
});

test("padel at its end: no court asked, no map, nothing sent", async () => {
  const track = rally();
  saveTennisMatch(withTennisSetup(newTennis("padel", T0), SETUP, T0));
  const fetchFn = courtsApi();
  await render(
    <Doors signedIn>
      <TennisEnd
        sport="padel"
        run={finished(track)}
        now={() => lastMsOf(track) + 1000}
        fetchFn={fetchFn}
        courtsOn
      />
    </Doors>,
  );
  expect(screen.getByTestId("tennis-end")).toBeOnTheScreen();
  expect(screen.queryByTestId("court-heat")).toBeNull();
  expect(screen.queryByTestId("court-corners")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
  const request = tennisRequest(loadTennisMatch()!, T0, lastMsOf(track));
  expect(request).not.toHaveProperty("court");
  expect(request).not.toHaveProperty("heat");
});

test("basketball without a court in OpenStreetMap: two taps, then the map", async () => {
  const track = rally();
  saveCourtMatch(
    basketWhistle(
      withBasketSetup(newBasket(T0), {
        team: null,
        opponent: null,
        position: null,
      }),
      T0,
    ),
  );
  const fetchFn = courtsApi({ courts: [] });
  await render(
    <Doors signedIn>
      <BasketEnd
        run={finished(track)}
        now={() => lastMsOf(track) + 1000}
        fetchFn={fetchFn}
        courtsOn
      />
    </Doors>,
  );
  expect(await screen.findByTestId("court-corners")).toBeOnTheScreen();
  expect(fetchFn.mock.calls[0][0]).toMatch(/sport=basketball$/);
  const map = screen.getByTestId("court-corners-map").children[0] as never;
  const tell = (message: unknown) =>
    fireEvent(map, "message", { nativeEvent: { data: JSON.stringify(message) } });
  await tell({ type: "ready" });
  const [a, c] = [at(0, 0), at(28, 15)];
  await tell({ type: "tap", lat: a[0], lon: a[1] });
  await tell({ type: "tap", lat: c[0], lon: c[1] });
  expect(await screen.findByTestId("court-heat")).toBeOnTheScreen();
  await waitFor(() => expect(loadCourtMatch()?.heat).toHaveLength(3));
  const kept = loadCourtMatch();
  expect(kept?.court?.source).toBe("taps");
  const request = basketRequest(kept as never, T0, lastMsOf(track));
  expect(request.heat).toHaveLength(3);
  expect(request.court?.corners).toHaveLength(4);
});

test("the court matches off: the end is as before", async () => {
  const track = rally();
  saveTennisMatch(withTennisSetup(newTennis("tennis", T0), SETUP, T0));
  const fetchFn = courtsApi();
  await render(
    <Doors signedIn>
      <TennisEnd
        sport="tennis"
        run={finished(track)}
        now={() => lastMsOf(track) + 1000}
        fetchFn={fetchFn}
        courtsOn={false}
      />
    </Doors>,
  );
  expect(screen.getByTestId("tennis-end")).toBeOnTheScreen();
  expect(screen.queryByTestId("court-heat")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("two taps too close make no court until «Start again»", async () => {
  const onCourt = jest.fn<void, [MatchPitch]>();
  const track = rally();
  await render(
    <CourtCorners sport="tennis" fixes={track.fixes} halves={[]} onCourt={onCourt} />,
  );
  expect(screen.getByText("Tap two opposite corners of the pitch")).toBeOnTheScreen();
  const map = screen.getByTestId("court-corners-map").children[0] as never;
  const tell = (message: unknown) =>
    fireEvent(map, "message", { nativeEvent: { data: JSON.stringify(message) } });
  await tell({ type: "ready" });
  for (const [lat, lon] of [at(0, 0), at(3, 2), at(9, 9)]) {
    await tell({ type: "tap", lat, lon });
  }
  expect(onCourt).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId("court-corners-again"));
  for (const [lat, lon] of [at(0, 0), at(23.77, 10.97)]) {
    await tell({ type: "tap", lat, lon });
  }
  expect(onCourt).toHaveBeenCalledTimes(1);
  expect(onCourt.mock.calls[0][0].source).toBe("taps");
});
