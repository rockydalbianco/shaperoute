import { act, renderHook } from "@testing-library/react-native";
import { File, Paths } from "expo-file-system";

import type { SkiDaySent } from "../api/skiDays";
import {
  DAY_NOTES_FILE,
  forgetNotes,
  isShared,
  lastShareOf,
  loadNotes,
  NO_NOTES,
  notesOf,
  rate,
  saveNotes,
  seasonNotesOf,
  sendShares,
  shareNotes,
  useDayNotes,
  useNotesVersion,
  waitingShares,
} from "./dayNotesStore";

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  // A write that fails after the file was emptied: the app closed by iOS
  // in between, or the phone full (TASK-566).
  const failingWrites = new Set<string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      if (failingWrites.has(this.uri)) {
        throw new Error("No space left on device");
      }
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return {
    File,
    Paths: { document: { uri: "file:///documents/" } },
    files,
    failingWrites,
  };
});

const disk = jest.requireMock<{
  files: Map<string, string>;
  failingWrites: Set<string>;
}>("expo-file-system");

// The rating and the après-ski of a day (TASK-549 part E), on the phone only.

const file = () => new File(Paths.document, DAY_NOTES_FILE);

beforeEach(() => {
  // The file and its copy (TASK-566).
  disk.files.clear();
  disk.failingWrites.clear();
  forgetNotes();
});

test("a day without notes has none, and nothing is written for it", () => {
  expect(loadNotes("k1")).toEqual(NO_NOTES);
  saveNotes("k1", NO_NOTES);
  expect(JSON.parse(file().textSync())).toEqual({});
});

test("the notes of a day are kept in the phone's file, by the day's key", () => {
  saveNotes("k1", { rating: 4, apres: true });
  forgetNotes();
  expect(loadNotes("k1")).toEqual({ rating: 4, apres: true });
  expect(loadNotes("k2")).toEqual(NO_NOTES);
});

test("a file's entry: wrong values are dropped, an empty day is no day", () => {
  expect(notesOf({ rating: 9, apres: "yes" })).toBeNull();
  expect(notesOf({ rating: 3 })).toEqual({ rating: 3, apres: null });
  expect(notesOf("4 stars")).toBeNull();
});

test("no drinks are kept: what a file had of them leaves at the next change", () => {
  file().create();
  file().write(JSON.stringify({ k1: { rating: 2, apres: true, drinks: { beer: 3 } } }));
  expect(loadNotes("k1")).toEqual({ rating: 2, apres: true });
  saveNotes("k2", { rating: 5, apres: null });
  expect(file().textSync()).not.toContain("drinks");
});

test("a broken file is an empty one", () => {
  file().create();
  file().write("{not json");
  expect(loadNotes("k1")).toEqual(NO_NOTES);
});

test("the same star twice takes the rating away", () => {
  const four = rate(NO_NOTES, 4);
  expect(four.rating).toBe(4);
  expect(rate(four, 2).rating).toBe(2);
  expect(rate(four, 4).rating).toBeNull();
});

test("the season: the average, the best day and the evenings", () => {
  saveNotes("d1", { rating: 3, apres: true });
  saveNotes("d2", { rating: 5, apres: false });
  saveNotes("d3", { rating: 5, apres: true });
  saveNotes("other", { rating: 1, apres: true });
  expect(seasonNotesOf(["d1", "d2", "d3", "d4"])).toEqual({
    average: 13 / 3,
    // The latest of the two fives: the keys come the latest first.
    bestKey: "d2",
    bestRating: 5,
    evenings: 2,
  });
  expect(seasonNotesOf([])).toEqual({
    average: null,
    bestKey: null,
    bestRating: null,
    evenings: 0,
  });
});

test("the hook gives the day's notes and changes them; every change is counted", async () => {
  const notes = await renderHook(() => useDayNotes("k1"));
  const version = await renderHook(() => useNotesVersion());
  const before = version.result.current;
  await act(async () => notes.result.current[1](rate(NO_NOTES, 4)));
  expect(notes.result.current[0].rating).toBe(4);
  expect(version.result.current).toBe(before + 1);
});

// Shared by the skier's choice (part G): the file says what the server has
// to hear of each day, and a send that did not go waits for the next.

function senders(answer: SkiDaySent = "sent") {
  return {
    share: jest.fn(async (_key: string, _notes: unknown) => answer),
    unshare: jest.fn(async (_key: string) => answer),
  };
}

test("off at first; on, the day waits to be sent, and sent it is shared", async () => {
  saveNotes("k1", { rating: 4, apres: true });
  expect(isShared(loadNotes("k1"))).toBe(false);
  expect(waitingShares()).toEqual([]);
  shareNotes("k1", true);
  expect(loadNotes("k1").sharing).toBe("put");
  expect(waitingShares()).toEqual(["k1"]);
  const sent = senders();
  await sendShares(sent);
  expect(sent.share).toHaveBeenCalledWith("k1", { rating: 4, apres: true });
  expect(loadNotes("k1").sharing).toBe("sent");
  expect(lastShareOf("k1")).toBe("sent");
  forgetNotes();
  expect(loadNotes("k1")).toEqual({ rating: 4, apres: true, sharing: "sent" });
});

