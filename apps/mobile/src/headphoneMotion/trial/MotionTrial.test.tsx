import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

import { parseMotionCsv } from "../sports/csvSamples";
import { motion } from "../sports/testMotion";
import { MotionTrial, TRIAL_AWAKE_TAG } from "./MotionTrial";
import { memoryShelf } from "./shelf";
import { fakeSource } from "./testSource";

// The new trial screen of the AirPods' sensors (TASK-627).

jest.mock("expo-file-system", () => ({}));
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

const NOW = () => new Date(2026, 11, 26, 10, 15, 0);
/** The black screen of pocket mode, by what it says to a screen reader. */
const COVER = "Pocket mode. Hold for 2 seconds to leave.";
const TURN = (2 * Math.PI) / 4;

/** Forty seconds of ski turns, as a headphone in a boot reads them. */
const DESCENT = motion(40, (t) => ({
  rollDeg: 30 * Math.sin(TURN * t),
  headingDeg: (-40 / TURN) * Math.cos(TURN * t),
  pitchDeg: 15,
}));

beforeEach(() => {
  jest.mocked(activateKeepAwakeAsync).mockClear();
  jest.mocked(deactivateKeepAwake).mockClear();
});

function shown(over: Partial<Parameters<typeof MotionTrial>[0]> = {}) {
  const fake = fakeSource();
  const shelf = memoryShelf();
  const share = jest.fn(async () => {});
  return {
    fake,
    shelf,
    share,
    tree: render(
      <MotionTrial
        motion={fake.source}
        shelf={shelf}
        share={share}
        now={NOW}
        {...over}
      />,
    ),
  };
}

test("a ski descent in a boot: live numbers, the verdict, the sport's lines, the file kept", async () => {
  const { fake, shelf, share, tree } = shown();
  await tree;
  expect(screen.getByTestId("motion-trial-state")).toHaveTextContent(
    /Permission: authorized · Headphones: no news yet/,
  );
  // Ski in a boot is what the trial is for: chosen from the start.
  expect(screen.getByRole("button", { name: "ski" })).toBeSelected();
  expect(screen.getByRole("button", { name: "boot" })).toBeSelected();
  await fireEvent.press(screen.getByRole("button", { name: "Start" }));
  expect(fake.source.start).toHaveBeenCalledTimes(1);
  expect(activateKeepAwakeAsync).toHaveBeenCalledWith(TRIAL_AWAKE_TAG);
  expect(screen.getByTestId("motion-trial-live")).toHaveTextContent(
    /Waiting for the first sample…/,
  );
  await act(async () => {
    fake.connect(true);
    DESCENT.forEach(fake.emit);
  });
  expect(screen.getByTestId("motion-trial-state")).toHaveTextContent(
    /Headphones: connected/,
  );
  const live = screen.getByTestId("motion-trial-live");
  expect(live).toHaveTextContent(/0:40/);
  expect(live).toHaveTextContent(/1001 samples · 25 in the last second · left/);
  expect(live).toHaveTextContent(
    /Tilt from the start \d+\.\d° · turning \d+\.\d°\/s (left|right) · 1\.0 g/,
  );
  // A tap is not enough to stop: a phone in a pocket taps by itself.
  await fireEvent.press(screen.getByRole("button", { name: "Hold to stop" }));
  expect(fake.source.stop).not.toHaveBeenCalled();
  expect(
    screen.getByText("Keep your finger on it for a second to stop."),
  ).toBeOnTheScreen();
  await fireEvent(screen.getByRole("button", { name: "Hold to stop" }), "longPress");
  expect(fake.source.stop).toHaveBeenCalled();
  expect(deactivateKeepAwake).toHaveBeenCalledWith(TRIAL_AWAKE_TAG);

  const result = screen.getByTestId("motion-trial-result");
  expect(result).toHaveTextContent(/Good flow/);
  expect(result).toHaveTextContent(/1001 samples in 40\.0 s · 25\.0 a second/);
  expect(result).toHaveTextContent(/No holes: the headphone sent all the time\./);
  const sport = screen.getByTestId("motion-trial-sport");
  expect(sport).toHaveTextContent(/Read as ski \(provisional thresholds\):/);
  expect(sport).toHaveTextContent(/Turns from the lean: 20 \(10 left · 10 right\)/);
  expect(sport).toHaveTextContent(/Left and right told by the turning/);
  // Only the chosen sport: no other sport's numbers.
  expect(sport).not.toHaveTextContent(/Strokes|Repetitions|Steps/);

  const name = "airpods-ski-boot-20261226-101500.csv";
  expect(result).toHaveTextContent(new RegExp(`Kept on this phone as ${name}`));
  expect(shelf.list()).toEqual([name]);
  expect(parseMotionCsv(shelf.read(name) ?? "").samples).toHaveLength(1001);
  await fireEvent.press(screen.getByRole("button", { name: "Share CSV" }));
  expect(share).toHaveBeenCalledWith(shelf.uriOf(name));
});

