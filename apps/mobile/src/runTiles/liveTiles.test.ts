import type { RunNumbers } from "../screens/RunPanel";
import { runTileFaceOf } from "../theme/tokens";
import {
  liveTilesNow,
  liveTilesOf,
  publishLiveTiles,
  subscribeLiveTiles,
} from "./liveTiles";
import { defaultLayout, moveTile, removeTile, type TileSport } from "./tiles";

// The tiles the Live Activity shows (TASK-528 part B): the first tiles of
// «Data» with a number, in their colours, at most three.

const NUMBERS: RunNumbers = {
  km: "3.25",
  units: "km",
  ride: false,
  paddle: false,
  swim: false,
  average: "5:12",
  recent: "5:14",
  lastKm: "5:12",
  pace500: "–",
  pace100: "–",
  time: "16:53",
  climb: "12",
  energy: "239",
  toGo: "1.2 km to go",
  eta: null,
};
const RUN: TileSport = { paddle: false, swim: false, energy: true };

test("the first three tiles with a number, the route's left out, in their colours", () => {
  const tiles = liveTilesOf(defaultLayout(RUN), NUMBERS, null, {
    remainingM: 1200,
    done: 0.5,
  });
  expect(tiles.map((tile) => tile.label)).toEqual(["Distance", "Pace now", "Avg pace"]);
  expect(tiles[0]).toEqual({
    label: "Distance",
    value: "3.25",
    unit: "km",
    color: runTileFaceOf("violet").label,
    fill: runTileFaceOf("violet").fill,
  });
});

test("they follow the page: moved, removed, and with nothing to show", () => {
  const layout = removeTile(moveTile(defaultLayout(RUN), 4, 0), 1);
  // Time first, then the route (left out), then the paces.
  expect(
    liveTilesOf(layout, NUMBERS, null, undefined).map((tile) => tile.label),
  ).toEqual(["Time", "Pace now", "Avg pace"]);
  const onlyHeart = {
    theme: "aurora" as const,
    tiles: [{ kind: "heart" as const, size: "medium" as const }],
  };
  expect(liveTilesOf(onlyHeart, NUMBERS, null, undefined)).toEqual([]);
  expect(liveTilesOf(onlyHeart, NUMBERS, 142, undefined)[0]).toMatchObject({
    value: "142",
    unit: "bpm",
  });
});

test("published, the listeners hear only a change", () => {
  const heard: number[] = [];
  const stop = subscribeLiveTiles(() => heard.push(liveTilesNow().length));
  const tiles = liveTilesOf(defaultLayout(RUN), NUMBERS, null, undefined);
  publishLiveTiles(tiles);
  publishLiveTiles([...tiles]);
  publishLiveTiles([]);
  stop();
  publishLiveTiles(tiles);
  expect(heard).toEqual([3, 0]);
  publishLiveTiles([]);
});
