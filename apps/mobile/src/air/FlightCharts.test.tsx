import { fireEvent, render, screen } from "@testing-library/react-native";

import { vario } from "../theme/tokens";
import type { ChartSample } from "./flightAnalysis";
import {
  columnsOf,
  FlightCharts,
  MAX_COLUMNS,
  nearestIndex,
  varioColour,
} from "./FlightCharts";
import type { FlightUnits } from "./flightUnits";

const T0 = Date.UTC(2026, 6, 14, 9, 0, 0);
const UNITS: FlightUnits = { altitude: "m", vario: "mps", speed: "kmh" };

/** A climb then a glide, a sample every 10 s. */
function samples(count: number): ChartSample[] {
  return Array.from({ length: count }, (_, i) => ({
    atMs: T0 + i * 10_000,
    altM: i < count / 2 ? 1500 + i * 20 : 1500 + (count - i) * 20,
    varioMps: i < count / 2 ? 2 : -1.2,
    speedMps: i === 0 ? null : 10,
  }));
}

describe("columnsOf", () => {
  it("keeps few samples as they are", () => {
    expect(columnsOf(samples(10))).toHaveLength(10);
  });

  it("groups many into at most MAX_COLUMNS, the mean of each", () => {
    const many = samples(600);
    const columns = columnsOf(many);
    expect(columns).toHaveLength(MAX_COLUMNS);
    // Five samples a column: the first column's climb is the climb.
    expect(columns[0].varioMps).toBeCloseTo(2);
    expect(columns[MAX_COLUMNS - 1].varioMps).toBeCloseTo(-1.2);
    // A missing number is left out of the mean, not taken as zero.
    expect(columns[0].speedMps).toBeCloseTo(10);
    expect(columns[0].atMs).toBeGreaterThanOrEqual(T0);
  });
});

describe("nearestIndex", () => {
  it("finds the sample nearest to a time", () => {
    const some = samples(10);
    expect(nearestIndex(some, T0 + 24_000)).toBe(2);
    expect(nearestIndex(some, T0 - 1)).toBe(0);
    expect(nearestIndex([], T0)).toBe(-1);
  });
});

describe("varioColour", () => {
  it("takes the flight map's stops", () => {
    expect(varioColour(3)).toBe(vario.climbStrong);
    expect(varioColour(1)).toBe(vario.climb);
    expect(varioColour(0)).toBe(vario.level);
    expect(varioColour(-1)).toBe(vario.sink);
    expect(varioColour(-3)).toBe(vario.sinkStrong);
  });
});

describe("FlightCharts", () => {
  it("draws the three charts with their highest and lowest numbers", async () => {
    await render(
      <FlightCharts
        samples={samples(40)}
        units={UNITS}
        cursorMs={null}
        onCursor={jest.fn()}
      />,
    );
    expect(screen.getByText("Altitude · Vario · Speed")).toBeOnTheScreen();
    expect(screen.getByTestId("chart-altitude")).toBeOnTheScreen();
    expect(screen.getByTestId("chart-vario")).toBeOnTheScreen();
    expect(screen.getByTestId("chart-speed")).toBeOnTheScreen();
    expect(screen.getByText("1900 m")).toBeOnTheScreen();
    expect(screen.getByText("+2.0 m/s")).toBeOnTheScreen();
    expect(screen.getByText("-1.2 m/s")).toBeOnTheScreen();
    // The speed from zero, as the vario: no climb or speed made larger.
    expect(screen.getByText("36 km/h")).toBeOnTheScreen();
    expect(screen.getByText("0 km/h")).toBeOnTheScreen();
    // No cursor before a finger.
    expect(screen.queryByTestId("chart-vario-cursor")).toBeNull();
  });

  it("a finger on the charts moves the cursor; the line says its numbers", async () => {
    const onCursor = jest.fn();
    const some = samples(40);
    const { rerender } = await render(
      <FlightCharts samples={some} units={UNITS} cursorMs={null} onCursor={onCursor} />,
    );
    const touch = screen.getByTestId("flight-charts-touch");
    await fireEvent(touch, "layout", { nativeEvent: { layout: { width: 400 } } });
    await fireEvent(touch, "responderGrant", { nativeEvent: { locationX: 100 } });
    // 100 of 400 points: the 11th of 40 columns.
    expect(onCursor).toHaveBeenLastCalledWith(some[10].atMs);
    await rerender(
      <FlightCharts
        samples={some}
        units={UNITS}
        cursorMs={some[10].atMs}
        onCursor={onCursor}
      />,
    );
    expect(screen.getByTestId("chart-altitude-cursor")).toBeOnTheScreen();
    expect(screen.getByTestId("chart-speed-cursor")).toBeOnTheScreen();
    const readout = screen.getByTestId("flight-charts-readout");
    expect(readout).toHaveTextContent(/1700m\+2\.0m\/s36km\/h$/);
    expect(readout.props.accessibilityLabel).toMatch(
      /1700 m · \+2\.0 m\/s · 36 km\/h$/,
    );
  });

  it("the pilot's units", async () => {
    await render(
      <FlightCharts
        samples={samples(20)}
        units={{ altitude: "ft", vario: "fpm", speed: "kt" }}
        cursorMs={null}
        onCursor={jest.fn()}
      />,
    );
    expect(screen.getAllByText(/ ft$/).length).toBe(2);
    expect(screen.getAllByText(/ ft\/min$/).length).toBe(2);
    expect(screen.getAllByText(/ kt$/).length).toBe(2);
  });

  it("nothing with fewer than two samples", async () => {
    await render(
      <FlightCharts
        samples={samples(1)}
        units={UNITS}
        cursorMs={null}
        onCursor={jest.fn()}
      />,
    );
    expect(screen.queryByTestId("flight-charts")).toBeNull();
  });
});
