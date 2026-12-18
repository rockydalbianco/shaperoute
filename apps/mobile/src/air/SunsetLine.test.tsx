import type { LatLon } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";

import { clockText } from "./flightUnits";
import { eveningOf } from "./sun";
import { SunsetLine, sunsetLineText } from "./SunsetLine";

/**
 * TASK-622 part A: the row of «Ready to fly». The times are written with
 * the machine's clock, so the test builds them the same way.
 */

const mockPosition: { current: { status: string; point?: LatLon } } = {
  current: { status: "ok", point: [46.0679, 11.1211] },
};

jest.mock("../location/useCurrentPosition", () => ({
  useCurrentPosition: () => ({ position: mockPosition.current, refresh: () => {} }),
}));

const TRENTO: LatLon = [46.0679, 11.1211];
const TROMSO: LatLon = [69.6492, 18.9553];
const DEC_21_NOON = Date.UTC(2026, 11, 21, 12, 0);

describe("sunsetLineText", () => {
  it("writes the sunset and the end of civil dusk", () => {
    const { sunsetMs, civilDuskMs } = eveningOf(TRENTO, DEC_21_NOON);
    expect(sunsetLineText(TRENTO, DEC_21_NOON)).toBe(
      `Sunset ${clockText(sunsetMs as number)} · Civil dusk ${clockText(
        civilDuskMs as number,
      )}`,
    );
  });

  it("writes a dash where the sun does not set", () => {
    expect(sunsetLineText(TROMSO, Date.UTC(2026, 5, 21, 12, 0))).toBe(
      "Sunset – · Civil dusk –",
    );
  });
});

describe("SunsetLine", () => {
  it("shows the row with the phone's position", async () => {
    mockPosition.current = { status: "ok", point: TRENTO };
    await render(<SunsetLine nowMs={DEC_21_NOON} />);
    expect(screen.getByTestId("ready-sunset").props.children).toBe(
      sunsetLineText(TRENTO, DEC_21_NOON),
    );
  });

  it.each(["loading", "denied", "unavailable"])(
    "shows nothing while %s",
    async (status) => {
      mockPosition.current = { status };
      await render(<SunsetLine nowMs={DEC_21_NOON} />);
      expect(screen.queryByTestId("ready-sunset")).toBeNull();
    },
  );
});
