import { lying, motion } from "../sports/testMotion";
import { liveNumbers } from "./liveNumbers";

// What the trial screen says while it records (TASK-627).

test("before the first sample: nothing", () => {
  expect(liveNumbers([])).toBeNull();
});

test("tilted 35° and turning right at 20° a second, however the headphone lies", () => {
  for (const mount of [undefined, lying(40, 25, -70), lying(10, -89, 170)]) {
    const samples = motion(
      4,
      (t) => ({ rollDeg: t < 2 ? 0 : 35, headingDeg: 20 * t, upG: t > 3.9 ? 0.5 : 0 }),
      mount,
    );
    const live = liveNumbers(samples);
    expect(live?.count).toBe(101);
    expect(live?.elapsedS).toBeCloseTo(4, 6);
    expect(live?.lastSecond).toBe(25);
    expect(live?.tiltDeg ?? 0).toBeCloseTo(35, 3);
    expect(live?.turnDps ?? 0).toBeCloseTo(20, 2);
    expect(live?.loadG ?? 0).toBeCloseTo(1.5, 6);
    expect(live?.side).toBe("left");
  }
});

test("a flow in fits shows in the samples of the last second", () => {
  // Half a second of nothing in the last second: 9.04 … 9.20, then
  // 9.80 … 10.00.
  const samples = motion(10, () => ({})).filter(
    (sample) => sample.t < 9.21 || sample.t > 9.79,
  );
  expect(liveNumbers(samples)?.lastSecond).toBe(11);
  expect(liveNumbers(samples.slice(0, 1))?.lastSecond).toBe(1);
});
