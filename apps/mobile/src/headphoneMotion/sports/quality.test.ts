import { flowQuality, flowTroubles, flowVerdict } from "./quality";
import { motion } from "./testMotion";
import { series } from "./testSeries";

// How good the flow of a recording is (TASK-627).

/** A headphone that moves a little all the time, as a real one does. */
const alive = (seconds: number) =>
  motion(seconds, (t) => ({
    rollDeg: 5 * Math.sin(t * 1.7),
    pitchDeg: 3 * Math.sin(t * 2.3),
    headingDeg: 4 * Math.sin(t * 0.9),
  }));

test("no samples: empty", () => {
  const quality = flowQuality([]);
  expect(quality).toEqual({
    samples: 0,
    durationS: 0,
    rateHz: 0,
    coverage: 0,
    holes: 0,
    longestHoleS: 0,
    firstHoleAtS: -1,
    backSteps: 0,
    frozenS: 0,
    sideChanges: 0,
    gravityShare: 0,
  });
  expect(flowVerdict(quality)).toBe("empty");
});

test("a few seconds are too short to say", () => {
  expect(flowVerdict(flowQuality(alive(4)))).toBe("short");
});

test("a steady flow of a minute: good", () => {
  const quality = flowQuality(alive(60));
  expect(quality.samples).toBe(1501);
  expect(quality.rateHz).toBeCloseTo(25, 6);
  expect(quality.coverage).toBe(1);
  expect(quality.holes).toBe(0);
  expect(quality.firstHoleAtS).toBe(-1);
  expect(quality.frozenS).toBe(0);
  expect(quality.gravityShare).toBe(1);
  expect(flowTroubles(quality)).toEqual([]);
  expect(flowVerdict(quality)).toBe("good");
});

test("two short holes: still readable, and where the first one was", () => {
  const samples = alive(60).filter(
    (sample) => !(sample.t > 20 && sample.t < 21) && !(sample.t > 40 && sample.t < 42),
  );
  const quality = flowQuality(samples);
  expect(quality.holes).toBe(2);
  expect(quality.longestHoleS).toBeCloseTo(2, 6);
  expect(quality.firstHoleAtS).toBeCloseTo(20, 6);
  expect(quality.coverage).toBeCloseTo(0.95, 6);
  // The rate is the flow's own: the holes do not lower it.
  expect(quality.rateHz).toBeCloseTo(25, 6);
  expect(flowTroubles(quality)).toEqual(["holes"]);
  expect(flowVerdict(quality)).toBe("holes");
});

test("half the time missing: broken", () => {
  const quality = flowQuality(
    alive(60).filter((sample) => sample.t < 15 || sample.t > 45),
  );
  expect(quality.coverage).toBeCloseTo(0.5, 2);
  expect(flowTroubles(quality)).toEqual(["uncovered", "holes"]);
  expect(flowVerdict(quality)).toBe("broken");
});

test("a few samples a second: broken", () => {
  const quality = flowQuality(alive(60).filter((_, index) => index % 5 === 0));
  expect(quality.rateHz).toBeCloseTo(5, 6);
  expect(quality.holes).toBe(0);
  expect(flowVerdict(quality)).toBe("broken");
});

test("the same numbers over and over: the sensor stood still", () => {
  // Alive for 30 s, then the last sample again and again for 30 s more.
  const moving = alive(30);
  const last = moving[moving.length - 1];
  const stuck = series(30).map((sample) => ({ ...last, t: last.t + 0.04 + sample.t }));
  const quality = flowQuality([...moving, ...stuck]);
  expect(quality.frozenS).toBeGreaterThan(29.5);
  expect(quality.frozenS).toBeLessThan(30.5);
  expect(flowTroubles(quality)).toEqual(["frozen"]);
  expect(flowVerdict(quality)).toBe("broken");
});

test("the headphone read changes, a time that goes back, a gravity that is not one", () => {
  const samples = alive(60).map((sample, index) => ({
    ...sample,
    side: index < 700 ? ("left" as const) : ("right" as const),
  }));
  samples[100] = { ...samples[100], t: samples[99].t };
  const quality = flowQuality(samples);
  expect(quality.sideChanges).toBe(1);
  expect(quality.backSteps).toBe(1);
  expect(flowTroubles(quality)).toEqual(["sides", "time"]);
  expect(flowVerdict(quality)).toBe("holes");

  const light = flowQuality(
    alive(60).map((sample) => ({ ...sample, gravX: 0, gravY: 0, gravZ: -0.5 })),
  );
  expect(light.gravityShare).toBe(0);
  expect(flowVerdict(light)).toBe("broken");
});
