import { fireEvent, render, screen } from "@testing-library/react-native";

import { activityKey } from "../activities/activityKey";
import {
  FlightAnalysisPage,
  comparisonHeads,
  pointsText,
  xcKindText,
} from "./FlightAnalysisPage";
import { flightFixesOf } from "./flightArchive";
import { FlightFinishCard } from "./FlightFinishCard";
import type { FlightUnits } from "./flightUnits";
import type { Comparison } from "./sameTakeoff";
import { flightOf } from "./syntheticFlight";
import type { XcScore } from "./xcScore";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => ({
  File: class {
    get exists(): boolean {
      return false;
    }
    textSync(): string {
      return "";
    }
  },
  Directory: class {},
  Paths: { cache: { uri: "file:///cache/" }, document: { uri: "file:///documents/" } },
}));
jest.mock("expo-sharing", () => ({
  isAvailableAsync: async () => true,
  shareAsync: async () => {},
}));

const UNITS: FlightUnits = { altitude: "m", vario: "mps", speed: "kmh" };

// A made-up flight: glide, thermal, glide, thermal, glide.
const TRACK = flightOf(
  [
    { kind: "glide", seconds: 120, airspeedMps: 10, headingDeg: 60, varioMps: -1.1 },
    {
      kind: "circle",
      seconds: 240,
      airspeedMps: 10,
      turnSeconds: 22,
      direction: 1,
      varioMps: 2.3,
    },
    { kind: "glide", seconds: 180, airspeedMps: 11, headingDeg: 100, varioMps: -1.3 },
    {
      kind: "circle",
      seconds: 300,
      airspeedMps: 10,
      turnSeconds: 20,
      direction: -1,
      varioMps: 1.6,
    },
    { kind: "glide", seconds: 120, airspeedMps: 10, headingDeg: 200, varioMps: -1.0 },
  ],
  { fromAltM: 2000 },
);
const FIXES = flightFixesOf(TRACK);

const COMPARISON: Comparison = {
  others: 3,
  flight: { durationS: 960, maxAltM: 2310, avgClimbMps: 1.9, xcPoints: 6.42 },
  average: { durationS: 1500, maxAltM: 2105.5, avgClimbMps: 1.42, xcPoints: 4.1 },
  best: { durationS: 3725, maxAltM: 2480, avgClimbMps: 2.6, xcPoints: 12.5 },
};

const XC: XcScore = {
  kind: "fai",
  closed: true,
  multiplier: 1.6,
  distanceKm: 42.18,
  points: 67.49,
  start: [45, 10],
  turnpoints: [
    [45.1, 10],
    [45.1, 10.2],
    [45, 10.1],
  ],
  finish: [45, 10],
  closingKm: 1.2,
};

describe("the words of the page", () => {
  it("points to 0.01, the kind with «closed» and the km", () => {
    expect(pointsText(67.4)).toBe("67.40");
    expect(pointsText(null)).toBe("–");
    expect(xcKindText(XC)).toBe("FAI triangle · closed · 42.18 km");
    expect(xcKindText({ ...XC, kind: "flat", closed: false })).toBe(
      "Flat triangle · 42.18 km",
    );
    expect(xcKindText({ ...XC, kind: "free", closed: false })).toBe(
      "Free distance · 42.18 km",
    );
  });

  it("«This flight · Average · Best» as three heads", () => {
    expect(comparisonHeads()).toEqual(["This flight", "Average", "Best"]);
  });
});

