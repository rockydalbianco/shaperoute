import type { MotionSample } from "./sample";

/** `seconds` of samples at 25 a second for the tests: at rest, with what
 * `at(t)` changes. */
export function series(
  seconds: number,
  at: (t: number) => Partial<MotionSample> = () => ({}),
): MotionSample[] {
  return Array.from({ length: Math.round(seconds * 25) + 1 }, (_, index) => {
    const t = index / 25;
    return {
      t,
      rollDeg: 0,
      pitchDeg: 0,
      yawDeg: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      accX: 0,
      accY: 0,
      accZ: 0,
      gravX: 0,
      gravY: 0,
      gravZ: -1,
      side: "left" as const,
      ...at(t),
    };
  });
}

/** A swing of ±`amplitude` every `periodS`. */
export function swing(t: number, amplitude: number, periodS: number): number {
  return amplitude * Math.sin((2 * Math.PI * t) / periodS);
}