test("another sport and place go in the name and in the lines", async () => {
  const { fake, shelf, tree } = shown();
  await tree;
  await fireEvent.press(screen.getByRole("button", { name: "paddle" }));
  await fireEvent.press(screen.getByRole("button", { name: "ear" }));
  await fireEvent.press(screen.getByRole("button", { name: "Start" }));
  // While it records the choices cannot be changed.
  expect(screen.getByRole("button", { name: "ski" })).toBeDisabled();
  await act(async () => {
    DESCENT.forEach(fake.emit);
  });
  await fireEvent(screen.getByRole("button", { name: "Hold to stop" }), "longPress");
  expect(screen.getByTestId("motion-trial-sport")).toHaveTextContent(
    /Read as paddle \(provisional thresholds\):.*Strokes: \d+/,
  );
  expect(shelf.list()).toEqual(["airpods-paddle-ear-20261226-101500.csv"]);
});

test("a flow that stops is said while recording, and in the verdict", async () => {
  jest.useFakeTimers();
  try {
    let clockMs = NOW().getTime();
    const { fake, tree } = shown({ now: () => new Date(clockMs) });
    await tree;
    await fireEvent.press(screen.getByRole("button", { name: "Start" }));
    await act(async () => {
      DESCENT.filter((sample) => sample.t <= 12).forEach(fake.emit);
    });
    expect(screen.queryByTestId("motion-trial-silent")).toBeNull();
    // Five seconds without a sample.
    clockMs += 5000;
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId("motion-trial-silent")).toHaveTextContent(
      "No samples for 5 s: the headphone stopped sending.",
    );
    // It comes back: the alarm goes at the next look.
    await act(async () => {
      DESCENT.filter((sample) => sample.t >= 30).forEach(fake.emit);
      jest.advanceTimersByTime(1000);
    });
    expect(screen.queryByTestId("motion-trial-silent")).toBeNull();
    await fireEvent(screen.getByRole("button", { name: "Hold to stop" }), "longPress");
    const result = screen.getByTestId("motion-trial-result");
    expect(result).toHaveTextContent(/Broken flow/);
    expect(result).toHaveTextContent(/Only 55% of the time has samples\./);
    expect(result).toHaveTextContent(
      /1 hole: the longest 18\.0 s, the first after 12\.0 s\./,
    );
  } finally {
    jest.useRealTimers();
  }
});

