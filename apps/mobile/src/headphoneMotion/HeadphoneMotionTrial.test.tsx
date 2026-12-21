import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { HeadphoneMotionTrial } from "./HeadphoneMotionTrial";
import { fakeHeadphones, sampleAt } from "./testSamples";

// The trial screen of the AirPods' sensors (TASK-627).

jest.mock("expo-file-system");
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));

const NOW = () => new Date(2026, 11, 21, 10, 15, 0);

test("start, samples, stop: the summary, and the file with the place in its name", async () => {
  const fake = fakeHeadphones();
  const share = jest.fn(async () => {});
  await render(<HeadphoneMotionTrial motion={fake.motion} share={share} now={NOW} />);
  expect(screen.getByTestId("headphone-motion-state")).toHaveTextContent(
    /Permission: authorized · Headphones: no news yet/,
  );
  await fireEvent.press(screen.getByRole("button", { name: "boot" }));
  await fireEvent.press(screen.getByRole("button", { name: "Start" }));
  expect(fake.motion.start).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId("headphone-motion-live")).toHaveTextContent(
    /Waiting for the first sample…/,
  );
  await act(async () => {
    fake.connect(true);
    fake.emit(sampleAt(10, { rollDeg: 20 }));
    fake.emit(sampleAt(10.04, { rollDeg: -20 }));
    fake.emit(sampleAt(12.04, { rollDeg: 0 }));
  });
  expect(screen.getByTestId("headphone-motion-state")).toHaveTextContent(
    /Headphones: connected/,
  );
  expect(screen.getByTestId("headphone-motion-live")).toHaveTextContent(
    /1 samples · left · roll 20\.0° · pitch 0\.0°/,
  );
  await fireEvent.press(screen.getByRole("button", { name: "Stop" }));
  expect(fake.motion.stop).toHaveBeenCalled();
  const summary = screen.getByTestId("headphone-motion-summary");
  expect(summary).toHaveTextContent(/3 samples in 2\.0 s · 1\.0 a second/);
  expect(summary).toHaveTextContent(/Holes: 1 · longest 2\.0 s/);
  expect(summary).toHaveTextContent(
    /Lean: left 20\.0° · right 20\.0° · 2 changes of side/,
  );
  // Every sport's numbers of the recording, one line each.
  const sports = screen.getByTestId("headphone-motion-sports");
  expect(sports).toHaveTextContent(/By sport \(provisional thresholds\):/);
  expect(sports).toHaveTextContent(/ski: turns \d+, /);
  expect(sports).toHaveTextContent(/gym: reps 0, /);
  expect(sports).toHaveTextContent(/paraglide: turnedLeftDeg 0, /);
  expect(sports).not.toHaveTextContent(/flow: /);
  await fireEvent.press(screen.getByRole("button", { name: "Share CSV" }));
  expect(share).toHaveBeenCalledTimes(1);
  expect(share).toHaveBeenCalledWith(
    expect.stringContaining("0.04,-20,"),
    "airpods-boot-20261221-101500.csv",
  );
});

test("a phone or a build that cannot read the headphones says so", async () => {
  const fake = fakeHeadphones(false);
  await render(<HeadphoneMotionTrial motion={fake.motion} now={NOW} />);
  await fireEvent.press(screen.getByRole("button", { name: "Start" }));
  expect(
    screen.getByText(
      "Not available: this build or this phone cannot read the headphones.",
    ),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Start" })).toBeOnTheScreen();
});

test("no samples: a summary of zeros and nothing to share", async () => {
  const fake = fakeHeadphones();
  await render(<HeadphoneMotionTrial motion={fake.motion} now={NOW} />);
  await fireEvent.press(screen.getByRole("button", { name: "Start" }));
  await fireEvent.press(screen.getByRole("button", { name: "Stop" }));
  expect(screen.getByTestId("headphone-motion-summary")).toHaveTextContent(
    /0 samples in 0\.0 s/,
  );
  expect(screen.queryByRole("button", { name: "Share CSV" })).toBeNull();
  expect(screen.queryByTestId("headphone-motion-sports")).toBeNull();
});

test("leaving the screen stops the sensors and its listeners", async () => {
  const fake = fakeHeadphones();
  const shown = await render(<HeadphoneMotionTrial motion={fake.motion} now={NOW} />);
  expect(fake.listeners()).toBe(2);
  await shown.unmount();
  expect(fake.listeners()).toBe(0);
  expect(fake.motion.stop).toHaveBeenCalled();
});
