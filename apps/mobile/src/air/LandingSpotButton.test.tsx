/**
 * «Send my landing spot» on a flight's end (TASK-615): the row opens the
 * share sheet with the message; no row without a point; behind
 * LANDING_SPOT_ON on the flight's end.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Alert } from "react-native";

import type { FreeRun } from "../navigation/freeRun";
import { emptyTrack, type Track } from "../navigation/trackRecorder";
import { color } from "../theme/tokens";
import { FlightFinishCard } from "./FlightFinishCard";
import { LandingSpotButton } from "./LandingSpotButton";

let mockOn = false;
jest.mock("./landingSpotSwitch", () => ({
  get LANDING_SPOT_ON() {
    return mockOn;
  },
}));

jest.mock("expo-file-system", () => {
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return false;
    }
    create(): void {}
    write(): void {}
    textSync(): string {
      return "";
    }
    delete(): void {}
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

const AT_15_42 = new Date(2026, 11, 16, 15, 42).getTime();

function landed(): Track {
  return {
    fixes: [
      {
        point: [46.0, 11.2],
        timeMs: AT_15_42 - 600_000,
        accuracyM: 5,
        altitudeM: 1500,
      },
      { point: [46.01234, 11.23456], timeMs: AT_15_42, accuracyM: 5, altitudeM: 450 },
    ],
    distanceM: 3000,
  };
}

function flown(track: Track): FreeRun {
  return { version: 1, route: [], track, status: "stopped" };
}

beforeEach(() => {
  jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});

afterEach(() => {
  mockOn = false;
});

test("one tap opens the share sheet with the message and the coordinates", async () => {
  const share = jest.fn();
  await render(
    <LandingSpotButton track={landed()} colour={color.sport.air} share={share} />,
  );
  fireEvent.press(screen.getByLabelText("Send my landing spot"));
  expect(share).toHaveBeenCalledTimes(1);
  expect(share).toHaveBeenCalledWith(
    "Landed at 3:42 PM, I'm here: " +
      "https://www.google.com/maps/search/?api=1&query=46.01234%2C11.23456\n" +
      "46.01234, 11.23456",
  );
});

test("no point in the track, no row", async () => {
  await render(
    <LandingSpotButton
      track={emptyTrack()}
      colour={color.sport.air}
      share={jest.fn()}
    />,
  );
  expect(screen.queryByTestId("landing-spot-send")).toBeNull();
});

test("switched off, the flight's end has no row", async () => {
  await render(
    <FlightFinishCard
      run={flown(landed())}
      activity="paragliding"
      onDone={jest.fn()}
    />,
  );
  expect(screen.getByTestId("flight-finish")).toBeOnTheScreen();
  expect(screen.queryByTestId("landing-spot-send")).toBeNull();
});

test("switched on, the row is on the flight's end, over «Flight analysis»", async () => {
  mockOn = true;
  await render(
    <FlightFinishCard
      run={flown(landed())}
      activity="paragliding"
      onDone={jest.fn()}
    />,
  );
  expect(screen.getByTestId("landing-spot-send")).toBeOnTheScreen();
  // The rendered tree, in the order it is drawn.
  const drawn = JSON.stringify(screen.toJSON());
  expect(drawn.indexOf('"landing-spot-send"')).toBeGreaterThan(-1);
  expect(drawn.indexOf('"landing-spot-send"')).toBeLessThan(
    drawn.indexOf('"flight-analysis-open"'),
  );
});
