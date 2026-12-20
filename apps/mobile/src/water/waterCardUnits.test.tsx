/**
 * The run card on the water (TASK-533 part B2b, ADR-0428): under sail the
 * distance is in nautical miles and the speeds in knots, on the card, on
 * «Compass», on «Data» and in its splits; on a windsurf and with a kite
 * the speeds are in knots and the distance in km or miles; a surf session
 * keeps km/h. None of the four shows the metres climbed. A run and a ride
 * are as before.
 */
import type { LatLon } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useEffect, useState } from "react";

import {
  controlRun,
  type RunSession,
  setAutoPause,
  setVoice,
  skipCountdown,
} from "../navigation/runControl";
import {
  addFix,
  emptyTrack,
  type Track,
  type TrackFix,
} from "../navigation/trackRecorder";
import { clearRun, startRun } from "../navigation/trackStore";
import { defaultLayout, kindsFor, layoutFrom, type TileSport } from "../runTiles/tiles";
import { tileValue } from "../runTiles/tileValues";
import { CompassLine } from "../screens/CompassLine";
import { RunCard } from "../screens/RunDashboard";
import { RunGrid, type RunNumbers, RunStrip, useRunNumbers } from "../screens/RunPanel";
import { saveSport, type Sport } from "../settings/sport";
import { saveUnitsChoice } from "../units/units";

jest.mock("../i18n/language", () => ({
  ...jest.requireActual<typeof import("../i18n/language")>("../i18n/language"),
  appLanguage: jest.fn(() => "en"),
}));
jest.mock("expo-speech", () => ({
  speak: jest.fn(),
  stop: jest.fn(),
  getAvailableVoicesAsync: jest.fn(async () => []),
}));
jest.mock("expo-brightness", () => ({
  getBrightnessAsync: jest.fn(() => Promise.resolve(0.6)),
  setBrightnessAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

const START: LatLon = [43.7, 10.3];
/** A metre north in degrees. */
const METRE = 1 / 111_194;
const NOW = Date.UTC(2026, 6, 10, 10, 0, 0);

/** 4 km north, the first 2 km at 5 m/s (9.7 kn, 18.0 km/h) and the rest at
 * 4 m/s (7.8 kn, 14.4 km/h), a fix every 20 m, the last one now. */
function outing(): TrackFix[] {
  const secondsAt = (m: number) => (m <= 2000 ? m / 5 : 400 + (m - 2000) / 4);
  const total = secondsAt(4000);
  const fixes: TrackFix[] = [];
  for (let m = 0; m <= 4000; m += 20) {
    fixes.push({
      point: [START[0] + m * METRE, START[1]],
      timeMs: NOW - (total - secondsAt(m)) * 1000,
      accuracyM: 5,
    });
  }
  return fixes;
}

/** A free outing as the recording hooks make it: the four borrow a
 * ride's numbers («cycling»), the sport of «Settings» says the rest. */
function LiveOuting({ fixes }: { fixes: TrackFix[] }) {
  const [track, setTrack] = useState<Track>(emptyTrack);
  useEffect(() => {
    const recorder = startRun([], Date.now());
    const session: RunSession = controlRun(recorder, {
      onChange: () => setTrack(recorder.track()),
      say: () => {},
    });
    skipCountdown();
    const gps = (fix: TrackFix) => {
      session.onFix(fix, false);
      setTrack(recorder.track());
    };
    fixes.forEach(gps);
    return () => session.end();
  }, [fixes]);
  return <RunCard track={track} live onStop={() => {}} activity="cycling" />;
}

async function chooseSport(sport: Sport): Promise<void> {
  await act(async () => {
    saveSport(sport);
  });
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW, doNotFake: ["queueMicrotask", "nextTick"] });
  clearRun();
  setAutoPause(false);
  setVoice(false);
});

afterEach(async () => {
  jest.useRealTimers();
  await chooseSport("run");
});

/** The card and the paused grid of `track` as `sport` writes them. */
function Numbers({
  sport,
  track,
}: {
  sport: Parameters<typeof useRunNumbers>[4];
  track: Track;
}) {
  const numbers = useRunNumbers(track, false, undefined, "cycling", sport);
  return (
    <>
      <RunStrip numbers={numbers} />
      <RunGrid numbers={numbers} />
      <CompassLine numbers={numbers} />
    </>
  );
}

const track = () => outing().reduce(addFix, emptyTrack());

test("under sail the card is in nautical miles and knots, with no climb", async () => {
  await render(<Numbers sport="sailing" track={track()} />);
  // 4000 m are 2.16 NM; the last stretch at 4 m/s is 7.8 kn.
  expect(screen.getByLabelText("Distance: 2.16 NM")).toBeOnTheScreen();
  expect(screen.getAllByLabelText("Speed now: 7.8 kn")).toHaveLength(2);
  expect(screen.getByLabelText("Distance: 2.16 NM, Time: 15:00")).toBeOnTheScreen();
  expect(screen.queryByText("km")).toBeNull();
  expect(screen.queryByText("Elev. gain")).toBeNull();
});

test.each(["windsurfing", "kitesurfing"] as const)(
  "%s: knots, and the distance in km",
  async (sport) => {
    await render(<Numbers sport={sport} track={track()} />);
    expect(screen.getByLabelText("Distance: 4.00 km")).toBeOnTheScreen();
    expect(screen.getAllByLabelText("Speed now: 7.8 kn")).toHaveLength(2);
    expect(screen.queryByText("NM")).toBeNull();
    expect(screen.queryByText("Elev. gain")).toBeNull();
  },
);

