import { readFileSync } from "fs";
import { join } from "path";

import session from "@shaperoute/shared-types/fixtures/session.json";

import { setCurrentOwner } from "../account/currentOwner";
import { csvField } from "./logbookCsv";
import {
  COUNTER_FROM,
  FLIGHT_NOTES_FILE,
  type FlightNotes,
  MAX_NOTE_CHARS,
  MAX_NOTES,
  NO_NOTES,
  ORPHAN_AFTER_MS,
  charactersLeft,
  counterShown,
  noteCsvText,
  noteFromField,
  noteLength,
  notesOf,
  phoneNotesShelf,
  withNote,
  withoutNote,
  withoutOrphans,
} from "./flightNotes";
import { FLIGHT_NOTE_ON } from "./flightNotesSwitch";

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const KEY = "0123456789abcdef";
const OTHER_KEY = "fedcba9876543210";
const NOW = Date.UTC(2026, 11, 23, 15, 0);
const DAY = 24 * 60 * 60 * 1000;

describe("the switch", () => {
  it("is off until the user's yes", () => {
    expect(FLIGHT_NOTE_ON).toBe(false);
  });
});

describe("noteLength", () => {
  it("counts letters, spaces and line breaks", () => {
    expect(noteLength("")).toBe(0);
    expect(noteLength("Base 2.400")).toBe(10);
    expect(noteLength("a\nb")).toBe(3);
    expect(noteLength("a\r\nb")).toBe(3);
  });

  it("counts what the user sees, not UTF-16 units (condition 3)", () => {
    expect("🪂".length).toBe(2);
    expect(noteLength("🪂")).toBe(1);
    // A family: four emoji glued by zero-width joiners.
    expect(noteLength("👨‍👩‍👧‍👦")).toBe(1);
    // A skin tone, a variation selector, a keycap.
    expect(noteLength("👍🏽")).toBe(1);
    expect(noteLength("☀️")).toBe(1);
    expect(noteLength("1️⃣")).toBe(1);
    // A flag is two regional letters; two flags are two.
    expect(noteLength("🇮🇹")).toBe(1);
    expect(noteLength("🇮🇹🇩🇪")).toBe(2);
    // Scotland's flag: a black flag with its tags.
    expect(noteLength("🏴󠁧󠁢󠁳󠁣󠁴󠁿")).toBe(1);
    // An accent written as a mark after its letter.
    expect(noteLength("e\u0301")).toBe(1);
    expect(noteLength("Città ⛅ 🪂🪂")).toBe(10);
  });
});

describe("the field", () => {
  it("is no note when empty or only spaces", () => {
    expect(noteFromField("")).toEqual({ kind: "none" });
    expect(noteFromField("  \n\t ")).toEqual({ kind: "none" });
  });

  it("is trimmed", () => {
    expect(noteFromField("  Strong thermals\n\n")).toEqual({
      kind: "some",
      text: "Strong thermals",
    });
  });

  it("takes 280 characters and no more", () => {
    expect(MAX_NOTE_CHARS).toBe(280);
    expect(noteFromField("a".repeat(280)).kind).toBe("some");
    expect(noteFromField("a".repeat(281))).toEqual({ kind: "tooLong" });
    // 280 emoji are 560 UTF-16 units, and still fit.
    expect(noteFromField("🪂".repeat(280)).kind).toBe("some");
    expect(noteFromField("🪂".repeat(281)).kind).toBe("tooLong");
  });

  it("shows the counter only in the last 30 characters", () => {
    expect(COUNTER_FROM).toBe(30);
    expect(counterShown("a".repeat(249))).toBe(false);
    expect(counterShown("a".repeat(250))).toBe(true);
    expect(charactersLeft("a".repeat(250))).toBe(30);
    expect(charactersLeft("🪂".repeat(275))).toBe(5);
    expect(charactersLeft("a".repeat(285))).toBe(-5);
  });
});

describe("withNote", () => {
  it("writes the trimmed text and when", () => {
    expect(withNote(NO_NOTES, KEY, " Landed in Levico ", NOW)).toEqual({
      [KEY]: { text: "Landed in Levico", atMs: NOW },
    });
  });

  it("rewrites a note, keeping the others", () => {
    const one = withNote(NO_NOTES, KEY, "first", NOW);
    const two = withNote(one, OTHER_KEY, "other", NOW + 1);
    expect(withNote(two, KEY, "second", NOW + 2)).toEqual({
      [KEY]: { text: "second", atMs: NOW + 2 },
      [OTHER_KEY]: { text: "other", atMs: NOW + 1 },
    });
  });

  it("takes the note away with an empty field", () => {
    const one = withNote(NO_NOTES, KEY, "first", NOW);
    expect(withNote(one, KEY, "   ", NOW + 1)).toEqual({});
  });

  it("changes nothing past 280 characters or with a key that is not one", () => {
    const one = withNote(NO_NOTES, KEY, "first", NOW);
    expect(withNote(one, KEY, "a".repeat(281), NOW + 1)).toBe(one);
    expect(withNote(one, "not-a-key", "note", NOW + 1)).toBe(one);
  });

  it("keeps the last 5000 notes written", () => {
    expect(MAX_NOTES).toBe(5000);
    const many: Record<string, { text: string; atMs: number }> = {};
    for (let at = 0; at < MAX_NOTES; at += 1) {
      many[at.toString(16).padStart(16, "0")] = { text: "n", atMs: NOW + at };
    }
    const after = withNote(many, KEY, "newest", NOW + MAX_NOTES);
    expect(Object.keys(after)).toHaveLength(MAX_NOTES);
    expect(after[KEY]).toEqual({ text: "newest", atMs: NOW + MAX_NOTES });
    // The first one written went.
    expect("0000000000000000" in after).toBe(false);
    expect("0000000000000001" in after).toBe(true);
  });
});

