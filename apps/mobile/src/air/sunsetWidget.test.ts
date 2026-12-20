import type { LatLon } from "@shaperoute/shared-types";

import { clockText } from "./flightUnits";
import { eveningOf } from "./sun";
import { sunsetLineText } from "./SunsetLine";
import { sunsetBox } from "./sunsetWidget";

/**
 * TASK-622 part B: the «To sunset» widget's numbers. Times are written
 * with the machine's clock, so the test builds them the same way.
 */

const LEVICO: LatLon = [46.0128, 11.3016];
const TROMSO: LatLon = [69.6492, 18.9553];
const DEC_21 = Date.UTC(2026, 11, 21, 12, 0);
const { sunsetMs, civilDuskMs } = eveningOf(LEVICO, DEC_21) as {
  sunsetMs: number;
  civilDuskMs: number;
};

it("counts hours and minutes to the sunset, with the civil dusk under", () => {
  const now = sunsetMs - 35 * 60_000 - 20_000;
  expect(sunsetBox(LEVICO, now)).toEqual({
    value: "0:35",
    under: `Civil dusk ${clockText(civilDuskMs)}`,
  });
  expect(sunsetBox(LEVICO, sunsetMs - 65 * 60_000).value).toBe("1:05");
});

it("shows a dash and both times once the sun has set", () => {
  const now = sunsetMs + 60_000;
  expect(sunsetBox(LEVICO, now)).toEqual({
    value: "–",
    under: sunsetLineText(LEVICO, now),
  });
  expect(sunsetBox(LEVICO, now).under).toContain(`Sunset ${clockText(sunsetMs)}`);
});

it("shows a dash before the take-off", () => {
  expect(sunsetBox(null, DEC_21)).toEqual({ value: "–" });
});

it("shows a dash in the midnight sun", () => {
  expect(sunsetBox(TROMSO, Date.UTC(2026, 5, 21, 12, 0))).toEqual({
    value: "–",
    under: "Sunset – · Civil dusk –",
  });
});