describe("FlightAnalysisPage", () => {
  it("a flight kept whole: charts, score, thermals, glides, export", async () => {
    const compare = jest.fn(() => null);
    await render(
      <FlightAnalysisPage
        visible
        onClose={jest.fn()}
        fixes={FIXES}
        units={UNITS}
        compare={compare}
      />,
    );
    expect(screen.getByText("Flight analysis")).toBeOnTheScreen();
    expect(await screen.findByTestId("flight-charts")).toBeOnTheScreen();
    expect(screen.getByText("XC score")).toBeOnTheScreen();
    expect(screen.getByText(/^[\d.]+ pt$/)).toBeOnTheScreen();
    expect(
      screen.getByText("Calculated on your phone · not an official score"),
    ).toBeOnTheScreen();
    expect(screen.getByText("Thermals")).toBeOnTheScreen();
    expect(screen.getByText(/^\d+% of the time in thermals$/)).toBeOnTheScreen();
    expect(screen.getByText("Best climb")).toBeOnTheScreen();
    expect(screen.getByText("Average climb")).toBeOnTheScreen();
    expect(screen.getByText("In · Out")).toBeOnTheScreen();
    // Two thermals, each in a row, with their climb.
    const thermals = screen.getByTestId("analysis-thermals-table");
    expect(thermals.children).toHaveLength(3);
    expect(screen.getByText("Glides")).toBeOnTheScreen();
    expect(screen.getByText("Glide ratio")).toBeOnTheScreen();
    expect(screen.getByTestId("flight-export")).toBeOnTheScreen();
    // No line of the flights without a copy.
    expect(screen.queryByTestId("flight-analysis-points-only")).toBeNull();
    // «Same takeoff» asked for this flight, by its key; none with no others.
    await screen.findByTestId("flight-analysis");
    expect(compare).toHaveBeenCalledWith(activityKey(FIXES[0]), FIXES);
    expect(screen.queryByText("Same takeoff")).toBeNull();
  });

  it("«Same takeoff»: this flight, the average and the best", async () => {
    await render(
      <FlightAnalysisPage
        visible
        onClose={jest.fn()}
        fixes={FIXES}
        units={UNITS}
        compare={() => COMPARISON}
      />,
    );
    expect(await screen.findByText("Same takeoff")).toBeOnTheScreen();
    expect(screen.getByText("This flight")).toBeOnTheScreen();
    expect(screen.getByText("Average")).toBeOnTheScreen();
    expect(screen.getByText("Best")).toBeOnTheScreen();
    expect(screen.getByText("Flight time")).toBeOnTheScreen();
    expect(screen.getByText("16:00")).toBeOnTheScreen();
    expect(screen.getByText("1:02:05")).toBeOnTheScreen();
    expect(screen.getByText("2106 m")).toBeOnTheScreen();
    expect(screen.getByText("+1.4 m/s")).toBeOnTheScreen();
    expect(screen.getByText("12.50")).toBeOnTheScreen();
  });

  it("a flight without a copy: its XC score from its points, and the line", async () => {
    const compare = jest.fn(() => COMPARISON);
    await render(
      <FlightAnalysisPage
        visible
        onClose={jest.fn()}
        fixes={null}
        points={FIXES.map((fix) => fix.point)}
        units={UNITS}
        compare={compare}
      />,
    );
    expect(await screen.findByText("XC score")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Full analysis for flights recorded from this version or imported from IGC",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("flight-charts")).toBeNull();
    expect(screen.queryByText("Thermals")).toBeNull();
    expect(screen.queryByTestId("flight-export")).toBeNull();
    expect(compare).not.toHaveBeenCalled();
  });

  it("«Done» closes it", async () => {
    const onClose = jest.fn();
    await render(
      <FlightAnalysisPage
        visible
        onClose={onClose}
        fixes={FIXES}
        units={UNITS}
        compare={() => null}
      />,
    );
    await screen.findByTestId("flight-charts");
    await fireEvent.press(screen.getByTestId("flight-analysis-done"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does nothing while closed", async () => {
    const compare = jest.fn(() => null);
    await render(
      <FlightAnalysisPage
        visible={false}
        onClose={jest.fn()}
        fixes={FIXES}
        compare={compare}
      />,
    );
    expect(screen.queryByTestId("flight-charts")).toBeNull();
    expect(compare).not.toHaveBeenCalled();
  });
});

describe("the end of a flight", () => {
  it("«Flight analysis» opens the page of the flight", async () => {
    await render(
      <FlightFinishCard
        run={{ version: 1, route: [], track: TRACK, status: "stopped" }}
        activity="paragliding"
        onDone={jest.fn()}
      />,
    );
    expect(screen.queryByTestId("flight-analysis")).toBeNull();
    await fireEvent.press(screen.getByTestId("flight-analysis-open"));
    expect(await screen.findByTestId("flight-charts")).toBeOnTheScreen();
  });
});
