/**
 * An outing on the water on the screens of the recording (TASK-533 part B,
 * ADR-0428): over the numbers the top speed held ten seconds and a boat's
 * nautical miles, or a surf session's waves; the recording's speeds in
 * knots under sail, on a windsurf and with a kite; at the end the outing's
 * own card; the notice once for the four sports.
 */
import { render, screen } from "@testing-library/react-native";
import { Alert, Text } from "react-native";

import type { FreeRun } from "../navigation/freeRun";
import type { Track } from "../navigation/trackRecorder";
import { tileValue } from "../runTiles/tileValues";
import {
  FreeFinishBanner,
  FreeFinishCard,
  FreeRunCard,
} from "../screens/FreeRunScreen";
import { unitOf, useRunNumbers } from "../screens/RunPanel";
import type { Sport } from "../settings/sport";
import { saveUnitsChoice } from "../units/units";
import { trackOf } from "./fakeTrack";
import { OUT_NOTICE, OUT_NOTICE_TITLE, resetOutNotice } from "./outNotice";
import { WaterEnd, WAVES_ESTIMATE } from "./WaterEnd";
import { WaterLive } from "./WaterLive";
import { waterNumbers } from "./waterNumbers";
import type { WaterSport } from "./waterSport";

let mockSport: Sport = "sail";
jest.mock("../settings/useSport", () => ({ useSport: () => mockSport }));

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
jest.mock("expo-brightness", () => ({
  getBrightnessAsync: jest.fn(() => Promise.resolve(0.6)),
  setBrightnessAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

type Shown = { title: string; message: string; read: () => void };
const mockShown: Shown[] = [];
beforeEach(() => {
  jest.spyOn(Alert, "alert").mockImplementation((title, message, buttons) => {
    mockShown.push({
      title,
      message: message ?? "",
      read: () => buttons?.[0]?.onPress?.(),
    });
  });
});

afterEach(() => {
  mockSport = "sail";
  mockShown.length = 0;
  saveUnitsChoice("km");
});

/** Ten minutes at 5 m/s with a gust of twelve seconds at 8 m/s: 3096 m. */
function reach(): Track {
  return trackOf([
    { mps: 5, seconds: 300 },
    { mps: 8, seconds: 12 },
    { mps: 5, seconds: 300 },
  ]);
}

/** Two rides, of 40 and 120 metres, between paddling and waiting. */
function session(): Track {
  return trackOf([
    { mps: 1.2, seconds: 90 },
    { mps: 0.2, seconds: 120 },
    { mps: 5, seconds: 8 },
    { mps: 1.2, seconds: 60 },
    { mps: 6, seconds: 20 },
    { mps: 0.2, seconds: 60 },
  ]);
}

/** As the recording leaves it: a ride's numbers, the sport is «Settings»'. */
function out(track: Track): FreeRun {
  return { version: 1, route: [], track, status: "stopped", activity: "cycling" };
}

test("a boat's numbers: knots, and nautical miles", () => {
  expect(waterNumbers("sailing", reach(), "km")).toEqual({
    topSpeed: "15.6",
    speedUnit: "kn",
    nauticalMiles: "1.67",
    waves: null,
    longestWave: null,
  });
  // Knots and nautical miles with miles too: there is no switch.
  expect(waterNumbers("sailing", reach(), "mi")).toEqual(
    waterNumbers("sailing", reach(), "km"),
  );
});

test("a board's numbers: knots, its distance not in nautical miles", () => {
  for (const sport of ["windsurfing", "kitesurfing"] as const) {
    expect(waterNumbers(sport, reach(), "km")).toEqual({
      topSpeed: "15.6",
      speedUnit: "kn",
      nauticalMiles: null,
      waves: null,
      longestWave: null,
    });
  }
});

test("a surf session's numbers: waves, metres and km/h, or mph", () => {
  expect(waterNumbers("surfing", session(), "km")).toEqual({
    topSpeed: "21.6",
    speedUnit: "km/h",
    nauticalMiles: null,
    waves: "2",
    longestWave: "120",
  });
  expect(waterNumbers("surfing", session(), "mi")).toMatchObject({
    topSpeed: "13.4",
    speedUnit: "mph",
    longestWave: "120",
  });
  // No wave yet: none counted, no longest; the speed is the paddling's.
  expect(waterNumbers("surfing", trackOf([{ mps: 1, seconds: 30 }]), "km")).toEqual({
    topSpeed: "3.6",
    speedUnit: "km/h",
    nauticalMiles: null,
    waves: "0",
    longestWave: "–",
  });
});

test("under sail, over the recording: the top speed; the card says the nautical miles", async () => {
  await render(<WaterLive sport="sailing" track={reach()} />);
  expect(screen.getByLabelText("Top speed: 15.6 kn")).toBeOnTheScreen();
  // Once is enough (the user's choice of 2026-12-05): the card has them.
  expect(screen.queryByText("Distance")).toBeNull();
  expect(screen.queryByText("Waves")).toBeNull();
});

test("on a windsurf and with a kite: the top speed alone", async () => {
  await render(<WaterLive sport="kitesurfing" track={reach()} />);
  expect(screen.getByLabelText("Top speed: 15.6 kn")).toBeOnTheScreen();
  expect(screen.queryByText("Distance")).toBeNull();
});

test("surfing: the waves so far and the longest, two to a row", async () => {
  await render(<WaterLive sport="surfing" track={session()} />);
  expect(screen.getByLabelText("Waves: 2")).toBeOnTheScreen();
  expect(screen.getByLabelText("Longest wave: 120 m")).toBeOnTheScreen();
  // The top speed of a session is at its end.
  expect(screen.queryByText("Top speed")).toBeNull();
});

function Speeds({ sport }: { sport: WaterSport | "paddling" }) {
  // As the run's card asks them: a ride's numbers, of the sport recorded.
  const numbers = useRunNumbers(reach(), false, undefined, "cycling", sport);
  const average = tileValue("paceAvg", numbers, null, undefined);
  return (
    <Text testID="speeds">
      {`${numbers.average} ${unitOf(numbers)} | ${average?.spoken} | ${numbers.lastKm}`}
    </Text>
  );
}

test("the recording's speeds are in knots under sail, on a windsurf, with a kite", async () => {
  for (const sport of ["sailing", "windsurfing", "kitesurfing"] as const) {
    const view = await render(<Speeds sport={sport} />);
    // 3096 m in 612 s: 5.06 m/s; the last kilometre at 5 m/s.
    expect(screen.getByTestId("speeds")).toHaveTextContent(
      "9.8 kn | Avg speed: 9.8 kn | 9.7",
    );
    await view.unmount();
  }
});

test("in knots with miles too", async () => {
  saveUnitsChoice("mi");
  await render(<Speeds sport="sailing" />);
  // The last whole mile has the gust in it: a little faster.
  expect(screen.getByTestId("speeds")).toHaveTextContent(
    "9.8 kn | Avg speed: 9.8 kn | 9.9",
  );
});

test("a surf session and the paddle keep km/h", async () => {
  for (const sport of ["surfing", "paddling"] as const) {
    const view = await render(<Speeds sport={sport} />);
    expect(screen.getByTestId("speeds")).toHaveTextContent(
      "18.2 km/h | Avg speed: 18.2 km/h | 18.0",
    );
    await view.unmount();
  }
});

test("the card of an outing has its numbers over it, and the notice once for the four", async () => {
  resetOutNotice();
  const first = await render(
    <FreeRunCard running={false} track={reach()} onStop={jest.fn()} />,
  );
  expect(screen.getByTestId("water-live")).toBeOnTheScreen();
  expect(mockShown.map((shown) => [shown.title, shown.message])).toEqual([
    [OUT_NOTICE_TITLE, OUT_NOTICE],
  ]);
  mockShown[0].read();
  await first.unmount();
  // Read under sail: not again on a board.
  for (const sport of ["windsurf", "kitesurf", "surf"] as const) {
    mockSport = sport;
    const view = await render(
      <FreeRunCard running={false} track={reach()} onStop={jest.fn()} />,
    );
    expect(screen.getByTestId("water-live")).toBeOnTheScreen();
    await view.unmount();
  }
  expect(mockShown).toHaveLength(1);
});

test("a run and the paddle have neither the water's numbers nor the notice", async () => {
  resetOutNotice();
  for (const sport of ["run", "paddle", "swim"] as const) {
    mockSport = sport;
    const view = await render(
      <FreeRunCard running={false} track={reach()} onStop={jest.fn()} />,
    );
    expect(screen.queryByTestId("water-live")).toBeNull();
    await view.unmount();
  }
  expect(mockShown).toEqual([]);
});

test("the end of an outing under sail: nautical miles, knots, the time", async () => {
  await render(<WaterEnd run={out(reach())} activity="sailing" onDone={jest.fn()} />);
  expect(screen.getByLabelText("Distance: 1.67 NM")).toBeOnTheScreen();
  expect(screen.getByLabelText("Top speed: 15.6 kn")).toBeOnTheScreen();
  expect(screen.getByLabelText("Avg speed: 9.8 kn")).toBeOnTheScreen();
  expect(screen.getByLabelText("Time: 10:12")).toBeOnTheScreen();
  expect(screen.getByText("Calories")).toBeOnTheScreen();
  expect(screen.queryByText(WAVES_ESTIMATE)).toBeNull();
});

test("the end of an outing on a windsurf: kilometres, knots", async () => {
  await render(
    <WaterEnd run={out(reach())} activity="windsurfing" onDone={jest.fn()} />,
  );
  expect(screen.getByLabelText("Distance: 3.10 km")).toBeOnTheScreen();
  expect(screen.getByLabelText("Top speed: 15.6 kn")).toBeOnTheScreen();
  expect(screen.getByLabelText("Avg speed: 9.8 kn")).toBeOnTheScreen();
});

test("the end of a surf session: waves, the longest, the time in the water, the estimate", async () => {
  await render(<WaterEnd run={out(session())} activity="surfing" onDone={jest.fn()} />);
  expect(screen.getByLabelText("Waves: 2")).toBeOnTheScreen();
  expect(screen.getByLabelText("Longest wave: 120 m")).toBeOnTheScreen();
  expect(screen.getByLabelText("Top speed: 21.6 km/h")).toBeOnTheScreen();
  expect(screen.getByLabelText("Time in the water: 5:58")).toBeOnTheScreen();
  expect(screen.getByText(WAVES_ESTIMATE)).toBeOnTheScreen();
});

test("an outing on the water ends on its own card, from the sport of «Settings»", async () => {
  for (const sport of ["sail", "windsurf", "kitesurf", "surf"] as const) {
    mockSport = sport;
    const view = await render(<FreeFinishCard run={out(reach())} onDone={jest.fn()} />);
    expect(screen.getByTestId("water-end")).toBeOnTheScreen();
    await view.unmount();
  }
  mockSport = "paddle";
  await render(<FreeFinishCard run={out(reach())} onDone={jest.fn()} />);
  expect(screen.queryByTestId("water-end")).toBeNull();
});

test("over the map of an outing that ended: «Your outing», not a day on the snow", async () => {
  for (const sport of ["sail", "windsurf", "kitesurf", "surf"] as const) {
    mockSport = sport;
    const view = await render(<FreeFinishBanner />);
    expect(screen.getByText("Your outing")).toBeOnTheScreen();
    expect(screen.getByText("White: your track.")).toBeOnTheScreen();
    expect(screen.queryByText("White: where you skied.")).toBeNull();
    await view.unmount();
  }
  mockSport = "paddle";
  await render(<FreeFinishBanner />);
  expect(screen.getByText("Your run")).toBeOnTheScreen();
});
