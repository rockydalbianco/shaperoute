import type { MotionSample } from "../sports/sample";

export type Remover = { remove(): void };

/**
 * What the trial screen needs of the headphones (TASK-627): the native
 * module of part A has exactly this shape, so it is handed over as it is.
 * Written here, and not taken from the module, so the screen does not
 * wait for the native part to be in the app.
 */
export type MotionSource = {
  /** `authorized`, `denied`, `restricted` or `notDetermined`. */
  permission(): string;
  /** False when this build or this phone cannot read the headphones. */
  start(): boolean;
  stop(): void;
  addListener(event: "onSample", listener: (sample: MotionSample) => void): Remover;
  addListener(
    event: "onConnection",
    listener: (change: { connected: boolean }) => void,
  ): Remover;
};
