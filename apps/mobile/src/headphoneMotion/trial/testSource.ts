import type { MotionSample } from "../sports/sample";
import type { MotionSource } from "./source";

type Listener<T> = (value: T) => void;

/** The headphones of the tests: `emit` plays a sample, `connect` the news
 * of the headphones. */
export function fakeSource(available = true) {
  const onSample = new Set<Listener<MotionSample>>();
  const onConnection = new Set<Listener<{ connected: boolean }>>();
  const source: MotionSource = {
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
    source,
    emit: (sample: MotionSample) => onSample.forEach((listener) => listener(sample)),
    connect: (connected: boolean) =>
      onConnection.forEach((listener) => listener({ connected })),
    listeners: () => onSample.size + onConnection.size,
  };
}
