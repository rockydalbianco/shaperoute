import box from "@shaperoute/shared-types/fixtures/water-sport-spots.json";
import type { WaterSportSpots } from "@shaperoute/shared-types";

import { SPOT_SPORTS, spotLine, spotName, sportName } from "./spotText";

const spots = (box as WaterSportSpots).spots;

test("the four sports by their names in the panel, in the pills' order", () => {
  expect(SPOT_SPORTS.map(sportName)).toEqual([
    "Sailing",
    "Windsurf",
    "Kitesurf",
    "Surf",
  ]);
});

test("a spot without a name is an unnamed spot", () => {
  expect(spotName(spots[0])).toBe("Spiaggia Prova");
  expect(spotName(spots[1])).toBe("Unnamed spot");
});

test("the line under the name: sports or club or marina, the place only when known", () => {
  expect(spots.map(spotLine)).toEqual([
    "Sailing · Windsurf · Lago Prova",
    "Kitesurf · Borgo Prova",
    "Surf",
    "Sailing club",
    "Marina",
  ]);
});
