/** The map under a ready look (TASK-699): exactly under the line. */
import type { LatLon } from "@shaperoute/shared-types";

import { fitLines } from "../../activities/fitLines";
import type { PostRun } from "../postRun";
import { DAY, NIGHT } from "../videoStyle";
import { lookMapPage, lookMapScript, lookMapShot, lookPalette } from "./lookMap";
import { lookFrame } from "./lookModel";

jest.mock("expo-file-system");

const TRACK: LatLon[] = [
  [46.06, 11.12],
  [46.07, 11.12],
  [46.07, 11.13],
];
const RUN: PostRun = {
  key: "run-1",
  title: null,
  track: TRACK,
  distanceM: 2000,
  durationMs: 600_000,
};

/** Where the map draws a point, in the picture: MapLibre's own projection
 * about the middle of what the padding leaves. */
function onMap(point: LatLon, shot: NonNullable<ReturnType<typeof lookMapShot>>) {
  const world = 512 * 2 ** shot.camera.zoom;
  const mercator = ([lat, lon]: LatLon) => [
    (lon / 360) * world,
    (-Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI)) * world,
  ];
  const [x, y] = mercator(point);
  const [lon, lat] = shot.camera.center;
  const [cx, cy] = mercator([lat, lon]);
  const { left, right, top, bottom } = shot.padding;
  return [
    x - cx + (left + shot.width - right) / 2,
    y - cy + (top + shot.height - bottom) / 2,
  ];
}

test.each(["night", "print"] as const)("%s: the map lies under the line", (look) => {
  for (const format of ["story", "post"] as const) {
    const shot = lookMapShot(RUN, look, format, 360, "en");
    const { drawing, pad, height } = lookFrame(look, format, 360);
    if (shot === null) {
      throw new Error("no map");
    }
    expect([shot.width, shot.height]).toEqual([360, height]);
    // The first stretch goes straight up: its middle, on the map and drawn.
    const [[first]] = fitLines([TRACK], drawing.width, drawing.height, pad);
    const [ax, ay] = onMap(TRACK[0], shot);
    const [bx, by] = onMap(TRACK[1], shot);
    expect(
      Math.abs((ax + bx) / 2 - (drawing.left + first.left + first.length / 2)),
    ).toBeLessThan(1);
    expect(Math.abs((ay + by) / 2 - (drawing.top + first.top))).toBeLessThan(1);
  }
});

test("a turned route turns its map", () => {
  expect(
    lookMapShot({ ...RUN, rotationDeg: 30 }, "night", "story", 360, "en")?.camera
      .bearing,
  ).toBe(-30);
});

test("the photo, the yellow and a run with no line have no map", () => {
  expect(lookPalette("photo")).toBeNull();
  expect(lookPalette("yellow")).toBeNull();
  expect(lookMapShot(RUN, "photo", "story", 360, "en")).toBeNull();
  expect(lookMapShot({ ...RUN, track: [] }, "night", "story", 360, "en")).toBeNull();
});

test("each look, format, width and language is its own picture", () => {
  const keys = [
    lookMapShot(RUN, "night", "story", 360, "en"),
    lookMapShot(RUN, "print", "story", 360, "en"),
    lookMapShot(RUN, "night", "post", 360, "en"),
    lookMapShot(RUN, "night", "story", 300, "en"),
    lookMapShot(RUN, "night", "story", 360, "it"),
  ].map((shot) => shot?.key);
  expect(new Set(keys).size).toBe(5);
});

test("the page draws the look's own tone, and asks no other host", () => {
  const night = lookMapPage(NIGHT, "en");
  const day = lookMapPage(DAY, "en");
  expect(night).toContain(NIGHT.map.background);
  expect(day).toContain(DAY.map.background);
  const hosts = new Set(
    [...night.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map(([, h]) => h),
  );
  // The tiles, and the links of the map's credit inside its style.
  for (const host of hosts) {
    expect(host).toMatch(
      /^(tiles\.)?openfreemap\.org$|openstreetmap\.org$|openmaptiles\.org$/,
    );
  }
});

test("the page's scripts are well formed", () => {
  const scripts = [
    ...lookMapPage(NIGHT, "en").matchAll(/<script>([\s\S]*?)<\/script>/g),
  ];
  expect(scripts).toHaveLength(2);
  for (const [, code] of scripts) {
    expect(() => new Function(code)).not.toThrow();
  }
  const shot = lookMapShot(RUN, "night", "story", 360, "en");
  expect(() => new Function(lookMapScript(shot!))).not.toThrow();
});
