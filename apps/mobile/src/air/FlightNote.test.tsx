/**
 * The flight note on the screens (TASK-659 part B, the user's answers and
 * texts of 2026-12-23): the row and its sheet, the CSV's eighth column and
 * the line over «Export CSV», and the Coordinatore's conditions 1, 2, 4
 * and 5. The switch is off in the app; these tests pass the parts it turns
 * on, or mock it on.
 */
import request from "@shaperoute/shared-types/fixtures/activity-request.json";
import type { LatLon } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import { activityKey } from "../activities/activityKey";
import { recordedRun } from "../activities/recordedRun";
import type { SavedRun } from "../navigation/trackStore";
import { postOfTrack } from "../share/postRun";
import { type FlightNotes, NO_NOTES, type NotesShelf, withNote } from "./flightNotes";
import { FlightNoteRow, forgetNoteOf, noteTextOf, saveNoteOf } from "./FlightNoteRow";
import type { LogbookFlight } from "./logbook";
import { logbookCsv } from "./logbookCsv";
import type { LogbookStore } from "./logbookData";
import { csvFlightsOf, exportLogbook, logbookText } from "./logbookExport";
import { LogbookPage } from "./LogbookPage";
import type { LogbookView } from "./useLogbook";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

const KEY = "0123456789abcdef";
const NOW = Date.UTC(2026, 11, 23, 15, 0);
const DAY = 24 * 60 * 60 * 1000;
const NOTE = "Strong thermals on Panarotta, base 2400, landed in Levico";

/** A file in memory, as the phone's. */
function memoryShelf(
  start: FlightNotes = NO_NOTES,
): NotesShelf & { notes: FlightNotes } {
  const shelf = {
    notes: start,
    load: () => shelf.notes,
    save: (notes: FlightNotes) => {
      shelf.notes = notes;
      return true;
    },
  };
  return shelf;
}

describe("the row and its sheet", () => {
  it("says «Add a note» without one, and saves the trimmed text", async () => {
    const shelf = memoryShelf();
    await render(
      <FlightNoteRow flightKey={KEY} removable={false} shelf={shelf} now={() => NOW} />,
    );
    expect(screen.getByText("Add a note")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("flight-note-row"));
    expect(
      screen.getByText("Only you see this note. Kept on this phone only."),
    ).toBeTruthy();
    expect(
      screen.getByPlaceholderText("Conditions, exercises, anything to remember"),
    ).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId("flight-note-field"), `  ${NOTE}\n`);
    await fireEvent.press(screen.getByTestId("flight-note-save"));
    expect(shelf.notes).toEqual({ [KEY]: { text: NOTE, atMs: NOW } });
    expect(screen.getByTestId("flight-note-text").props.children).toBe(NOTE);
    expect(screen.getByText("Flight note")).toBeTruthy();
  });

  it("has no «Remove» at the flight's end, and «Remove» in «My activities»", async () => {
    const shelf = memoryShelf(withNote(NO_NOTES, KEY, NOTE, NOW));
    const end = await render(
      <FlightNoteRow flightKey={KEY} removable={false} shelf={shelf} />,
    );
    await fireEvent.press(screen.getByTestId("flight-note-row"));
    expect(screen.queryByTestId("flight-note-remove")).toBeNull();
    await end.unmount();
    await render(<FlightNoteRow flightKey={KEY} removable shelf={shelf} />);
    await fireEvent.press(screen.getByTestId("flight-note-row"));
    await fireEvent.press(screen.getByTestId("flight-note-remove"));
    expect(shelf.notes).toEqual({});
    expect(screen.getByText("Add a note")).toBeTruthy();
  });

  it("shows the counter in the last 30 characters and refuses past 280", async () => {
    const shelf = memoryShelf();
    await render(<FlightNoteRow flightKey={KEY} removable={false} shelf={shelf} />);
    await fireEvent.press(screen.getByTestId("flight-note-row"));
    const field = screen.getByTestId("flight-note-field");
    await fireEvent.changeText(field, "a".repeat(249));
    expect(screen.queryByTestId("flight-note-counter")).toBeNull();
    await fireEvent.changeText(field, "🪂".repeat(250));
    expect(screen.getByTestId("flight-note-counter").props.children).toBe(
      "250 of 280 characters",
    );
    await fireEvent.changeText(field, "a".repeat(281));
    expect(
      screen.getByTestId("flight-note-save").props.accessibilityState,
    ).toMatchObject({
      disabled: true,
    });
    await fireEvent.press(screen.getByTestId("flight-note-save"));
    expect(shelf.notes).toEqual({});
  });

  it("keeps «Save» over the keyboard: the sheet rises with it (condition 5)", async () => {
    await render(
      <FlightNoteRow flightKey={KEY} removable={false} shelf={memoryShelf()} />,
    );
    await fireEvent.press(screen.getByTestId("flight-note-row"));
    // «Save» is in the sheet, and the sheet in the view that rises with the
    // keyboard, right under the field.
    const rising = within(screen.getByTestId("flight-note-keyboard"));
    expect(rising.getByTestId("flight-note-sheet")).toBeTruthy();
    expect(
      within(screen.getByTestId("flight-note-sheet")).getByTestId("flight-note-save"),
    ).toBeTruthy();
  });

  it("shows nothing for a track without a fix", async () => {
    await render(
      <FlightNoteRow flightKey={undefined} removable={false} shelf={memoryShelf()} />,
    );
    expect(screen.queryByTestId("flight-note-row")).toBeNull();
  });
});

