/**
 * The e-bike «Soon» in the app (TASK-605 part A2, ADR-0471): until it is on,
 * a file of an e-bike ride comes in as a ride, which the server keeps; once
 * on, as an e-bike ride. A post shows its speed, a stretch after it is a
 * ride's, and a sport newer than the app is «Activity», never a throw (the
 * Feed's Live row, part A1b).
 */
import type { RunActivity } from "@shaperoute/shared-types";

import { sportOfWord } from "../imports/fileTrack";
import { activityName } from "../social/PublicParts";
import { STRETCH_SPORT } from "../stretch/today";
import { postMetrics } from "./postMetrics";

jest.mock("expo-file-system");

test("a file of an e-bike ride is a ride while «E-bike» is «Soon»", () => {
  expect(sportOfWord("e_biking")).toBe("cycling");
  expect(sportOfWord("EBikeRide")).toBe("cycling");
  // Garmin's electric MTB is no e-bike ride of MuW's: a ride, as before.
  expect(sportOfWord("e_bike_mountain")).toBe("cycling");
  expect(sportOfWord("cycling")).toBe("cycling");
});

test("an e-bike ride's post shows its speed, and its stretch is a ride's", () => {
  expect(postMetrics("e_biking")).toEqual(postMetrics("cycling"));
  expect(postMetrics("e_biking").rate).toBe("speed");
  expect(STRETCH_SPORT.e_biking).toBe("cycling");
});

test("a sport the app does not know is «Activity», never a throw", () => {
  expect(activityName("e_biking")).toBe("E-bike");
  expect(activityName("cycling")).toBe("Bike");
  expect(activityName("ice_skating" as RunActivity)).toBe("Activity");
});
