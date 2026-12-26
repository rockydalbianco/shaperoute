import { ACTIVITIES, RECORD_ACTIVITIES } from "@shaperoute/shared-types";

import { profileOf } from "../sports";
import { activityOf, ALL_SPORTS, runActivityOf, type Sport } from "./sport";

// TASK-376 part B3c (ADR-0320): «Settings» reads emoji, name and «Record
// only» from the sports' profiles, the same rows and activities as before.

it("shows the rows of before, in their order", () => {
  expect(ALL_SPORTS).toEqual([
    // By family since TASK-371: on foot, on wheels, on the water, on the
    // snow. The walk on since the server walks.
    { id: "walk", emoji: "🚶", name: "Walk", ready: true },
    { id: "run", emoji: "🏃‍♂️", name: "Run", ready: true },
    // Added since: the hike (TASK-377 part B), on since the server hikes.
    { id: "hike", emoji: "⛰️", name: "Hike", ready: true },
    { id: "bike", emoji: "🚴", name: "Bike", ready: true },
    // The gravel and the MTB ride (TASK-378 part B), on since part C.
    { id: "gravel", emoji: "🚲", name: "Gravel", ready: true },
    // The e-bike (TASK-605 part A2), «Soon» until the server has it.
    { id: "ebike", emoji: "⚡", name: "E-bike", ready: false },
    { id: "mtb", emoji: "🚵", name: "MTB", ready: true },
    // The skate (TASK-380 part B), on since the server has part A.
    { id: "roller", emoji: "🛼", name: "Roller", ready: true },
    // A wheelchair or a stroller (TASK-414 part B), on since the server has
    // part A and its migration 0071.
    { id: "wheelchair", emoji: "♿", name: "Wheelchair & stroller", ready: true },
    { id: "paddle", emoji: "🛶", name: "Paddle", ready: true },
    { id: "swim", emoji: "🏊", name: "Swim", ready: true },
    // The four water sports (TASK-533 part B), on together since part B3.
    { id: "sail", emoji: "⛵", name: "Sailing", ready: true, recordOnly: true },
    { id: "windsurf", emoji: "🌬️", name: "Windsurf", ready: true, recordOnly: true },
    { id: "kitesurf", emoji: "🪁", name: "Kitesurf", ready: true, recordOnly: true },
    { id: "surf", emoji: "🏄", name: "Surf", ready: true, recordOnly: true },
    // The six field sports (TASK-552 part B1), «Soon» until turned on.
    {
      id: "football",
      emoji: "⚽",
      name: "Football@@sport",
      ready: true,
      recordOnly: true,
    },
    {
      id: "futsal",
      emoji: "⚽",
      name: "Five-a-side",
      ready: true,
      recordOnly: true,
    },
    {
      id: "basketball",
      emoji: "🏀",
      name: "Basketball",
      ready: true,
      recordOnly: true,
    },
    { id: "golf", emoji: "⛳", name: "Golf", ready: false, recordOnly: true },
    { id: "tennis", emoji: "🎾", name: "Tennis", ready: true, recordOnly: true },
    { id: "padel", emoji: "🎾", name: "Padel", ready: true, recordOnly: true },
    { id: "ski", emoji: "⛷️", name: "Ski", ready: true, recordOnly: true },
    {
      id: "xc_ski",
      emoji: "🎿",
      name: "Cross-country ski",
      ready: true,
      recordOnly: true,
    },
    // Ski touring (TASK-415 part B), on with its phases and its VAM.
    { id: "skimo", emoji: "🏔️", name: "Ski touring", ready: true, recordOnly: true },
    // Snowshoes (TASK-413 parts B and C), on since the server has #1266.
    { id: "snowshoe", emoji: "❄️", name: "Snowshoes", ready: true },
    // A day of mountaineering (TASK-463), on since part C.
    {
      id: "alpinism",
      emoji: "🧗",
      name: "Mountaineering",
      ready: true,
      recordOnly: true,
    },
    { id: "gym", emoji: "🏋️", name: "Gym", ready: true },
    // Paragliding (TASK-305 part R2), on with the numbers of the flight.
    {
      id: "paragliding",
      emoji: "🪂",
      name: "Paragliding",
      ready: true,
      recordOnly: true,
    },
    // A stretching session (TASK-475 part B), on since part C.
    { id: "stretch", emoji: "🧘", name: "Stretching", ready: true },
    // A yoga session (TASK-531 part B2), on since part B4, the lotus its
    // emoji (the user's choice).
    { id: "yoga", emoji: "🪷", name: "Yoga", ready: true },
    // A pilates session (TASK-676 part B), «Soon» until part E.
    { id: "pilates", emoji: "🤸", name: "Pilates", ready: false },
  ]);
  // Only the rows that say it carry «Record only».
  expect(
    ALL_SPORTS.filter((option) => "recordOnly" in option).map((o) => o.id),
  ).toEqual([
    "sail",
    "windsurf",
    "kitesurf",
    "surf",
    "football",
    "futsal",
    "basketball",
    "golf",
    "tennis",
    "padel",
    "ski",
    "xc_ski",
    "skimo",
    "alpinism",
    "paragliding",
  ]);
});

it("asks and saves the activities of before", () => {
  const every: Sport[] = ALL_SPORTS.map((option) => option.id);
  expect(every.map(activityOf)).toEqual([
    "walking",
    "running",
    "hiking",
    "cycling",
    "gravel_biking",
    "e_biking",
    "mountain_biking",
    "inline_skating",
    "wheelchair",
    "paddling",
    "swimming",
    // The water sports ask no route (TASK-533): a run, never shown.
    "running",
    "running",
    "running",
    "running",
    // Nor do the field sports (TASK-552).
    "running",
    "running",
    "running",
    "running",
    "running",
    "running",
    "running",
    "running",
    "running",
    "snowshoeing",
    "running",
    "running",
    "running",
    // A stretching session asks no route: a run, never shown (TASK-475).
    "running",
    // Nor does a yoga session (TASK-531).
    "running",
    // Nor a pilates session (TASK-676).
    "running",
  ]);
  expect(every.map(runActivityOf)).toEqual([
    "walking",
    "running",
    "hiking",
    "cycling",
    "gravel_biking",
    "e_biking",
    "mountain_biking",
    "inline_skating",
    "wheelchair",
    "paddling",
    "swimming",
    "sailing",
    "windsurfing",
    "kitesurfing",
    "surfing",
    "football",
    "futsal",
    "basketball",
    "golf",
    "tennis",
    "padel",
    "skiing",
    "xc_skiing",
    "ski_touring",
    "snowshoeing",
    "alpinism",
    "gym",
    "paragliding",
    // Saved as a stretching session, without a track (TASK-475).
    "stretching",
    // And as a yoga session (TASK-531).
    "yoga",
    // And as a pilates session (TASK-676).
    "pilates",
  ]);
  for (const sport of every) {
    expect(ACTIVITIES).toContain(activityOf(sport));
  }
});

it("takes emoji and name from the profile of the sport's activity", () => {
  for (const option of ALL_SPORTS) {
    const activity = runActivityOf(option.id);
    const profile = profileOf(activity);
    expect([option.emoji, option.name]).toEqual([profile.emoji, profile.name]);
    expect(option.recordOnly === true).toBe(
      (RECORD_ACTIVITIES as readonly string[]).includes(activity),
    );
  }
});