test("pocket: a black screen over the recording, which goes on; a hold gives the screen back", async () => {
  const { fake, shelf, tree } = shown();
  await tree;
  // Nothing to cover before a recording.
  expect(screen.queryByRole("button", { name: "Pocket" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Start" }));
  expect(screen.queryByLabelText(COVER)).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Pocket" }));
  const cover = screen.getByLabelText(COVER);
  // A tap on the black screen is nothing.
  await fireEvent.press(cover);
  expect(screen.getByLabelText(COVER)).toBeOnTheScreen();
  await act(async () => {
    DESCENT.forEach(fake.emit);
  });
  await fireEvent(screen.getByLabelText(COVER), "longPress");
  expect(screen.queryByLabelText(COVER)).toBeNull();
  // Everything that came under the cover was recorded.
  expect(screen.getByTestId("motion-trial-live")).toHaveTextContent(/1001 samples/);
  await fireEvent(screen.getByRole("button", { name: "Hold to stop" }), "longPress");
  expect(shelf.list()).toEqual(["airpods-ski-boot-20261226-101500.csv"]);
  expect(screen.queryByRole("button", { name: "Pocket" })).toBeNull();
});

test("nothing arriving after the start is said too", async () => {
  jest.useFakeTimers();
  try {
    let clockMs = NOW().getTime();
    const { tree } = shown({ now: () => new Date(clockMs) });
    await tree;
    await fireEvent.press(screen.getByRole("button", { name: "Start" }));
    expect(screen.queryByTestId("motion-trial-silent")).toBeNull();
    clockMs += 3000;
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId("motion-trial-silent")).toHaveTextContent(
      "Nothing after 3 s: is an AirPod connected and out of its case?",
    );
  } finally {
    jest.useRealTimers();
  }
});

test("a second recording does not throw the first away: both are kept, shared and deleted", async () => {
  let at = new Date(2026, 11, 26, 10, 15, 0);
  const { fake, shelf, share, tree } = shown({ now: () => at });
  await tree;
  for (const minute of [15, 20]) {
    at = new Date(2026, 11, 26, 10, minute, 0);
    await fireEvent.press(screen.getByRole("button", { name: "Start" }));
    await act(async () => {
      DESCENT.forEach(fake.emit);
    });
    await fireEvent(screen.getByRole("button", { name: "Hold to stop" }), "longPress");
  }
  const first = "airpods-ski-boot-20261226-101500.csv";
  const second = "airpods-ski-boot-20261226-102000.csv";
  expect(shelf.list()).toEqual([second, first]);
  const kept = screen.getByTestId("motion-trial-kept");
  expect(kept).toHaveTextContent(/Kept on this phone \(2\)/);
  expect(kept).toHaveTextContent(
    /ski · boot · 26\/12 10:20.*ski · boot · 26\/12 10:15/,
  );

  await fireEvent.press(
    screen.getByRole("button", { name: "Share ski · boot · 26/12 10:15" }),
  );
  expect(share).toHaveBeenCalledWith(shelf.uriOf(first));

  // Deleting asks a second tap.
  await fireEvent.press(
    screen.getByRole("button", { name: "Delete ski · boot · 26/12 10:15" }),
  );
  expect(shelf.list()).toHaveLength(2);
  await fireEvent.press(
    screen.getByRole("button", { name: "Delete ski · boot · 26/12 10:15 for good" }),
  );
  expect(shelf.list()).toEqual([second]);
  expect(screen.getByTestId("motion-trial-kept")).toHaveTextContent(
    /Kept on this phone \(1\)/,
  );
  // The one just made is still on the screen, with its share button.
  expect(screen.getByRole("button", { name: "Share CSV" })).toBeOnTheScreen();
  await fireEvent.press(
    screen.getByRole("button", { name: "Delete ski · boot · 26/12 10:20" }),
  );
  await fireEvent.press(
    screen.getByRole("button", { name: "Delete ski · boot · 26/12 10:20 for good" }),
  );
  expect(shelf.list()).toEqual([]);
  expect(screen.queryByTestId("motion-trial-kept")).toBeNull();
  expect(screen.queryByRole("button", { name: "Share CSV" })).toBeNull();
});

test("recordings kept before are there when the screen opens", async () => {
  const shelf = memoryShelf();
  shelf.write("airpods-run-ear-20261225-180000.csv", "t\n");
  const { tree } = shown({ shelf });
  await tree;
  expect(screen.getByTestId("motion-trial-kept")).toHaveTextContent(
    /Kept on this phone \(1\).*run · ear · 25\/12 18:00/,
  );
});

test("leaving the screen while it records keeps what was recorded", async () => {
  const { fake, shelf, tree } = shown();
  const rendered = await tree;
  expect(fake.listeners()).toBe(2);
  await fireEvent.press(screen.getByRole("button", { name: "Start" }));
  await act(async () => {
    DESCENT.forEach(fake.emit);
  });
  await rendered.unmount();
  expect(fake.listeners()).toBe(0);
  expect(fake.source.stop).toHaveBeenCalled();
  expect(deactivateKeepAwake).toHaveBeenCalledWith(TRIAL_AWAKE_TAG);
  expect(shelf.list()).toEqual(["airpods-ski-boot-20261226-101500.csv"]);
});

test("a phone or a build that cannot read the headphones says so", async () => {
  const fake = fakeSource(false);
  await render(<MotionTrial motion={fake.source} shelf={memoryShelf()} now={NOW} />);
  await fireEvent.press(screen.getByRole("button", { name: "Start" }));
  expect(
    screen.getByText(
      "Not available: this build or this phone cannot read the headphones.",
    ),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Start" })).toBeOnTheScreen();
  expect(activateKeepAwakeAsync).not.toHaveBeenCalled();
});

test("no samples: said plainly, nothing kept, nothing to share", async () => {
  const { shelf, tree } = shown();
  await tree;
  await fireEvent.press(screen.getByRole("button", { name: "Start" }));
  await fireEvent(screen.getByRole("button", { name: "Hold to stop" }), "longPress");
  const result = screen.getByTestId("motion-trial-result");
  expect(result).toHaveTextContent(/No samples/);
  expect(result).toHaveTextContent(/The headphones sent nothing\./);
  expect(screen.queryByTestId("motion-trial-sport")).toBeNull();
  expect(screen.queryByRole("button", { name: "Share CSV" })).toBeNull();
  expect(shelf.list()).toEqual([]);
});

test("a phone that will not keep the file says the recording is lost", async () => {
  const { fake, tree } = shown({ shelf: memoryShelf(true) });
  await tree;
  await fireEvent.press(screen.getByRole("button", { name: "Start" }));
  await act(async () => {
    DESCENT.forEach(fake.emit);
  });
  await fireEvent(screen.getByRole("button", { name: "Hold to stop" }), "longPress");
  expect(screen.getByTestId("motion-trial-result")).toHaveTextContent(
    /This phone would not keep the file: the recording is lost\./,
  );
  expect(screen.queryByRole("button", { name: "Share CSV" })).toBeNull();
});
