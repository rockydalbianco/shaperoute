import courses from "@shaperoute/shared-types/fixtures/golf-courses.json";
import type { GolfCourse, GolfCourses } from "@shaperoute/shared-types/src/golf";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Location from "expo-location";
import { Alert, type AlertButton } from "react-native";

import { setCurrentOwner } from "../account/currentOwner";
import type { Track } from "../navigation/trackRecorder";
import type { SavedRun } from "../navigation/trackStore";
import { Doors } from "../sportmode/testing";
import { COURSE_AGAIN_MS } from "./golfCourseSearch";
import { GolfEnd } from "./GolfEnd";
import { GolfLive } from "./GolfLive";
import { askMissingPars, GOLF_MISSING_PARS } from "./golfMissingPars";
import { GolfSignal } from "./GolfSignal";
import {
  countHole,
  endGolf,
  golfAdjust,
  golfPutt,
  golfRequest,
  golfStroke,
  type GolfUnderWay,
  goToHole,
  holesWithoutPar,
  newGolfRound,
  playedHoles,
  setGolfPar,
  unfinishedHole,
  withGolfCourse,
} from "./golfState";
import { loadGolfRound, saveGolfRound } from "./golfStore";
import { greenOf, isNineHoles, parsOf } from "./greenDistance";

// TASK-552 part C11: what a player who never saw golf in MuW would lose or
// misread, before it is on for everybody.

jest.mock("./golfOn", () => ({ GOLF_ON: true }));
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
jest.mock("expo-location", () => ({ getForegroundPermissionsAsync: jest.fn() }));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const MIN = 60_000;
const T0 = 1_766_660_000_000;
const now = () => T0 + MIN;
const example = courses as GolfCourses;
const [LAKESIDE] = example.courses;
const at = (n: number): Track => ({
  fixes: Array.from({ length: n }, (_, i) => ({
    point: [46.0122 + i / 1000, 11.2986],
    timeMs: T0 + i * MIN,
    accuracyM: 5,
  })),
  distanceM: 100 * n,
});

/** A course whole on the map with nine holes. */
const NINE: GolfCourse = {
  ...LAKESIDE,
  holes: Array.from({ length: 9 }, (_, i) => ({
    ...LAKESIDE.holes[0],
    number: i + 1,
    par: i === 0 ? 5 : 4,
  })),
};

beforeEach(() => {
  files.clear();
  setCurrentOwner(7);
  jest.spyOn(Date, "now").mockReturnValue(now());
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  setCurrentOwner(null);
});

const press = (name: string | RegExp) =>
  fireEvent.press(screen.getByRole("button", { name }));
const answer = (list: GolfCourse[]) =>
  Response.json({ ...example, courses: list }, { status: 200 });
const down = () => Response.json({ error: { code: "unavailable" } }, { status: 503 });

async function sheet(fetchFn: typeof fetch) {
  const view = await render(
    <Doors signedIn>
      <GolfLive track={at(1)} now={now} fetchFn={fetchFn} />
    </Doors>,
  );
  await act(async () => {});
  return view;
}

describe("the search for the course", () => {
  test("it says it is searching; the answer after «Done» still gives the course", async () => {
    let give: (response: Response) => void = () => {};
    await sheet(jest.fn(() => new Promise<Response>((done) => (give = done))));
    expect(screen.getByTestId("golf-searching")).toHaveTextContent("Searching…");
    expect(screen.queryByTestId("golf-no-course")).toBeNull();
    await press("Done");
    await press("Par 6");
    await press("Stroke: 0");
    await act(async () => give(answer([LAKESIDE])));
    await act(async () => {});
    const round = loadGolfRound();
    expect(round?.course).toEqual({ osm: LAKESIDE.id, name: LAKESIDE.name });
    // The par set by hand and the stroke stay; the others are the map's.
    expect(round?.holes[0]).toMatchObject({ par: 6, strokes: 1 });
    expect(round?.holes[1].par).toBe(LAKESIDE.holes[1].par);
  });

  test("no answer is not «none»: said so, and asked again", async () => {
    const fetchFn = jest
      .fn<Promise<Response>, []>()
      .mockImplementationOnce(async () => down())
      .mockImplementation(async () => answer([LAKESIDE]));
    await sheet(fetchFn as unknown as typeof fetch);
    expect(screen.getByTestId("golf-search-failed")).toBeOnTheScreen();
    expect(screen.queryByTestId("golf-no-course")).toBeNull();
    await press("Try again");
    await act(async () => {});
    expect(screen.queryByTestId("golf-search-failed")).toBeNull();
    expect(screen.getByRole("button", { name: LAKESIDE.name! })).toBeSelected();
  });

  test("really none: «No course found nearby»", async () => {
    await sheet(jest.fn(async () => answer([])));
    expect(screen.getByTestId("golf-no-course")).toBeOnTheScreen();
  });

  test("it failed and the round began: asked again by itself, three times at most", async () => {
    const fetchFn = jest.fn(async () => down());
    await sheet(fetchFn);
    jest.useFakeTimers({
      doNotFake: ["Date", "nextTick", "queueMicrotask", "setImmediate"],
    });
    await press("Done");
    for (let time = 0; time < 6; time += 1) {
      await act(async () => {
        jest.advanceTimersByTime(COURSE_AGAIN_MS);
      });
      for (let i = 0; i < 5; i += 1) {
        await act(async () => new Promise<void>((done) => setImmediate(done)));
      }
    }
    expect(fetchFn).toHaveBeenCalledTimes(4);
  });
});

