import type { LatLon } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";

import { color } from "../theme/tokens";
import { WIDGETS } from "./flightLayout";
import { defaultFlightUnits } from "./flightUnits";
import { FlightWidget } from "./FlightWidget";
import type { Instrument } from "./instrument";
import { eveningOf } from "./sun";
import { sunsetBox } from "./sunsetWidget";
import type { FlightScreenData } from "./useFlightScreenData";

// The «off» cases stay pinned to the switch off, whatever it is in the app
// (TASK-622 C turned it on).
jest.mock("./sunsetSwitch", () => ({ SUNSET_ON: false }));

/**
 * TASK-622 part B: the «To sunset» widget on the flight screen, and the
 * catalog without it while its switch is off.
 */

const LEVICO: LatLon = [46.0128, 11.3016];
const DEC_21 = Date.UTC(2026, 11, 21, 12, 0);

function dataAt(nowMs: number, takeoff: LatLon | null): FlightScreenData {
  const instrument = {
    altM: null,
    maxAltM: null,
    varioMps: null,
    varioAvgMps: null,
    speedMps: null,
    trackDeg: null,
    glideRatio: null,
    takeoff:
      takeoff === null ? null : { point: takeoff, altM: null, atMs: nowMs - 3_600_000 },
    aboveTakeoffM: null,
    takeoffDistanceM: null,
    takeoffBearingDeg: null,
    flightMs: null,
    accuracyM: null,
  } satisfies Instrument;
  return {
    nowMs,
    instrument,
    thermal: null,
    wind: null,
    altitudes: [],
    live: false,
    circling: false,
    aboveGroundM: null,
  } as unknown as FlightScreenData;
}

async function show(data: FlightScreenData): Promise<void> {
  await render(
    <FlightWidget
      widget="toSunset"
      data={data}
      flight={defaultFlightUnits("km")}
      units="km"
      palette={color}
      width={160}
      height={120}
    />,
  );
}

it("shows the time left to the sunset from the take-off", async () => {
  const sunset = eveningOf(LEVICO, DEC_21).sunsetMs as number;
  const now = sunset - 35 * 60_000;
  await show(dataAt(now, LEVICO));
  const box = screen.getByTestId("widget-toSunset");
  const expected = sunsetBox(LEVICO, now);
  expect(expected.value).toBe("0:35");
  expect(box.props.accessibilityLabel).toBe(`To sunset, 0:35, ${expected.under}`);
});

it("shows a dash before the take-off", async () => {
  await show(dataAt(DEC_21, null));
  expect(screen.getByTestId("widget-toSunset").props.accessibilityLabel).toBe(
    "To sunset, –",
  );
});

it("keeps «To sunset» out of the catalog while the switch is off", () => {
  expect(WIDGETS).not.toContain("toSunset");
  expect(WIDGETS).toContain("clock");
});
