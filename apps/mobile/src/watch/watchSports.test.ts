import { readFileSync, writeFileSync } from "fs";
import path from "path";

import { SPORT_PROFILES } from "../sports";
import { WATCH_MATCH_SPORTS } from "./watchMessages";
import {
  WATCH_SPORTS,
  WATCH_SPORTS_FILE,
  WATCH_SPORTS_VERSION,
  watchSportOf,
  watchSportsJson,
} from "./watchSports";

const FILE = path.join(__dirname, "..", "..", WATCH_SPORTS_FILE);

describe("the watch's sports", () => {
  // scripts/watch-sports.sh sets it: the file is written again, then checked.
  if (process.env.WRITE_WATCH_SPORTS === "1") {
    writeFileSync(FILE, watchSportsJson());
  }

  it("are the ones of sports.json, as the script writes it", () => {
    const text = readFileSync(FILE, "utf8");
    // When this fails, run apps/mobile/scripts/watch-sports.sh.
    expect(JSON.parse(text)).toEqual({
      version: WATCH_SPORTS_VERSION,
      sports: WATCH_SPORTS,
    });
    expect(text).toBe(watchSportsJson());
  });

  it("are every sport of the app, in its order", () => {
    expect(WATCH_SPORTS.map((sport) => sport.activity)).toEqual(
      SPORT_PROFILES.map((profile) => profile.activity),
    );
  });

  it("follow a route where the app draws one, and only record elsewhere", () => {
    const guided = WATCH_SPORTS.filter((sport) => sport.guided).map((s) => s.activity);
    expect(guided).toEqual(
      SPORT_PROFILES.filter((p) => p.drawKm !== undefined).map((p) => p.activity),
    );
    expect(guided).toContain("running");
    expect(guided).not.toContain("skiing");
    expect(guided).not.toContain("gym");
  });

  it("take the pace and the Apple workout of the registry", () => {
    const run = WATCH_SPORTS.find((sport) => sport.activity === "running");
    expect(run).toMatchObject({
      appleWorkout: 37,
      pace: "km",
      gps: true,
      onWatch: true,
    });
    const paddle = WATCH_SPORTS.find((sport) => sport.activity === "paddling");
    expect(paddle).toMatchObject({ pace: "paddle", onWater: true });
  });

  it("leave the GPS off at the gym and the swim off the watch", () => {
    const gym = WATCH_SPORTS.find((sport) => sport.activity === "gym");
    expect(gym).toMatchObject({ gps: false, guided: false, onWatch: true });
    const swim = WATCH_SPORTS.find((sport) => sport.activity === "swimming");
    expect(swim).toMatchObject({ pace: "swim", onWater: true, onWatch: false });
    // A flight is offered since TASK-305 part R4, for its heart rate, as
    // Apple's `.other`, outdoors, with no route to follow.
    const flight = WATCH_SPORTS.find((sport) => sport.activity === "paragliding");
    expect(flight).toMatchObject({
      appleWorkout: 3000,
      gps: true,
      guided: false,
      onWatch: true,
    });
    // A stretching session indoors too, and off the watch (TASK-475).
    const stretch = WATCH_SPORTS.find((sport) => sport.activity === "stretching");
    expect(stretch).toMatchObject({ appleWorkout: 62, gps: false, onWatch: false });
    // And a yoga session, as Apple's `.yoga` (TASK-531 part B2).
    const yoga = WATCH_SPORTS.find((sport) => sport.activity === "yoga");
    expect(yoga).toMatchObject({ appleWorkout: 57, gps: false, onWatch: false });
    // And a pilates session, as Apple's `.pilates` (TASK-676 part B).
    const pilates = WATCH_SPORTS.find((sport) => sport.activity === "pilates");
    expect(pilates).toMatchObject({ appleWorkout: 66, gps: false, onWatch: false });
    expect(WATCH_SPORTS.filter((sport) => !sport.gps).map((s) => s.activity)).toEqual([
      "gym",
      "stretching",
      "yoga",
      "pilates",
    ]);
  });

  it("give the water sports their speeds, miles and waves (TASK-533 part F)", () => {
    const of = (activity: string) =>
      WATCH_SPORTS.find((sport) => sport.activity === activity);
    expect(of("sailing")).toMatchObject({
      onWatch: true,
      appleWorkout: 38,
      onWater: true,
      gps: true,
      guided: false,
      speed: "knots",
      nauticalMiles: true,
      waves: false,
    });
    for (const board of ["windsurfing", "kitesurfing"]) {
      expect(of(board)).toMatchObject({
        onWatch: true,
        appleWorkout: 45,
        speed: "knots",
        nauticalMiles: false,
        waves: false,
      });
    }
    expect(of("surfing")).toMatchObject({
      onWatch: true,
      appleWorkout: 45,
      speed: "units",
      nauticalMiles: false,
      waves: true,
    });
    // Everything else keeps its pace: a ride's speeds on the watch are
    // TASK-370 part C's.
    expect(
      WATCH_SPORTS.filter((sport) => sport.speed !== null).map((s) => s.activity),
    ).toEqual(["sailing", "windsurfing", "kitesurfing", "surfing"]);
    expect(of("running")).toMatchObject({
      speed: null,
      nauticalMiles: false,
      waves: false,
    });
  });

  it("offer the field sports with a match on the wrist, golf not yet (TASK-552 part F6)", () => {
    const offered = WATCH_SPORTS.filter((sport) => sport.onWatch).map(
      (s) => s.activity,
    );
    expect(WATCH_MATCH_SPORTS.filter((activity) => offered.includes(activity))).toEqual(
      ["football", "futsal", "basketball", "tennis", "padel"],
    );
  });

  it("keep the version a watch built before the water sports reads", () => {
    // New keys only, at the end of each sport: the watch's decoder leaves
    // out the ones it does not know (WatchSports.swift).
    expect(WATCH_SPORTS_VERSION).toBe(1);
    const keys = Object.keys(WATCH_SPORTS[0]);
    expect(keys.slice(-3)).toEqual(["speed", "nauticalMiles", "waves"]);
  });

  it("take a sport the table does not name as outdoors and offered", () => {
    const { pace: _pace, onWater: _onWater, ...plain } = SPORT_PROFILES[2];
    expect(watchSportOf({ ...plain, activity: "xc_skiing" })).toMatchObject({
      pace: "km",
      onWater: false,
      gps: true,
      onWatch: true,
    });
  });
});