describe("a course of nine holes", () => {
  test("9 is chosen by itself, 18 stays the player's to choose", async () => {
    await sheet(jest.fn(async () => answer([NINE])));
    expect(screen.getByRole("button", { name: "9 holes" })).toBeSelected();
    await press("18 holes");
    await press("Done");
    const round = loadGolfRound();
    expect(round?.holesCount).toBe(18);
    expect(round?.holes.map((hole) => hole.par)).toEqual([
      ...[5, 4, 4, 4, 4, 4, 4, 4, 4],
      ...[5, 4, 4, 4, 4, 4, 4, 4, 4],
    ]);
  });

  test("the second time round has the same greens; a course half on the map is not nine", () => {
    expect(isNineHoles(NINE)).toBe(true);
    expect(greenOf(NINE, 10)).toEqual(greenOf(NINE, 1));
    const half = { ...NINE, holes: NINE.holes.slice(0, 4) };
    expect(isNineHoles(half)).toBe(false);
    expect(greenOf(half, 10)).toBeNull();
    expect(parsOf(half)[10]).toBeUndefined();
    expect(isNineHoles(null)).toBe(false);
  });

  test("found late: 18 goes down to 9 only when nobody chose it nor played past it", () => {
    const course = { osm: NINE.id, name: NINE.name };
    const round = golfStroke(newGolfRound(T0, 18));
    expect(withGolfCourse(round, course, parsOf(NINE), true)).toMatchObject({
      holesCount: 9,
      current: 1,
    });
    expect(withGolfCourse(round, course, parsOf(NINE)).holesCount).toBe(18);
    const beyond = golfStroke(goToHole(round, 10));
    const kept = withGolfCourse(goToHole(beyond, 3), course, parsOf(NINE), true);
    expect(kept.holesCount).toBe(18);
    expect(kept.holes[9]).toMatchObject({ strokes: 1, par: 5 });
    // A round on a course already keeps it.
    expect(withGolfCourse(kept, { osm: "way/1", name: null }, {})).toBe(kept);
  });
});

describe("the signal missing on the course", () => {
  function phone(details: object) {
    jest
      .mocked(Location.getForegroundPermissionsAsync)
      .mockResolvedValue({ granted: true, ...details } as never);
  }

  test("until the recording has a line", async () => {
    phone({ ios: { accuracy: "full" } });
    const view = await render(<GolfSignal track={at(0)} />);
    expect(screen.getByText("Finding your position…")).toBeOnTheScreen();
    await view.rerender(<GolfSignal track={at(1)} />);
    expect(screen.getByTestId("golf-signal")).toBeOnTheScreen();
    await view.rerender(<GolfSignal track={at(2)} />);
    expect(screen.queryByTestId("golf-signal")).toBeNull();
  });

  test.each([{ ios: { accuracy: "reduced" } }, { android: { accuracy: "coarse" } }])(
    "«Precise Location» off is said, with Settings: %j",
    async (details) => {
      phone(details);
      await render(<GolfSignal track={at(0)} />);
      await act(async () => {});
      expect(screen.getByText(/^Precise Location is off\./)).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Open Settings" })).toBeOnTheScreen();
    },
  );
});

/** Three holes: two strokes on each, none with a par. */
function withoutPars(): GolfUnderWay {
  let round = newGolfRound(T0, 9);
  for (const number of [1, 2, 3]) {
    round = golfPutt(golfStroke(goToHole(round, number)));
  }
  return round;
}

const RUN: SavedRun = { version: 1, route: [], track: at(3), status: "stopped" };

