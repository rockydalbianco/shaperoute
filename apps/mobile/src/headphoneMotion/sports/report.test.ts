import { flowMetrics, metricsOf, reportLines, SPORTS, sportReport } from "./report";
import { motion } from "./testMotion";
import { series } from "./testSeries";

// Everything the calculations say of one recording (TASK-627).

test("the flow: samples a second and the holes", () => {
  const samples = series(10).filter((sample) => sample.t < 4 || sample.t >= 6);
  const flow = flowMetrics(samples);
  expect(flow.samples).toBe(201);
  expect(flow.durationS).toBeCloseTo(10, 6);
  expect(flow.samplesASecond).toBeCloseTo(20, 6);
  expect(flow.holes).toBe(1);
  expect(flow.longestHoleS).toBeCloseTo(2.04, 6);
  expect(flowMetrics([])).toEqual({
    samples: 0,
    durationS: 0,
    samplesASecond: 0,
    holes: 0,
    longestHoleS: 0,
  });
});

test("a recording of ski turns: every sport's numbers, the ski's own right", () => {
  const samples = motion(40, (t) => ({
    rollDeg: 30 * Math.sin((2 * Math.PI * t) / 4),
    headingDeg: -25 * Math.cos((2 * Math.PI * t) / 4),
  }));
  const report = sportReport(samples);
  expect(Object.keys(report)).toEqual([
    "flow",
    "ski",
    "run",
    "bike",
    "gym",
    "yoga",
    "paddle",
    "paraglide",
    "quality",
    "activity",
    "verdict",
  ]);
  expect(report.flow.samplesASecond).toBeCloseTo(25, 6);
  expect(report.ski.turns).toBe(20);
  expect(report.run.steps).toBe(0);
  expect(report.gym.reps).toBe(0);
  expect(report.quality.rateHz).toBeCloseTo(25, 6);
  expect(report.activity.stretches).toBe(1);
  expect(report.verdict).toBe("good");
  // One sport alone gives what the whole report gives for it.
  expect(metricsOf("ski", samples)).toEqual(report.ski);
  expect(metricsOf("paddle", samples)).toEqual(report.paddle);
  expect(SPORTS).toEqual(Object.keys(report).slice(1, 8));
});

test("the lines to print: a sport a line, numbers with two decimals", () => {
  const lines = reportLines(sportReport(series(10)));
  expect(lines).toHaveLength(11);
  expect(lines[0]).toBe(
    "flow: samples 251, durationS 10, samplesASecond 25, holes 0, longestHoleS 0",
  );
  expect(lines[5]).toBe("yoga: swayDeg 0, rotationDps 0, stillShare 1");
  expect(lines[9]).toBe("activity: activeS 0, activeShare 0, stretches 0, longestS 0");
  // Made-up samples that never tremble: a sensor that stood still.
  expect(lines[10]).toBe("verdict: broken");
});
