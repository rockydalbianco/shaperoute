/**
 * One reading of the AirPods' motion sensors (TASK-627), as the native
 * module of part A gives it: angles in degrees, rotation in degrees a
 * second, accelerations in g, `t` in seconds. Written here too, the same
 * shape, so these calculations do not wait for the native part.
 */
export type MotionSample = {
  t: number;
  rollDeg: number;
  pitchDeg: number;
  yawDeg: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  /** The user's acceleration, without gravity. */
  accX: number;
  accY: number;
  accZ: number;
  /** Gravity, about 1 g long, pointing down. */
  gravX: number;
  gravY: number;
  gravZ: number;
  side: "left" | "right" | "unknown";
};