describe("strokes without a par", () => {
  test("the end says it and sets the pars, one hole after the other", async () => {
    saveGolfRound(withoutPars());
    await render(<GolfEnd run={RUN} now={now} />);
    expect(screen.getByTestId("golf-missing-pars")).toHaveTextContent(
      GOLF_MISSING_PARS,
    );
    for (const [hole, par] of [
      [1, 4],
      [2, 3],
      [3, 5],
    ]) {
      expect(screen.getByTestId(`golf-pars-${hole}`)).toBeOnTheScreen();
      await press(`Par ${par}`);
    }
    expect(screen.queryByTestId("golf-missing-pars")).toBeNull();
    expect(screen.queryByTestId("golf-pars-4")).toBeNull();
    const round = loadGolfRound();
    expect(round !== null && golfRequest(round).holes.map((hole) => hole.par)).toEqual([
      4, 3, 5,
    ]);
    // A par set wrong is touched and set again.
    await press("Hole 2. Par 3");
    await press("Par 4");
    expect(loadGolfRound()?.holes[1].par).toBe(4);
  });

  test("«Save» asks, and goes on only with «Save anyway»", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const onSave = jest.fn();
    const round = withoutPars();
    saveGolfRound(round);
    expect(askMissingPars(RUN, onSave, now())).toBe(true);
    const buttons = alert.mock.calls[0][2] as AlertButton[];
    expect(buttons.map((one) => one.text)).toEqual(["Set the par", "Save anyway"]);
    buttons[0].onPress?.();
    expect(onSave).not.toHaveBeenCalled();
    expect(loadGolfRound()).toEqual(round);
    buttons[1].onPress?.();
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  test("nothing is asked with every par set, nor for a run of another time", () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    let round = withoutPars();
    saveGolfRound(round);
    const later = {
      ...RUN,
      track: {
        ...RUN.track,
        fixes: RUN.track.fixes.map((fix) => ({
          ...fix,
          timeMs: fix.timeMs + 1440 * MIN,
        })),
      },
    };
    expect(askMissingPars(later, jest.fn(), now() + 1440 * MIN)).toBe(false);
    for (const number of holesWithoutPar(round)) {
      round = setGolfPar(round, number, 4);
    }
    saveGolfRound(round);
    expect(askMissingPars(RUN, jest.fn(), now())).toBe(false);
    expect(alert).not.toHaveBeenCalled();
  });
});

describe("the hole left half way", () => {
  /** Four strokes on the first par 4, then only the drive on the second. */
  function rained(): GolfUnderWay {
    let round = newGolfRound(T0, 9, {}, { 1: 4, 2: 4 });
    for (let i = 0; i < 3; i += 1) {
      round = golfStroke(round);
    }
    return golfStroke(goToHole(golfPutt(round), 2));
  }

  test("it counts for nothing until the player says so", async () => {
    saveGolfRound(rained());
    await render(<GolfEnd run={RUN} now={now} />);
    expect(screen.getByTestId("golf-unfinished")).toHaveTextContent(/^Not finished/);
    expect(screen.getByTestId("golf-to-par")).toHaveTextContent("Even par");
    expect(screen.getByLabelText("Birdies or better: 0")).toBeOnTheScreen();
    const before = loadGolfRound();
    expect(before !== null && golfRequest(before).holes).toHaveLength(1);
    await press("Count this hole");
    expect(screen.queryByTestId("golf-unfinished")).toBeNull();
    expect(screen.getByLabelText("Birdies or better: 1")).toBeOnTheScreen();
    const after = loadGolfRound();
    expect(after !== null && golfRequest(after).holes).toHaveLength(2);
  });

  test("a birdie with its putt counts, on the last hole too", () => {
    const round = endGolf(golfPutt(golfStroke(rained())), now());
    expect(unfinishedHole(round)).toBeNull();
    expect(playedHoles(round)).toHaveLength(2);
  });

  test("the hole of the last stroke, even with another one on screen", () => {
    expect(unfinishedHole(endGolf(goToHole(rained(), 1), now()))).toBe(2);
    expect(unfinishedHole(rained())).toBeNull();
  });

  test("corrected by hand it is a hole played; another one stopped on later is not", () => {
    const round = golfAdjust(endGolf(rained(), now()), 2, "strokes", 1);
    expect(unfinishedHole(round)).toBeNull();
    // «Keep running», then the drive of the third.
    const on = setGolfPar({ ...round, endedMs: null }, 3, 4);
    const third = endGolf(golfStroke(goToHole(on, 3)), now());
    expect(unfinishedHole(third)).toBe(3);
    expect(unfinishedHole(countHole(third, 3))).toBeNull();
  });
});
