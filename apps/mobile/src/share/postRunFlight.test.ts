/**
 * A paragliding flight's post carries its numbers (TASK-479 part F4b,
 * ADR-0388 addition F): worked out from the flight kept whole on the
 * phone, in the shape the API keeps (run-post-request-flight.json).
 */
import { isPostFlightNumbers } from "@shaperoute/shared-types";
import request from "@shaperoute/shared-types/fixtures/run-post-request-flight.json";

import type { FlightFix } from "../air/flightArchive";
import type { RunPostRequest } from "../api/activities";
import { type PostRun, postRequestOf } from "./postRun";

jest.mock("expo-file-system");

const T0 = 1_790_000_000_000;

/** Ten minutes east, one fix a second, up and down a thermal. */
const FIXES: FlightFix[] = Array.from({ length: 601 }, (_, s) => ({
  timeMs: T0 + s * 1000,
  point: [46, 11 + s * 0.0002],
  altM: 1000 + Math.sin(s / 60) * 200,
}));

const FLIGHT: PostRun = {
  key: "flight-key",
  title: "Monte Avena",
  track: FIXES.map((fix) => fix.point),
  distanceM: 9300,
  durationMs: 600_000,
  activity: "paragliding",
};

const kept = (key: string) => (key === "flight-key" ? FIXES : null);

test("a flight kept on the phone sends its numbers with its post", () => {
  const sent = postRequestOf(FLIGHT, ["distance", "time"], [], kept);
  expect(sent.title).toBe("Monte Avena");
  expect(sent.results).toEqual(["distance", "time"]);
  expect(isPostFlightNumbers(sent.flight_numbers)).toBe(true);
  expect(sent.flight_numbers?.max_alt_m).toBe(1200);
  expect(sent.flight_numbers?.xc?.kind).toBe("free");
  expect(sent.flight_numbers?.vario?.length).toBeGreaterThan(0);
  // The same keys as the request the API's contract test reads.
  expect(Object.keys(sent).sort()).toEqual(Object.keys(request).sort());
});

test("the contract's example is a request the app can send", () => {
  const example: RunPostRequest = request as RunPostRequest;
  expect(isPostFlightNumbers(example.flight_numbers)).toBe(true);
});

test("no numbers for a flight not on this phone, unsaved, or another sport", () => {
  const none = (run: PostRun) => postRequestOf(run, [], [], kept);
  expect(none({ ...FLIGHT, key: "elsewhere" })).not.toHaveProperty("flight_numbers");
  expect(none({ ...FLIGHT, key: null })).not.toHaveProperty("flight_numbers");
  expect(none({ ...FLIGHT, activity: "running" })).not.toHaveProperty("flight_numbers");
  expect(none({ ...FLIGHT, activity: undefined })).not.toHaveProperty("flight_numbers");
});

test("a flight too short for numbers is the post as before", () => {
  const one = postRequestOf(FLIGHT, [], [], () => FIXES.slice(0, 1));
  expect(one).toEqual({ title: "Monte Avena", results: [], emoji: [] });
});
