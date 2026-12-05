import { act, render, screen } from "@testing-library/react-native";

import type { SurfaceWinds } from "../api/surfaceWinds";
import { translate } from "../i18n/translate";
import { refreshSurfaceWinds, resetSurfaceWinds } from "./surfaceWind";
import {
  GUSTS,
  NO_SURFACE_WIND,
  SURFACE_HOURS_SHOWN,
  SpotWindCard,
  SurfaceWindCard,
  WIND_CARD_TITLE,
} from "./SurfaceWindCard";

const mockPositionRead = jest.fn();
jest.mock("../location/useCurrentPosition", () => ({
  useCurrentPosition: () => {
    mockPositionRead();
    return { position: { status: "ok", point: [45.87, 10.87] }, refresh: () => {} };
  },
}));

jest.mock("expo-file-system", () => {
  const mockFiles = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return mockFiles.has(this.uri);
    }
    create(): void {
      mockFiles.set(this.uri, "");
    }
    write(text: string): void {
      mockFiles.set(this.uri, text);
    }
    textSync(): string {
      return mockFiles.get(this.uri) ?? "";
    }
    delete(): void {
      mockFiles.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

const NOW = Date.UTC(2026, 11, 5, 7, 10);
const hour = (h: number) => new Date(Date.UTC(2026, 11, 5, h)).toISOString();

// Made-up winds from 05:00 to 16:00: 5 m/s is about 10 kn.
const WINDS: SurfaceWinds = {
  source: "icon-d2",
  run: hour(6),
  attribution: "DWD ICON-D2, CC BY 4.0",
  lat: 45.87,
  lon: 10.87,
  hours: Array.from({ length: 12 }, (_, i) => ({
    time: hour(5 + i),
    speed_ms: 5,
    from_deg: 200,
    gust_ms: i === 3 ? null : 7.5,
  })),
};

beforeEach(() => {
  resetSurfaceWinds();
  mockPositionRead.mockClear();
});

it("says so when there is no wind, under its title", async () => {
  await render(<SurfaceWindCard nowMs={NOW} place={[10, 0]} />);
  expect(screen.getByText("Wind")).toBeTruthy();
  expect(screen.getByTestId("surface-wind-none")).toHaveTextContent(
    "Wind not available",
  );
});

it("in Italian, «Vento», «Raffiche» and «Vento non disponibile»", () => {
  expect(translate("it", WIND_CARD_TITLE, {})).toBe("Vento");
  expect(translate("it", NO_SURFACE_WIND, {})).toBe("Vento non disponibile");
  expect(translate("it", GUSTS, { speed: "15" })).toBe("Raffiche 15");
  for (const language of ["de", "fr", "es"] as const) {
    expect(translate(language, NO_SURFACE_WIND, {})).not.toBe("Wind not available");
    expect(translate(language, GUSTS, { speed: "15" })).not.toBe("Gusts 15");
  }
});

it("shows the next hours in knots, with arrows, gusts and the run", async () => {
  await act(async () => {
    await refreshSurfaceWinds([45.87, 10.87], Date.now(), () =>
      Promise.resolve({ kind: "ok", value: WINDS }),
    );
  });
  await render(<SurfaceWindCard nowMs={NOW} />);
  const hours = screen.getAllByTestId("surface-wind-hour");
  expect(hours).toHaveLength(SURFACE_HOURS_SHOWN);
  expect(screen.getAllByText("10 kn")).toHaveLength(SURFACE_HOURS_SHOWN);
  expect(screen.getAllByText("Gusts 15")).toHaveLength(SURFACE_HOURS_SHOWN - 1);
  // A screen reader hears the direction and the speed as symbols.
  expect(hours[0].props.accessibilityLabel).toMatch(/200° 10 kn, Gusts 15 kn$/);
  // The hour without a gust says nothing of one.
  expect(hours[1].props.accessibilityLabel).toMatch(/200° 10 kn$/);
  expect(screen.getByTestId("surface-wind-run")).toHaveTextContent(
    /DWD ICON-D2, CC BY 4.0 · run of/,
  );
  // Numbers only: no word on whether to go out.
  expect(screen.queryByText(/good|safe|go out/i)).toBeNull();
});

it("shows a spot's wind for its place, not the phone's", async () => {
  await act(async () => {
    await refreshSurfaceWinds([39.2, 9.17], Date.now(), () =>
      Promise.resolve({ kind: "ok", value: { ...WINDS, attribution: "ECMWF" } }),
    );
  });
  await render(<SurfaceWindCard nowMs={NOW} place={[39.2, 9.17]} />);
  expect(screen.getByTestId("surface-wind-run")).toHaveTextContent(/^ECMWF/);
});

it("on the map of spots, the spot's wind without reading the phone's place", async () => {
  await act(async () => {
    await refreshSurfaceWinds([39.2, 9.17], Date.now(), () =>
      Promise.resolve({ kind: "ok", value: { ...WINDS, attribution: "ECMWF" } }),
    );
  });
  await render(<SpotWindCard nowMs={NOW} place={[39.2, 9.17]} />);
  expect(screen.getAllByTestId("surface-wind-hour")).toHaveLength(SURFACE_HOURS_SHOWN);
  expect(screen.getByTestId("surface-wind-run")).toHaveTextContent(/^ECMWF/);
  // «Today»'s card reads it; the spot's never does (the map never asks).
  expect(mockPositionRead).not.toHaveBeenCalled();
  await render(<SurfaceWindCard nowMs={NOW} />);
  expect(mockPositionRead).toHaveBeenCalled();
});
