/**
 * A round of golf on the cards of the recording (TASK-552 part C4,
 * ADR-0436): 9 or 18 holes and the course, the hole and its par, a stroke
 * a tap, the putt, the fairway, «Undo», «To the green»; at the end the
 * scorecard with + / −. With golf off, the recording of golf is the one of
 * today.
 */
import courses from "@shaperoute/shared-types/fixtures/golf-courses.json";
import type { GolfCourses } from "@shaperoute/shared-types/src/golf";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { setCurrentOwner } from "../account/currentOwner";
import type { FreeRun } from "../navigation/freeRun";
import type { Track } from "../navigation/trackRecorder";
import {
  FreeFinishBanner,
  FreeFinishCard,
  FreeRunCard,
} from "../screens/FreeRunScreen";
import type { Sport } from "../settings/sport";
import { Doors } from "../sportmode/testing";
import { START_MS, trackOf } from "../water/fakeTrack";
import { golfColours } from "./GolfColors";
import { GolfEnd } from "./GolfEnd";
import { GolfBoard, GolfLive } from "./GolfLive";
import { isGolfRound } from "./golfMode";
import { golfPutt, golfStroke, goToHole, newGolfRound } from "./golfState";
import { loadGolfRound, saveGolfRound } from "./golfStore";
import { averageToParText, greenDistanceText, toParText } from "./golfText";
import { rememberPars } from "./parMemory";