describe("the note follows the flight (condition 1)", () => {
  it("goes when the flight is deleted", async () => {
    const shelf = memoryShelf(withNote(NO_NOTES, KEY, NOTE, NOW));
    forgetNoteOf(KEY, shelf);
    expect(noteTextOf(KEY, shelf)).toBeNull();
  });

  it("is written under the key the saved flight gets", async () => {
    const fixes = request.track.map((fix) => ({
      point: fix.point as LatLon,
      timeMs: fix.time_ms,
      accuracyM: fix.accuracy_m,
    }));
    const run: SavedRun = {
      version: 1,
      route: [],
      track: { fixes, distanceM: 4007 },
      status: "arrived",
    };
    const shelf = memoryShelf();
    saveNoteOf(activityKey(fixes[0]), NOTE, NOW, shelf);
    expect(noteTextOf(recordedRun(run, null)?.id ?? "", shelf)).toBe(NOTE);
  });
});

describe("never to the server, never in the post (condition 4)", () => {
  it("is in no request body: the flight saved, its post", async () => {
    const fixes = request.track.map((fix) => ({
      point: fix.point as LatLon,
      timeMs: fix.time_ms,
      accuracyM: fix.accuracy_m,
    }));
    const track = { fixes, distanceM: 4007 };
    const shelf = memoryShelf();
    saveNoteOf(activityKey(fixes[0]), NOTE, NOW, shelf);
    const run: SavedRun = { version: 1, route: [], track, status: "arrived" };
    // A flight is sent as a recorded run: the request has the track and
    // its numbers, never the note.
    const saved = recordedRun(run, null);
    expect(saved).not.toBeNull();
    expect(JSON.stringify(saved?.request)).not.toContain("Panarotta");
    expect(JSON.stringify(postOfTrack(track))).not.toContain("Panarotta");
  });

  it("asks nothing of the network when written", async () => {
    const fetchSpy = jest.spyOn(globalThis, "fetch");
    await render(<FlightNoteRow flightKey={KEY} removable shelf={memoryShelf()} />);
    await fireEvent.press(screen.getByTestId("flight-note-row"));
    await fireEvent.changeText(screen.getByTestId("flight-note-field"), NOTE);
    await fireEvent.press(screen.getByTestId("flight-note-save"));
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

function flight(key: string, startMs: number): LogbookFlight {
  return {
    key,
    startMs,
    durationS: 3600,
    distanceM: 12_300,
    start: null,
    place: "Levico",
  };
}

const HEADINGS = {
  date: "Date",
  takeoffTime: "Takeoff time",
  duration: "Duration",
  distance: "Distance",
  takeoff: "Takeoff",
  place: "Place",
  wing: "Wing",
};

describe("the CSV's eighth column (answer 4)", () => {
  const clock = { date: () => "2026-07-14", time: () => "10:05" };

  it("has seven columns without its heading, as before", async () => {
    const text = logbookCsv([{ flight: flight(KEY, 1), takeoff: null, wing: null }], {
      headings: HEADINGS,
      units: "km",
      language: "en",
      clock,
    });
    expect(text.split("\r\n")[0]).toBe(
      "\uFEFFDate,Takeoff time,Duration,Distance (km),Takeoff,Place,Wing",
    );
  });

  it("ends each line with the note, empty without one and on the lead line", async () => {
    const text = logbookCsv(
      [
        { flight: flight(KEY, 1), takeoff: null, wing: null, note: "Strong; gusty" },
        { flight: flight("fedcba9876543210", 2), takeoff: null, wing: null, note: "" },
      ],
      {
        headings: { ...HEADINGS, note: "Notes" },
        units: "km",
        language: "en",
        clock,
        leadRow: ["Before MuW", "", "212:00", "", "340 flights", "", ""],
      },
    );
    expect(text.split("\r\n").slice(0, 4)).toEqual([
      "\uFEFFDate,Takeoff time,Duration,Distance (km),Takeoff,Place,Wing,Notes",
      "Before MuW,,212:00,,340 flights,,,",
      "2026-07-14,10:05,1:00,12.3,,Levico,,Strong; gusty",
      "2026-07-14,10:05,1:00,12.3,,Levico,,",
    ]);
  });

  it("puts the note on one line through the cells' quotes and formula guard (condition 2)", async () => {
    const store: LogbookStore = {
      owner: "1",
      total: 1,
      newestMs: null,
      read: 1,
      partial: false,
      flights: [flight(KEY, NOW)],
      sites: {},
    };
    const notes = withNote(NO_NOTES, KEY, '=HYPERLINK("x")\nwind, gusts', NOW);
    const text = logbookText(
      csvFlightsOf(store, new Map(), notes),
      "km",
      "en",
      null,
      true,
    );
    expect(text.split("\r\n")[1]).toMatch(/,"'=HYPERLINK\(""x""\) wind, gusts"$/);
  });
});

describe("«Export CSV» with the notes", () => {
  const store = (partial: boolean): LogbookStore => ({
    owner: "1",
    total: 1,
    newestMs: null,
    read: 1,
    partial,
    flights: [flight(KEY, NOW)],
    sites: {},
  });
  const notes = (): FlightNotes => ({
    [KEY]: { text: NOTE, atMs: NOW - 30 * DAY },
    fedcba9876543210: { text: "a discarded flight", atMs: NOW - 8 * DAY },
  });
  const fetchFn = jest.fn(async () =>
    Response.json({ gear: [] }),
  ) as unknown as typeof fetch;

  async function exported(partial: boolean, shelf: NotesShelf) {
    const share = jest.fn(async () => "shared" as const);
    await exportLogbook({
      store: store(partial),
      baseUrl: "http://api",
      token: "t",
      units: "km",
      language: "en",
      nowMs: NOW,
      notesShelf: shelf,
      withNotes: true,
      fetchFn,
      share,
    });
    return (share.mock.calls[0] as unknown as [string])[0];
  }

  it("writes the notes and lets go of those without a flight", async () => {
    const shelf = memoryShelf(notes());
    const text = await exported(false, shelf);
    expect(text).toContain(`,"${NOTE}"\r\n`);
    expect(Object.keys(shelf.notes)).toEqual([KEY]);
  });

  it("keeps every note when the logbook is partial", async () => {
    const shelf = memoryShelf(notes());
    await exported(true, shelf);
    expect(Object.keys(shelf.notes)).toHaveLength(2);
  });
});

describe("the line over «Export CSV» (the Coordinatore's condition b)", () => {
  const sums = { flights: 1, durationS: 3600, distanceM: 12_300 };
  const view: LogbookView = {
    thisYear: sums,
    total: sums,
    years: [],
    takeoffs: [],
    wings: null,
    partialOf: null,
    before: null,
  };

  async function page(shelf: NotesShelf | null) {
    return render(
      <LogbookPage
        visible
        view={view}
        units="km"
        onShown={() => undefined}
        onExport={async () => "shared"}
        notesShelf={shelf}
        onClose={() => undefined}
      />,
    );
  }

  it("says the notes are in the file when there is one", async () => {
    await page(memoryShelf(withNote(NO_NOTES, KEY, NOTE, NOW)));
    await act(async () => undefined);
    expect(screen.getByText("Your flight notes are in the file.")).toBeTruthy();
  });

  it("says nothing without a note, or with the switch off", async () => {
    const first = await page(memoryShelf());
    await act(async () => undefined);
    expect(screen.queryByTestId("logbook-export-notes")).toBeNull();
    await first.unmount();
    await page(null);
    await act(async () => undefined);
    expect(screen.queryByTestId("logbook-export-notes")).toBeNull();
  });
});
