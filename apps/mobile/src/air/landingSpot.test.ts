/**
 * «Send my landing spot» (TASK-615): the track's last point, its time, the
 * coordinates with five fixed decimals, the Google Maps link and the
 * message.
 */
import { emptyTrack, type Track, type TrackFix } from "../navigation/trackRecorder";
import {
  coordinate,
  coordinatesText,
  landingSpotLink,
  landingSpotMessage,
  landingSpotOf,
} from "./landingSpot";

const AT_15_42 = new Date(2026, 11, 16, 15, 42, 10).getTime();

function fix(point: [number, number], timeMs: number): TrackFix {
  return { point, timeMs, accuracyM: 5 };
}

function track(fixes: TrackFix[]): Track {
  return { fixes, distanceM: 0 };
}

test("the spot is the track's last point and its time", () => {
  const flown = track([
    fix([46.0, 11.2], AT_15_42 - 60_000),
    fix([46.012344, 11.234567], AT_15_42),
  ]);
  expect(landingSpotOf(flown)).toEqual({
    lat: 46.012344,
    lon: 11.234567,
    timeMs: AT_15_42,
  });
});

test("a track with no point has no spot", () => {
  expect(landingSpotOf(emptyTrack())).toBeNull();
  expect(landingSpotOf(track([fix([Number.NaN, 11], AT_15_42)]))).toBeNull();
});

test("five fixed decimals and a decimal point, the sign kept", () => {
  expect(coordinate(46.012344)).toBe("46.01234");
  expect(coordinate(11.234567)).toBe("11.23457");
  expect(coordinate(46)).toBe("46.00000");
  expect(coordinate(0.000001)).toBe("0.00000");
  expect(coordinate(-0.5)).toBe("-0.50000");
  expect(coordinate(-122.419416)).toBe("-122.41942");
  // A value that rounds to zero has no sign.
  expect(coordinate(-0.000001)).toBe("0.00000");
  // Rounding carries into the whole degrees.
  expect(coordinate(9.999996)).toBe("10.00000");
});

test("the coordinates in clear, latitude first", () => {
  expect(coordinatesText({ lat: 46.01234, lon: 11.23456, timeMs: 0 })).toBe(
    "46.01234, 11.23456",
  );
});

test("the link to the spot on Google Maps, its query encoded", () => {
  expect(landingSpotLink({ lat: 46.01234, lon: -11.23456, timeMs: 0 })).toBe(
    "https://www.google.com/maps/search/?api=1&query=46.01234%2C-11.23456",
  );
});

test("the message: the time, the link, then the coordinates", () => {
  expect(landingSpotMessage({ lat: 46.01234, lon: 11.23456, timeMs: AT_15_42 })).toBe(
    "Landed at 3:42 PM, I'm here: " +
      "https://www.google.com/maps/search/?api=1&query=46.01234%2C11.23456\n" +
      "46.01234, 11.23456",
  );
});