describe("withoutNote", () => {
  it("takes the flight's note away: the note follows the activity (condition 1)", () => {
    const two = withNote(withNote(NO_NOTES, KEY, "a", NOW), OTHER_KEY, "b", NOW);
    expect(withoutNote(two, KEY)).toEqual({ [OTHER_KEY]: { text: "b", atMs: NOW } });
  });

  it("is the same notes when the flight has none", () => {
    const one = withNote(NO_NOTES, KEY, "a", NOW);
    expect(withoutNote(one, OTHER_KEY)).toBe(one);
  });
});

describe("withoutOrphans", () => {
  const notes: FlightNotes = {
    [KEY]: { text: "kept: its flight is there", atMs: NOW - 30 * DAY },
    [OTHER_KEY]: { text: "a discarded flight", atMs: NOW - 8 * DAY },
    "1111111111111111": { text: "written today, not saved yet", atMs: NOW - DAY },
  };

  it("takes away notes without a flight written more than 7 days ago", () => {
    expect(ORPHAN_AFTER_MS).toBe(7 * DAY);
    expect(withoutOrphans(notes, new Set([KEY]), NOW)).toEqual({
      [KEY]: notes[KEY],
      "1111111111111111": notes["1111111111111111"],
    });
  });

  it("is the same notes when none goes", () => {
    const keys = new Set([KEY, OTHER_KEY]);
    expect(withoutOrphans(notes, keys, NOW)).toBe(notes);
  });
});

describe("notesOf", () => {
  it("reads the notes under a flight's key", () => {
    const value = { [KEY]: { text: "ok", atMs: NOW } };
    expect(notesOf(value)).toEqual(value);
  });

  it("leaves out what does not read as a note", () => {
    expect(
      notesOf({
        [KEY]: { text: "ok", atMs: NOW },
        "not-a-key": { text: "x", atMs: NOW },
        aaaaaaaaaaaaaaaa: { text: "", atMs: NOW },
        bbbbbbbbbbbbbbbb: { text: " padded ", atMs: NOW },
        cccccccccccccccc: { text: "a".repeat(281), atMs: NOW },
        dddddddddddddddd: { text: "x", atMs: "today" },
        eeeeeeeeeeeeeeee: "x",
      }),
    ).toEqual({ [KEY]: { text: "ok", atMs: NOW } });
  });

  it("is no notes for anything else", () => {
    for (const value of [null, 3, "x", [], [{ text: "x" }]]) {
      expect(notesOf(value)).toEqual({});
    }
  });
});

describe("noteCsvText", () => {
  it("is empty without a note", () => {
    expect(noteCsvText(undefined)).toBe("");
  });

  it("puts the note on one line", () => {
    expect(
      noteCsvText({ text: "Strong thermals\r\n\nbase 2.400\u2028landed", atMs: NOW }),
    ).toBe("Strong thermals base 2.400 landed");
  });

  it("goes through the CSV's quotes and formula guard like any cell (condition 2)", () => {
    const cell = (text: string) => csvField(noteCsvText({ text, atMs: NOW }), ";");
    expect(cell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(cell("+39 call")).toBe("'+39 call");
    expect(cell("wind; gusts")).toBe('"wind; gusts"');
    expect(cell("first\n=SUM(A1)")).toBe("first =SUM(A1)");
  });
});

describe("the phone's file", () => {
  const ME = session.user.id;
  const OTHER = ME + 1;

  beforeEach(() => {
    files.clear();
  });

  afterAll(() => {
    setCurrentOwner(null);
  });

  it("is the account's own: another account never reads it", () => {
    expect(FLIGHT_NOTES_FILE).toBe("flight-notes.json");
    setCurrentOwner(ME);
    const notes = withNote(NO_NOTES, KEY, "Panarotta", NOW);
    expect(phoneNotesShelf.save(notes)).toBe(true);
    expect(phoneNotesShelf.load()).toEqual(notes);
    setCurrentOwner(OTHER);
    expect(phoneNotesShelf.load()).toEqual({});
    setCurrentOwner(ME);
    expect(phoneNotesShelf.load()).toEqual(notes);
  });

  it("removes the file with no notes left", () => {
    setCurrentOwner(ME);
    phoneNotesShelf.save(withNote(NO_NOTES, KEY, "a", NOW));
    expect(files.size).toBeGreaterThan(0);
    expect(phoneNotesShelf.save(NO_NOTES)).toBe(true);
    expect(files.size).toBe(0);
    expect(phoneNotesShelf.load()).toEqual({});
  });

  it("reads a file that is not notes as none", () => {
    setCurrentOwner(ME);
    phoneNotesShelf.save(withNote(NO_NOTES, KEY, "a", NOW));
    for (const name of [...files.keys()]) {
      files.set(name, "[1, 2");
    }
    expect(phoneNotesShelf.load()).toEqual({});
  });
});

describe("never to the server (condition 4)", () => {
  it("sends nothing: no request, no API import in the note's files", () => {
    for (const name of ["flightNotes.ts", "flightNotesSwitch.ts"]) {
      const source = readFileSync(join(__dirname, name), "utf8");
      expect(source).not.toMatch(/\bfetch\(|XMLHttpRequest|from "\.\.\/api\//);
    }
  });
});
