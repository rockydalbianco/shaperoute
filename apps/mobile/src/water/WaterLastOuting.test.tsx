import type { LatLon } from "@shaperoute/shared-types";

import { THUMB_POINTS, thinLine, tileColour, tileName } from "./WaterLastOuting";
import { WATER_TILES } from "./waterTodayLayout";

// «Last outing» on the water (TASK-533 part C3): its small track and the
// names and colours of its tiles.

test("a long track thinned to a small one, its ends kept", () => {
  const line: LatLon[] = Array.from({ length: 1_000 }, (_, i) => [45 + i / 1e4, 10]);
  const thin = thinLine(line, THUMB_POINTS);
  expect(thin).toHaveLength(THUMB_POINTS);
  expect(thin[0]).toEqual(line[0]);
  expect(thin[THUMB_POINTS - 1]).toEqual(line[999]);
  const short: LatLon[] = [
    [45, 10],
    [45.1, 10],
  ];
  expect(thinLine(short, THUMB_POINTS)).toEqual(short);
});

test("each number its own name and its own colour", () => {
  const names = WATER_TILES.map(tileName);
  const colours = WATER_TILES.map(tileColour);
  expect(new Set(names).size).toBe(WATER_TILES.length);
  expect(new Set(colours).size).toBe(WATER_TILES.length);
  expect(tileName("avgSpeed")).toBe("Avg speed");
});