test("a surf session keeps km/h, and has no climb either", async () => {
  await render(<Numbers sport="surfing" track={track()} />);
  expect(screen.getByLabelText("Distance: 4.00 km")).toBeOnTheScreen();
  expect(screen.getAllByLabelText("Speed now: 14.4 km/h")).toHaveLength(2);
  expect(screen.queryByText("kn")).toBeNull();
  expect(screen.queryByText("Elev. gain")).toBeNull();
});

test("a run and a ride are as before: km, their paces, the climb", async () => {
  function Both() {
    const ride = useRunNumbers(track(), false, undefined, "cycling", "cycling");
    const run = useRunNumbers(track(), false, undefined, "running", "running");
    return (
      <>
        <RunStrip numbers={ride} />
        <RunGrid numbers={ride} />
        <RunStrip numbers={run} />
        <RunGrid numbers={run} />
      </>
    );
  }
  await render(<Both />);
  expect(screen.getAllByLabelText("Distance: 4.00 km")).toHaveLength(2);
  expect(screen.getAllByLabelText("Speed now: 14.4 km/h")).toHaveLength(2);
  expect(screen.getAllByLabelText("Pace now: 4:10 /km")).toHaveLength(2);
  expect(screen.getAllByText("Elev. gain")).toHaveLength(2);
  expect(screen.queryByText("NM")).toBeNull();
  expect(screen.queryByText("kn")).toBeNull();
});

test("under sail «Data» has nautical miles large and splits of a nautical mile in knots", async () => {
  await chooseSport("sail");
  await render(<LiveOuting fixes={outing()} />);
  expect(screen.getByLabelText("Distance: 2.16 NM")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("tab", { name: "Data" }));
  expect(screen.getAllByLabelText("Distance: 2.16 NM").length).toBeGreaterThan(0);
  expect(screen.queryByText("kilometres")).toBeNull();
  // A nautical mile all at 5 m/s, then one of 148 m at 5 and 1704 at 4.
  expect(screen.getByLabelText("1 NM: 9.7 kn")).toBeOnTheScreen();
  expect(screen.getByLabelText("2 NM: 7.9 kn, -1.8")).toBeOnTheScreen();
  expect(screen.queryByLabelText(/^Kilometre/)).toBeNull();
  expect(screen.queryByText("Km")).toBeNull();
  expect(screen.queryByText("Elev. gain")).toBeNull();
});

test("on a windsurf «Data» has splits of a kilometre in knots, a mile with miles", async () => {
  await chooseSport("windsurf");
  await render(<LiveOuting fixes={outing()} />);
  await fireEvent.press(screen.getByRole("tab", { name: "Data" }));
  expect(screen.getByLabelText("Kilometre 2: 9.7 kn, 0.0")).toBeOnTheScreen();
  expect(screen.getByLabelText("Kilometre 3: 7.8 kn, -1.9")).toBeOnTheScreen();
  expect(screen.queryByText("Elev. gain")).toBeNull();
  await act(async () => {
    saveUnitsChoice("mi");
  });
  try {
    // 1609 m at 5 m/s: the first mile.
    expect(screen.getByLabelText("Mile 1: 9.7 kn")).toBeOnTheScreen();
  } finally {
    await act(async () => {
      saveUnitsChoice("phone");
    });
  }
});

test("a surf session's «Data» keeps km/h in its splits", async () => {
  await chooseSport("surf");
  await render(<LiveOuting fixes={outing()} />);
  await fireEvent.press(screen.getByRole("tab", { name: "Data" }));
  expect(screen.getByLabelText("Kilometre 2: 18.0 km/h, 0.0")).toBeOnTheScreen();
  expect(screen.getByLabelText("Kilometre 3: 14.4 km/h, -3.6")).toBeOnTheScreen();
  expect(screen.queryByText("Elev. gain")).toBeNull();
});

test("under sail, before the first nautical mile, no line about kilometres", async () => {
  await chooseSport("sail");
  await render(<LiveOuting fixes={outing().slice(0, 20)} />);
  await fireEvent.press(screen.getByRole("tab", { name: "Data" }));
  expect(screen.getAllByText("NM").length).toBeGreaterThan(0);
  expect(screen.queryByText("Km")).toBeNull();
  expect(screen.queryByText("Your first kilometre will show here.")).toBeNull();
});

const RUN: TileSport = { paddle: false, swim: false, energy: true };
const WATER: TileSport = { ...RUN, water: true };

test("the tiles on the water have no climb, a run's are as before", () => {
  expect(kindsFor(WATER)).not.toContain("climb");
  expect(kindsFor(WATER)).toContain("lastSplit");
  expect(kindsFor(RUN)).toEqual(kindsFor({ ...RUN, water: false }));
  expect(kindsFor(RUN)).toContain("climb");
  // A layout kept with the climb loses it on the water.
  const kept = defaultLayout(RUN);
  expect(layoutFrom(kept, WATER)?.tiles.map((tile) => tile.kind)).not.toContain(
    "climb",
  );
});

test("the distance tile says nautical miles under sail", () => {
  const numbers: RunNumbers = {
    km: "2.16",
    units: "km",
    ride: true,
    paddle: false,
    swim: false,
    knots: true,
    nautical: true,
    water: true,
    average: "8.6",
    recent: "7.8",
    lastKm: "7.8",
    pace500: "–",
    pace100: "–",
    time: "15:00",
    climb: "0",
    energy: "300",
    toGo: null,
    eta: null,
  };
  expect(tileValue("distance", numbers, null, undefined)).toMatchObject({
    value: "2.16",
    unit: "NM",
    spoken: "Distance: 2.16 NM",
  });
  const { nautical: _nautical, ...windsurf } = numbers;
  expect(
    tileValue("distance", { ...windsurf, km: "4.00" }, null, undefined),
  ).toMatchObject({
    unit: "km",
  });
});