test("a day with nothing said has nothing to share", () => {
  shareNotes("k1", true);
  expect(loadNotes("k1")).toEqual(NO_NOTES);
  expect(waitingShares()).toEqual([]);
});

test("a shared day changed is sent again; with nothing said, forgotten", async () => {
  saveNotes("k1", { rating: 4, apres: true });
  shareNotes("k1", true);
  await sendShares(senders());
  saveNotes("k1", { ...loadNotes("k1"), rating: 2 });
  expect(loadNotes("k1")).toEqual({ rating: 2, apres: true, sharing: "put" });
  await sendShares(senders());
  saveNotes("k1", { rating: null, apres: null });
  // Kept, empty, while the server has to forget it.
  expect(loadNotes("k1").sharing).toBe("delete");
  const gone = senders();
  await sendShares(gone);
  expect(gone.unshare).toHaveBeenCalledWith("k1");
  expect(loadNotes("k1")).toEqual(NO_NOTES);
  expect(JSON.parse(file().textSync())).toEqual({});
});

test("off, the server forgets them and the day stays on the phone", async () => {
  saveNotes("k1", { rating: 5, apres: false });
  shareNotes("k1", true);
  await sendShares(senders());
  shareNotes("k1", false);
  expect(loadNotes("k1").sharing).toBe("delete");
  await sendShares(senders());
  expect(loadNotes("k1")).toEqual({ rating: 5, apres: false });
});

test("not sent: it waits; refused: it is shared no more", async () => {
  saveNotes("k1", { rating: 3, apres: true });
  shareNotes("k1", true);
  await sendShares(senders("later"));
  expect(loadNotes("k1").sharing).toBe("put");
  expect(lastShareOf("k1")).toBe("later");
  await sendShares(senders("refused"));
  expect(isShared(loadNotes("k1"))).toBe(false);
  expect(waitingShares()).toEqual([]);
});

test("only the days asked for are sent", async () => {
  saveNotes("k1", { rating: 3, apres: null });
  saveNotes("k2", { rating: 4, apres: null });
  shareNotes("k1", true);
  shareNotes("k2", true);
  const sent = senders();
  await sendShares(sent, new Set(["k2"]));
  expect(sent.share).toHaveBeenCalledTimes(1);
  expect(waitingShares()).toEqual(["k1"]);
});

test("a day changed while on its way is sent again", async () => {
  saveNotes("k1", { rating: 3, apres: null });
  shareNotes("k1", true);
  const share = jest.fn(async (_key: string, _notes: unknown): Promise<SkiDaySent> => {
    if (share.mock.calls.length === 1) {
      saveNotes("k1", { ...loadNotes("k1"), rating: 5 });
    }
    return "sent";
  });
  await sendShares({ share, unshare: jest.fn(async () => "sent" as const) });
  expect(share).toHaveBeenNthCalledWith(2, "k1", { rating: 5, apres: null });
  expect(loadNotes("k1").sharing).toBe("sent");
});

test("a file's sharing: kept only with notes, or to forget them", () => {
  expect(notesOf({ rating: 3, apres: null, sharing: "sent" })).toEqual({
    rating: 3,
    apres: null,
    sharing: "sent",
  });
  expect(notesOf({ rating: null, apres: null, sharing: "delete" })).toEqual({
    rating: null,
    apres: null,
    sharing: "delete",
  });
  expect(notesOf({ rating: null, apres: null, sharing: "put" })).toBeNull();
  expect(notesOf({ rating: 2, apres: null, sharing: "yes" })).toEqual({
    rating: 2,
    apres: null,
  });
});

// TASK-566: the file is written through a copy beside it.
const NOTES_URI = `file:///documents/${DAY_NOTES_FILE}`;
const NOTES_COPY_URI = `${NOTES_URI}.copy`;

test("a save cut short after the file was emptied loses no day's notes", () => {
  saveNotes("k1", { rating: 4, apres: true });
  disk.failingWrites.add(NOTES_URI);
  saveNotes("k2", { rating: 2, apres: false });
  expect(disk.files.get(NOTES_URI)).toBe("");
  // The next opening reads the copy.
  forgetNotes();
  expect(loadNotes("k1")).toEqual({ rating: 4, apres: true });
  expect(loadNotes("k2")).toEqual({ rating: 2, apres: false });
});

test("a copy that could not be written leaves the notes of before", () => {
  saveNotes("k1", { rating: 4, apres: true });
  disk.failingWrites.add(NOTES_COPY_URI);
  saveNotes("k1", { rating: 1, apres: true });
  forgetNotes();
  expect(loadNotes("k1")).toEqual({ rating: 4, apres: true });
});

test("a file kept before the copy existed is read as it is, a shared day too", () => {
  disk.files.set(
    NOTES_URI,
    JSON.stringify({
      k1: { rating: 5, apres: true, sharing: "sent" },
      k2: { rating: 3, apres: null },
    }),
  );
  expect(loadNotes("k1")).toEqual({ rating: 5, apres: true, sharing: "sent" });
  expect(loadNotes("k2")).toEqual({ rating: 3, apres: null });
  expect(disk.files.has(NOTES_COPY_URI)).toBe(false);
});
