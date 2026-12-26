import { requireOptionalNativeModule } from "expo";

/** One reading of the headphones' sensors: angles in degrees, rotation in
 * degrees a second, accelerations in g, `t` in seconds since the phone
 * started. `side` is the headphone iOS chose to read. */
export type HeadphoneSample = {
  t: number;
  rollDeg: number;
  pitchDeg: number;
  yawDeg: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  accX: number;
  accY: number;
  accZ: number;
  gravX: number;
  gravY: number;
  gravZ: number;
  side: "left" | "right" | "unknown";
};

export type HeadphonePermission =
  "authorized" | "denied" | "restricted" | "notDetermined";

export type Subscription = { remove(): void };

/**
 * The motion sensors of the AirPods (TASK-627, the trial): the Swift
 * module in `ios/`. Null on a build without it (Expo Go, Android, the
 * tests, the builds before it): the trial screen then is not shown.
 */
export type NativeHeadphoneMotion = {
  isAvailable(): boolean;
  permission(): HeadphonePermission;
  start(): boolean;
  stop(): void;
  addListener(
    event: "onSample",
    listener: (sample: HeadphoneSample) => void,
  ): Subscription;
  addListener(
    event: "onConnection",
    listener: (change: { connected: boolean }) => void,
  ): Subscription;
};

export function nativeHeadphoneMotion(): NativeHeadphoneMotion | null {
  return requireOptionalNativeModule<NativeHeadphoneMotion>("MuWHeadphoneMotion");
}
