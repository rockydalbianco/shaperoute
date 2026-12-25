/**
 * The playing screen of golf (TASK-552 part N4): full screen once the holes
 * are chosen, the stroke and the putt to touch, the fairway, the par, the
 * holes back and forth, «Undo», the metres to the green while the GPS is
 * on; the round kept as before; behind golf's own switch.
 */
import courses from "@shaperoute/shared-types/fixtures/golf-courses.json";
import type { GolfCourses } from "@shaperoute/shared-types/src/golf";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, StyleSheet } from "react-native";

import { setCurrentOwner } from "../../account/currentOwner";
import {
  golfPutt,
  golfRequest,
  golfStroke,
  goToHole,
  type GolfUnderWay,
  newGolfRound,
} from "../../golf/golfState";
import { loadGolfRound, saveGolfRound } from "../../golf/golfStore";
import type { Track } from "../../navigation/trackRecorder";
import { FreeRunCard } from "../../screens/FreeRunScreen";
import { START_MS, trackOf } from "../../water/fakeTrack";
import { GolfPlay } from "./GolfPlay";
import { playsOnItsScreen } from "./playSports";

jest.mock("./courtPlayOn", () => ({ courtPlayOn: () => true }));
let mockGolfOn = true;
jest.mock("../../golf/golfOn", () => ({
  get GOLF_ON() {
    return mockGolfOn;
  },
}));
jest.mock("../../settings/useSport", () => ({ useSport: () => "golf" }));
jest.mock("../../watch/useWatch", () => ({ useWatch: () => null }));
jest.mock("expo-file-system", () => jest.requireActual("../memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const track: Track = trackOf([{ mps: 1, seconds: 60 }]);
const [LAKESIDE] = (courses as GolfCourses).courses;
const GREEN = LAKESIDE.holes[0].green!;
const PARS = { 1: 4, 2: 3, 3: 5 };

beforeEach(() => {
  files.clear();
  setCurrentOwner(7);
  mockGolfOn = true;
});

function card(props: Partial<Parameters<typeof FreeRunCard>[0]> = {}) {
  return <FreeRunCard running track={track} onStop={jest.fn()} {...props} />;
}

const round = (pars: Record<number, number> = PARS) =>
  newGolfRound(START_MS, 9, {}, pars);
const press = (name: string | RegExp) =>
  fireEvent.press(screen.getByRole("button", { name }));
const kept = () => loadGolfRound() as GolfUnderWay;

test("only with golf's own switch", () => {
  expect(playsOnItsScreen("golf")).toBe(true);
  mockGolfOn = false;
  expect(playsOnItsScreen("golf")).toBe(false);
});

test("off: the run's card as before, and nothing of golf", async () => {
  mockGolfOn = false;
  await render(card());
  expect(screen.getByTestId("run-card")).toBeOnTheScreen();
  for (const id of ["play-screen", "play-before", "golf-live", "golf-start"]) {
    expect(screen.queryByTestId(id)).toBeNull();
  }
});

test("a long round opened again: its hole, its strokes, the time of the track", async () => {
  let r = newGolfRound(START_MS, 18, { name: "Lakeside" }, PARS);
  for (let number = 1; number <= 14; number += 1) {
    r = golfPutt(golfStroke(golfStroke(goToHole(r, number))));
  }
  saveGolfRound(r);
  const hours = trackOf([{ mps: 1, seconds: 3 * 3600 }]);
  await render(card({ track: hours }));
  expect(screen.getByTestId("play-screen")).toBeOnTheScreen();
  expect(screen.getByText("Hole 14")).toBeOnTheScreen();
  expect(screen.getByLabelText("Stroke: 3")).toBeOnTheScreen();
  expect(screen.getByTestId("play-time")).toHaveTextContent(/^3:00:/);
  await press("Undo");
  expect(kept().holes[13]).toMatchObject({ strokes: 2, putts: 0 });
  expect(kept().holes.slice(0, 13)).toEqual(r.holes.slice(0, 13));
});

test("the sheet first, then the whole screen without the run's numbers", async () => {
  await render(card());
  expect(screen.getByTestId("play-before")).toBeOnTheScreen();
  expect(screen.queryByTestId("play-screen")).toBeNull();
  await press("Done");
  expect(screen.getByTestId("play-screen")).toBeOnTheScreen();
  expect(screen.getByText("Hole 1")).toBeOnTheScreen();
  for (const word of [/^km$/, /kilometres/, /\/km/, "Map"]) {
    expect(screen.queryByText(word)).toBeNull();
  }
});

test("strokes, putts and «Undo», kept and sent as before", async () => {
  saveGolfRound(round());
  await render(card());
  await press("Stroke: 0");
  await press("Stroke: 1");
  await press("Putt: 0");
  expect(screen.getByLabelText("Stroke: 3")).toBeOnTheScreen();
  expect(screen.getByLabelText("Putt: 1")).toBeOnTheScreen();
  const same = golfPutt(golfStroke(golfStroke(round())));
  expect(golfRequest(kept())).toEqual(golfRequest(same));
  await press("Undo");
  expect(screen.getByLabelText("Stroke: 2")).toBeOnTheScreen();
  expect(screen.getByLabelText("Putt: 0")).toBeOnTheScreen();
});

test("the fairway: one mark, taken back by a second touch, none on a par 3", async () => {
  saveGolfRound(round());
  await render(card());
  await press("Fairway missed");
  await press("Fairway hit");
  expect(screen.getByRole("button", { name: "Fairway hit" })).toBeSelected();
  expect(screen.getByRole("button", { name: "Fairway missed" })).not.toBeSelected();
  await press("Fairway hit");
  expect(kept().holes[0].fairwayHit).toBeNull();
  await press("Hole 2");
  expect(screen.getByLabelText("Hole 2. Par 3")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Fairway hit" })).toBeNull();
});

test("the holes: back and forth, no further than the first and the last", async () => {
  saveGolfRound(goToHole(round(), 8));
  await render(card());
  await press("Next hole");
  expect(screen.getByText("Hole 9")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Next hole" })).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Hole 10" })).toBeNull();
  await press("Previous hole");
  expect(kept().current).toBe(8);
});

test("a par not known is asked; one known is changed by touching the hole", async () => {
  saveGolfRound(round({ 1: 4 }));
  await render(card());
  expect(screen.queryByTestId("play-pars")).toBeNull();
  await fireEvent.press(screen.getByTestId("play-hole"));
  await press("Par 5");
  expect(screen.queryByTestId("play-pars")).toBeNull();
  expect(kept().holes[0].par).toBe(5);
  await press("Hole 2");
  expect(screen.getByTestId("play-pars")).toBeOnTheScreen();
  await press("Par 3");
  expect(kept().holes[1].par).toBe(3);
});

test("against the par: the holes before, not the one half way", async () => {
  let r = round();
  for (let i = 0; i < 6; i += 1) {
    r = golfStroke(r);
  }
  saveGolfRound(golfStroke(goToHole(r, 2)));
  await render(card());
  expect(screen.getByTestId("play-sets")).toHaveTextContent(/Par 3 +\+2/);
});

function play(props: Partial<Parameters<typeof GolfPlay>[0]> = {}) {
  return (
    <GolfPlay
      round={round()}
      update={jest.fn()}
      course={LAKESIDE}
      position={GREEN.middle}
      {...props}
    />
  );
}

test("the metres to the green, and none without the GPS or a green", async () => {
  const { rerender } = await render(play());
  expect(screen.getByLabelText("Middle: 0 m")).toBeOnTheScreen();
  await rerender(play({ position: null }));
  expect(screen.queryByTestId("play-green")).toBeNull();
  await rerender(play({ course: null }));
  expect(screen.queryByTestId("play-green")).toBeNull();
});

test("the GPS gone: the round goes on", async () => {
  saveGolfRound(round());
  const { rerender } = await render(card());
  await rerender(card({ running: false, track: { fixes: [], distanceM: 0 } }));
  await press("Stroke: 0");
  expect(kept().holes[0].strokes).toBe(1);
});

test("paused, no stroke counts", async () => {
  await render(play({ paused: true }));
  for (const name of ["Stroke: 0", "Putt: 0", "Fairway hit", "Undo"]) {
    expect(screen.getByRole("button", { name })).toBeDisabled();
  }
});

test("a screen reader hears the hole after each stroke", async () => {
  const say = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
  const { rerender } = await render(play());
  await rerender(play({ round: golfPutt(round()) }));
  expect(say).toHaveBeenCalledWith("Hole 1. Stroke: 1, Putt: 1");
});

test("on a low card the numbers get smaller instead of being cut", async () => {
  await render(play({ round: golfPutt(round()) }));
  const sizes = () =>
    screen
      .getAllByText("1")
      .map((one) => StyleSheet.flatten(one.props.style).fontSize as number);
  const [stroke, putt] = sizes();
  expect(putt).toBeLessThan(stroke);
  await fireEvent(screen.getByTestId("play-card"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 280, height: 90 } },
  });
  for (const size of sizes()) {
    expect(size).toBeLessThan(putt);
  }
});
