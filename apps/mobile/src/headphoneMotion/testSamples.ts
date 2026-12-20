import type {
  HeadphoneSample,
  NativeHeadphoneMotion,
} from "../../modules/headphone-motion";

/** A sample at rest at `t`, for the tests, with what `over` changes. */
export function sampleAt(
  t: number,
  over: Partial<HeadphoneSample> = {},
): HeadphoneSample {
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
    side: "left",
    ...over,
  };
}

type Listener<T> = (value: T) => void;

/** The module of the tests: `emit` plays a sample, `connect` the news of
 * the headphones. */
export function fakeHeadphones(available = true) {
  const onSample = new Set<Listener<HeadphoneSample>>();
  const onConnection = new Set<Listener<{ connected: boolean }>>();
  const motion: NativeHeadphoneMotion = {
    isAvailable: () => available,
    permission: () => "authorized",
    start: jest.fn(() => available),
    stop: jest.fn(),
    addListener: (event: "onSample" | "onConnection", listener: never) => {
      const listeners = (
        event === "onSample" ? onSample : onConnection
      ) as Set<unknown>;
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    },
  };
  return {
    motion,
    emit: (sample: HeadphoneSample) => onSample.forEach((listener) => listener(sample)),
    connect: (connected: boolean) =>
      onConnection.forEach((listener) => listener({ connected })),
    listeners: () => onSample.size + onConnection.size,
  };
}
