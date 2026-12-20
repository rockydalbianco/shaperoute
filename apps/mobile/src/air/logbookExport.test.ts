import type { Gear, LatLon } from "@shaperoute/shared-types";

import type { AccountOutcome } from "../api/accounts";
import type { LogbookFlight } from "./logbook";
import type { LogbookStore } from "./logbookData";
import {
  GEAR_AT_ONCE,
  csvFlightsOf,
  exportLogbook,
  logbookText,
  shareCsv,
  wingsOfFlights,
} from "./logbookExport";

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const sharing = jest.requireMock<{
  isAvailableAsync: jest.Mock;
  shareAsync: jest.Mock;
}>("expo-sharing");

const AVENA: LatLon = [46.0222, 11.7975];
const FAR: LatLon = [46.1, 11.7975];

function flight(key: string, over: Partial<LogbookFlight> = {}): LogbookFlight {
  return {
    key,
    startMs: Date.UTC(2026, 6, 14, 10, 5),
    durationS: 3900,
    distanceM: 12_345,
    start: AVENA,
    place: "Feltre",
    ...over,
  };
}

function item(over: Partial<Gear>): Gear {
  return {
    id: "w",
    kind: "paraglider",
    brand: "Ozone",
    model: "Rush 6",
    retired: false,
    totals: { distance_m: 0, duration_s: 0, activities: 0 },
    created_at: "2026-01-01T00:00:00Z",
    ...over,
  };
}

const ok = (value: Gear[]): AccountOutcome<Gear[]> => ({ kind: "ok", value });

beforeEach(() => {
  files.clear();
  sharing.isAvailableAsync.mockClear();
  sharing.shareAsync.mockClear();
});

describe("wingsOfFlights", () => {
  it("names each flight's paragliders, a few at a time", async () => {
    let open = 0;
    let most = 0;
    const gearOf: Record<string, Gear[]> = {
      a: [item({ kind: "harness", brand: "Advance" }), item({})],
      b: [],
      c: [item({ name: "Tandem" }), item({ brand: "Gin", model: "Bolero" })],
    };
    const flights = ["a", "b", "c", "d", "e", "f"].map((key) => flight(key));
    const wings = await wingsOfFlights(flights, async (key) => {
      open += 1;
      most = Math.max(most, open);
      await Promise.resolve();
      open -= 1;
      return ok(gearOf[key] ?? []);
    });
    expect(most).toBeLessThanOrEqual(GEAR_AT_ONCE);
    expect(wings?.get("a")).toBe("Ozone Rush 6");
    expect(wings?.get("b")).toBeNull();
    expect(wings?.get("c")).toBe("Tandem + Gin Bolero");
  });

  it("takes a flight the API no longer has as without a wing", async () => {
    const wings = await wingsOfFlights([flight("gone")], async () => ({
      kind: "api_error",
      code: "http_error",
      message: "Not Found",
      suggested_distance_m: null,
      retryAfterS: null,
    }));
    expect(wings?.get("gone")).toBeNull();
  });

  it("gives nothing when one flight's gear cannot be read", async () => {
    const wings = await wingsOfFlights([flight("a"), flight("b")], async (key) =>
      key === "b" ? { kind: "unreachable", url: "x" } : ok([]),
    );
    expect(wings).toBeNull();
  });
});

const STORE: LogbookStore = {
  owner: "1",
  total: 3,
  newestMs: null,
  read: 3,
  partial: false,
  flights: [
    flight("a"),
    flight("b", { startMs: Date.UTC(2026, 6, 15, 9), start: FAR, place: "Arsiè" }),
    flight("c", { startMs: Date.UTC(2026, 6, 16, 9), start: null, place: null }),
  ],
  sites: { "4602,1180": [{ lat: AVENA[0], lon: AVENA[1], name: "Monte Avena" }] },
};

describe("the file's lines", () => {
  it("gives each flight its takeoff's name and its wing", () => {
    const lines = csvFlightsOf(STORE, new Map([["a", "Ozone Rush 6"]]));
    expect(lines.map((line) => [line.flight.key, line.takeoff, line.wing])).toEqual([
      ["a", "Monte Avena", "Ozone Rush 6"],
      ["b", "Arsiè", null],
      ["c", null, null],
    ]);
  });

  it("writes the headings in the app's language (English here)", () => {
    const text = logbookText(csvFlightsOf(STORE, new Map()), "km", "en");
    expect(text.split("\r\n")[0]).toBe(
      "﻿Date,Takeoff time,Duration,Distance (km),Takeoff,Place,Wing",
    );
  });
});

describe("shareCsv", () => {
  it("shares the file and leaves nothing behind", async () => {
    let during: string | undefined;
    sharing.shareAsync.mockImplementationOnce(async (uri: string) => {
      during = files.get(uri);
    });
    expect(await shareCsv("a,b\r\n", "MuW-logbook-2026-12-17.csv")).toBe("shared");
    expect(during).toBe("a,b\r\n");
    expect(sharing.shareAsync).toHaveBeenCalledWith(
      expect.stringContaining("MuW-logbook-2026-12-17.csv"),
      expect.objectContaining({ mimeType: "text/csv" }),
    );
    expect(files.size).toBe(0);
  });

  it("deletes the file when the sheet fails too", async () => {
    sharing.shareAsync.mockRejectedValueOnce(new Error("no"));
    expect(await shareCsv("x", "f.csv")).toBe("failed");
    expect(files.size).toBe(0);
  });

  it("says so when the phone has no share sheet", async () => {
    sharing.isAvailableAsync.mockResolvedValueOnce(false);
    expect(await shareCsv("x", "f.csv")).toBe("noSheet");
    expect(files.size).toBe(0);
  });
});

describe("exportLogbook", () => {
  it("asks each flight's gear and shares the file", async () => {
    const asked: string[] = [];
    const fetchFn = jest.fn(async (url: string) => {
      asked.push(url);
      return Response.json({ gear: url.includes("/a/") ? [item({})] : [] });
    }) as unknown as typeof fetch;
    const share = jest.fn(async () => "shared" as const);
    const outcome = await exportLogbook({
      store: STORE,
      baseUrl: "http://api",
      token: "t",
      units: "km",
      language: "en",
      nowMs: Date.UTC(2026, 11, 17, 12),
      fetchFn,
      share,
    });
    expect(outcome).toBe("shared");
    expect(asked.map((url) => new URL(url).pathname).sort()).toEqual([
      "/me/activities/a/gear",
      "/me/activities/b/gear",
      "/me/activities/c/gear",
    ]);
    const [text, name] = share.mock.calls[0] as unknown as [string, string];
    expect(name).toMatch(/^MuW-logbook-2026-12-1[78]\.csv$/);
    expect(text).toContain("Monte Avena,Feltre,Ozone Rush 6");
  });

  it("shares nothing when the gear cannot be read", async () => {
    const share = jest.fn(async () => "shared" as const);
    const fetchFn = jest.fn(async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    expect(
      await exportLogbook({
        store: STORE,
        baseUrl: "http://api",
        token: "t",
        units: "km",
        language: "en",
        nowMs: 0,
        fetchFn,
        share,
      }),
    ).toBe("failed");
    expect(share).not.toHaveBeenCalled();
  });
});
