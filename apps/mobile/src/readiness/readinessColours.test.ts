import { color } from "../theme/tokens";
import { lossShare } from "./ReadinessPage";
import { inkOf, signalColour, signalSign, wordColour } from "./readinessColours";
import type { ReasonKey } from "./readinessScore";

const REASONS: readonly ReasonKey[] = [
  "sleep",
  "sleepWeek",
  "hrv",
  "restingHr",
  "load",
  "hardDays",
  "energy",
  "feeling",
];

test("each word takes its own colour", () => {
  expect(wordColour("train")).toBe(color.readiness.train);
  expect(wordColour("easy")).toBe(color.readiness.easy);
  expect(wordColour("rest")).toBe(color.readiness.rest);
});

test("the two signals of sleep, of the heart and of the load share a colour", () => {
  expect(signalColour("sleepWeek")).toBe(signalColour("sleep"));
  expect(signalColour("restingHr")).toBe(signalColour("hrv"));
  expect(signalColour("hardDays")).toBe(signalColour("load"));
  expect(signalColour("energy")).toBe(color.readiness.food);
  expect(signalColour("feeling")).toBe(color.readiness.feeling);
});

test("every signal has a sign of its own", () => {
  const signs = REASONS.map(signalSign);
  expect(new Set(signs).size).toBe(REASONS.length);
});

test("a word is written in its colour where it reads, else in the text's", () => {
  const ink = inkOf(color.readiness.train);
  expect([color.readiness.train, color.text]).toContain(ink);
});

test("a loss fills its bar in proportion, never past the end", () => {
  expect(lossShare("sleep", 0)).toBe(0);
  expect(lossShare("hardDays", 15)).toBeCloseTo(0.5);
  expect(lossShare("energy", 99)).toBe(1);
});
