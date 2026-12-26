import { RUN_ACTIVITIES } from "@shaperoute/shared-types";

import { activityName } from "../social/PublicParts";

// TASK-376 part B3c (ADR-0320): the form to publish names a run's sport as
// it did before, now from the sports' profiles.

it("names a run's sport in the form to publish as before", () => {
  expect(RUN_ACTIVITIES.map(activityName)).toEqual([
    "Run",
    "Bike",
    "Paddle",
    "Swim",
    "Hike",
    "MTB",
    "Roller",
    "Snowshoes",
    "Wheelchair & stroller",
    "Walk",
    "Gravel",
    "E-bike",
    "Ski",
    "Cross-country ski",
    "Ski touring",
    "Paragliding",
    "Mountaineering",
    "Sailing",
    "Windsurf",
    "Kitesurf",
    "Surf",
    // The field sports (TASK-552), «Football» without its context.
    "Football",
    "Five-a-side",
    "Basketball",
    "Golf",
    "Tennis",
    "Padel",
    "Gym",
    "Stretching",
    "Yoga",
    "Pilates",
  ]);
});
