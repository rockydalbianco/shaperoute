import { flowMetrics, reportLines, sportReport } from "./report";
import { series, swing } from "./testSeries";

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
  const report = sportReport(series(40, (t) => ({ rollDeg: swing(t, 30, 4) })));
  expect(Object.keys(report)).toEqual([
    "flow",
    "ski",
    "run",
    "bike",
    "gym",
    "yoga",
    "paddle",
    "paraglide",
  ]);
  expect(report.flow.samplesASecond).toBeCloseTo(25, 6);
  expect(report.ski.turns).toBe(20);
  expect(report.run.steps).toBe(0);
  expect(report.gym.reps).toBe(0);
  expect(report.paddle.strokes).toBe(0);
});

test("the lines to print: a sport a line, numbers with two decimals", () => {
  const lines = reportLines(sportReport(series(10)));
  expect(lines).toHaveLength(8);
  expect(lines[0]).toBe(
    "flow: samples 251, durationS 10, samplesASecond 25, holes 0, longestHoleS 0",
  );
  expect(lines[5]).toBe("yoga: swayDeg 0, rotationDps 0, stillShare 1");
});