let mockGolfOn = false;
jest.mock("./golfOn", () => ({
  get GOLF_ON() {
    return mockGolfOn;
  },
}));
let mockSport: Sport = "golf";
jest.mock("../settings/useSport", () => ({ useSport: () => mockSport }));
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
jest.mock("expo-brightness", () => ({
  getBrightnessAsync: jest.fn(() => Promise.resolve(0.6)),
  setBrightnessAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const MIN = 60_000;
const NO_TRACK: Track = { fixes: [], distanceM: 0 };
const example = courses as GolfCourses;
const [LAKESIDE] = example.courses;
const GREEN = LAKESIDE.holes[0].green!;

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
  mockGolfOn = false;
  mockSport = "golf";
});

function finished(track: Track): FreeRun {
  return { version: 1, route: [], track, status: "stopped", activity: "running" };
}

/** A track whose last fix is at `point`. */
function at(point: [number, number]): Track {
  return {
    fixes: [{ point, timeMs: START_MS + MIN, accuracyM: 5 }],
    distanceM: 0,
  };
}

/** The API, answering GET /golf-courses with the example. */
function coursesApi(): jest.Mock {
  return jest.fn(async (url: string) => {
    if (url.includes("/golf-courses?")) {
      return Response.json(example, { status: 200 });
    }
    throw new Error(`Not asked here: ${url}`);
  });
}

test("golf is a round only while its switch is on", () => {
  expect(isGolfRound("golf")).toBe(false);
  expect(isGolfRound("golf", true)).toBe(true);
  expect(isGolfRound("tennis", true)).toBe(false);
  expect(isGolfRound(null, true)).toBe(false);
});

test("the words of the score", () => {
  expect(toParText(6)).toBe("+6");
  expect(toParText(-2)).toBe("−2");
  expect(toParText(0)).toBe("Even par");
  expect(averageToParText(2.46)).toBe("+2.5");
  expect(averageToParText(-0.04)).toBe("Even par");
  expect(greenDistanceText(142.4, "km")).toBe("142 m");
  expect(greenDistanceText(142.4, "mi")).toBe("156 yd");
});

test("before the first stroke: 9 or 18 holes and the course found near", async () => {
  mockGolfOn = true;
  const fetchFn = coursesApi();
  rememberPars(7, LAKESIDE.id, { 3: 5, 4: 3 });
  await render(
    <Doors signedIn>
      <GolfLive track={at(GREEN.middle)} now={() => START_MS} fetchFn={fetchFn} />
    </Doors>,
  );
  await act(async () => {});
  expect(screen.getByTestId("golf-start")).toBeOnTheScreen();
  // The point leaves the phone rounded.
  expect(String(fetchFn.mock.calls[0][0])).toMatch(
    /lat=\d+\.\d{1,3}&lon=\d+\.\d{1,3}$/,
  );
  // The nearest course is chosen; the other may be.
  expect(screen.getByRole("button", { name: "Lakeside Golf Club" })).toBeSelected();
  await fireEvent.press(screen.getByRole("button", { name: "9 holes" }));
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(screen.getByTestId("golf-live")).toBeOnTheScreen();
  const round = loadGolfRound();
  expect(round?.holesCount).toBe(9);
  expect(round?.course).toEqual({ osm: LAKESIDE.id, name: "Lakeside Golf Club" });
  // The map's pars, and the one remembered where the map has none.
  expect(round?.holes.slice(0, 4).map((hole) => hole.par)).toEqual([
    LAKESIDE.holes[0].par,
    LAKESIDE.holes[1].par,
    LAKESIDE.holes[2].par,
    3,
  ]);
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("signed out, or no answer: no course, the round starts all the same", async () => {
  mockGolfOn = true;
  await render(<GolfLive track={at(GREEN.middle)} now={() => START_MS} />);
  await act(async () => {});
  expect(screen.getByTestId("golf-no-course")).toHaveTextContent(
    "No course found nearby",
  );
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(loadGolfRound()?.holesCount).toBe(18);
  expect(loadGolfRound()?.course).toEqual({ osm: null, name: null });
  // No par: it is set by hand.
  expect(screen.getByTestId("golf-par")).toHaveTextContent("Set the par");
  await fireEvent.press(screen.getByRole("button", { name: "Par 4" }));
  expect(screen.getByTestId("golf-par")).toHaveTextContent("Par 4");
  expect(loadGolfRound()?.holes[0].par).toBe(4);
});

test("a stroke a tap, the putt, the fairway, «Undo», the next hole", async () => {
  saveGolfRound(newGolfRound(START_MS, 9, {}, { 1: 4, 2: 3 }));
  await render(<GolfLive track={NO_TRACK} now={() => START_MS + MIN} />);
  expect(screen.getByTestId("golf-hole")).toHaveTextContent("Hole 1");
  await fireEvent.press(screen.getByRole("button", { name: "Stroke: 0" }));
  await fireEvent.press(screen.getByRole("button", { name: "Fairway hit" }));
  await fireEvent.press(screen.getByRole("button", { name: "Stroke: 1" }));
  await fireEvent.press(screen.getByRole("button", { name: "Putt: 0" }));
  expect(screen.getByRole("button", { name: "Stroke: 3" })).toBeOnTheScreen();
  expect(screen.getByTestId("golf-marked")).toHaveTextContent("Fairway hit");
  await fireEvent.press(screen.getByRole("button", { name: "Undo" }));
  expect(screen.getByRole("button", { name: "Putt: 0" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Fairway missed" }));
  expect(loadGolfRound()?.holes[0]).toMatchObject({ strokes: 2, fairwayHit: false });
  expect(screen.getByRole("button", { name: "Previous hole" })).toBeDisabled();
  await fireEvent.press(screen.getByRole("button", { name: "Next hole" }));
  expect(screen.getByTestId("golf-hole")).toHaveTextContent("Hole 2");
  // A par 3: no fairway.
  expect(screen.queryByRole("button", { name: "Fairway hit" })).toBeNull();
  expect(loadGolfRound()?.current).toBe(2);
});

test("«To the green» only where the map has the green", async () => {
  const round = newGolfRound(START_MS, 9, { osm: LAKESIDE.id }, { 1: 4, 3: 5 });
  const update = jest.fn();
  const first = await render(
    <GolfBoard
      round={round}
      update={update}
      course={LAKESIDE}
      position={GREEN.middle}
    />,
  );
  expect(screen.getByTestId("golf-green")).toBeOnTheScreen();
  expect(screen.getByLabelText("Middle: 0 m")).toBeOnTheScreen();
  await first.unmount();
  // Hole 3 has no green on the map; without a position, no distance.
  await render(
    <GolfBoard
      round={goToHole(round, 3)}
      update={update}
      course={LAKESIDE}
      position={GREEN.middle}
    />,
  );
  expect(screen.queryByTestId("golf-green")).toBeNull();
});

test("a round left under way is found again; one of before is not", async () => {
  saveGolfRound(golfStroke(newGolfRound(START_MS, 9, {}, { 1: 4 })));
  const first = await render(<GolfLive track={NO_TRACK} now={() => START_MS + MIN} />);
  expect(screen.getByRole("button", { name: "Stroke: 1" })).toBeOnTheScreen();
  await first.unmount();
  mockGolfOn = true;
  await render(<GolfLive track={NO_TRACK} now={() => START_MS + 24 * 60 * MIN} />);
  expect(screen.getByTestId("golf-start")).toBeOnTheScreen();
});

test("the end: the scorecard with + / −, the total against the par, the counts", async () => {
  const track = trackOf([{ mps: 1, seconds: 120 * 60 }]);
  let round = newGolfRound(START_MS + MIN, 9, {}, { 1: 4, 2: 3 });
  round = golfPutt(golfStroke(golfStroke(round)));
  round = golfStroke(golfStroke(goToHole(round, 2)));
  saveGolfRound(round);
  await render(
    <GolfEnd
      run={finished(track)}
      onDone={jest.fn()}
      now={() => START_MS + 121 * MIN}
    />,
  );
  expect(screen.getByTestId("golf-scorecard")).toBeOnTheScreen();
  // 3 + 2 on par 4 + 3: −2, a birdie on each.
  expect(screen.getByTestId("golf-to-par")).toHaveTextContent("−2");
  expect(screen.getByLabelText("Strokes: 5")).toBeOnTheScreen();
  expect(screen.getByLabelText("Birdies or better: 2")).toBeOnTheScreen();
  await fireEvent.press(screen.getAllByRole("button", { name: "Strokes +" })[1]);
  expect(screen.getByTestId("golf-strokes-2")).toHaveTextContent("3");
  expect(screen.getByTestId("golf-to-par")).toHaveTextContent("−1");
  expect(screen.getByLabelText("Pars: 1")).toBeOnTheScreen();
  // The strokes on the colour of the result, a hole not played on none (C9).
  const ground = (hole: number) =>
    StyleSheet.flatten(screen.getByTestId(`golf-strokes-${hole}`).props.style)
      .backgroundColor;
  expect(ground(1)).toBe(golfColours.birdie);
  expect(ground(2)).toBe(golfColours.par);
  expect(ground(3)).toBeUndefined();
  // The putts stay within the strokes.
  expect(screen.getAllByRole("button", { name: "Putts −" })[2]).toBeDisabled();
  await fireEvent.press(screen.getAllByRole("button", { name: "Putts −" })[0]);
  expect(loadGolfRound()?.holes[0].putts).toBe(0);
  // Each column says what it counts, and no name of a count is cut.
  expect(screen.getByTestId("golf-columns")).toHaveTextContent("StrokesPutts");
  expect(
    screen.getByText("Double bogeys or worse").props.numberOfLines,
  ).toBeUndefined();
  // The round ended at the last fix.
  expect(loadGolfRound()?.endedMs).toBe(START_MS + 120 * MIN);
});

test("on the screens of the recording, golf is a round only with its switch", async () => {
  const track = trackOf([{ mps: 1, seconds: 60 * 60 }]);
  // Off: a recording of golf is the one of today.
  const off = await render(
    <FreeRunCard running={false} track={track} onStop={jest.fn()} />,
  );
  expect(screen.queryByTestId("golf-start")).toBeNull();
  expect(screen.queryByTestId("golf-live")).toBeNull();
  await off.unmount();
  const offEnd = await render(
    <FreeFinishCard run={finished(track)} onDone={jest.fn()} />,
  );
  expect(screen.queryByTestId("golf-end")).toBeNull();
  await offEnd.unmount();
  const offBanner = await render(<FreeFinishBanner />);
  expect(screen.queryByText("Where you played")).toBeNull();
  await offBanner.unmount();
  expect(loadGolfRound()).toBeNull();
  // On: the start over the recording, the end, the banner.
  mockGolfOn = true;
  const live = await render(
    <FreeRunCard running={false} track={track} onStop={jest.fn()} />,
  );
  expect(screen.getByTestId("golf-start")).toBeOnTheScreen();
  await live.unmount();
  const end = await render(<FreeFinishCard run={finished(track)} onDone={jest.fn()} />);
  expect(screen.getByTestId("golf-end")).toBeOnTheScreen();
  await end.unmount();
  await render(<FreeFinishBanner />);
  expect(screen.getByText("Where you played")).toBeOnTheScreen();
});
