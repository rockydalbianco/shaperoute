import { render, screen } from "@testing-library/react-native";

import { startedLabel } from "../activities/activityText";
import {
  TracklessFacts,
  tracklessFigures,
  tracklessTitle,
  type TracklessWorkout,
} from "./TracklessFacts";

// The tile over the form of a workout with no route (TASK-672): sport and
// app, when it began, how long, and distance and calories only if Health
// has them.

const START = Date.UTC(2026, 11, 6, 7, 0);

const GYM: TracklessWorkout = {
  sport: "gym",
  sourceName: "Apple Watch",
  startMs: START,
  endMs: START + 45 * 60_000,
  metres: null,
  kcal: 310.4,
};

test("the title is the sport and the app that wrote it", () => {
  expect(tracklessTitle(GYM)).toBe("Gym · Apple Watch");
  expect(tracklessTitle({ ...GYM, sourceName: null })).toBe("Gym");
});

test("the figures are the time, then the distance and the calories Health has", () => {
  expect(tracklessFigures(GYM)).toBe("45 min · 310 kcal");
  expect(tracklessFigures({ ...GYM, kcal: null })).toBe("45 min");
  expect(tracklessFigures({ ...GYM, sport: "swimming", metres: 1200 })).toBe(
    "45 min · 1.20 km · 310 kcal",
  );
});

test("a distance or calories of zero are not written", () => {
  expect(tracklessFigures({ ...GYM, metres: 0, kcal: 0 })).toBe("45 min");
});

test("a workout that ends before it begins is written as the shortest time", () => {
  expect(tracklessFigures({ ...GYM, endMs: START - 1000, kcal: null })).toBe("1 min");
});

test("the tile shows the three lines and the sport's sign", async () => {
  await render(<TracklessFacts workout={GYM} />);
  expect(screen.getByTestId("trackless-facts")).toBeTruthy();
  expect(screen.getByText("Gym · Apple Watch")).toBeTruthy();
  expect(screen.getByText(startedLabel(new Date(START).toISOString()))).toBeTruthy();
  expect(screen.getByText("45 min · 310 kcal")).toBeTruthy();
});
