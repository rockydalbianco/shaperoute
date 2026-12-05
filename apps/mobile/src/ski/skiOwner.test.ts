import { setCurrentOwner } from "../account/currentOwner";
import { forgetPhoneDataOf } from "../account/phoneOwners";
import type { SavedRun } from "../navigation/trackStore";
import {
  DAY_NOTES_FILE,
  forgetNotes,
  loadNotes,
  NO_NOTES,
  saveNotes,
  sendShares,
  shareNotes,
  waitingShares,
} from "./dayNotesStore";
import {
  GEAR_SAVE_MS,
  loadGear,
  loadPending,
  onSkiDayChange,
  queueSkiDay,
  saveGear,
  saveGearSoon,
  saveSnow,
  SKI_DAY_FILE,
} from "./skiDayStore";

// The ski days and the ski notes belong to the account signed in (TASK-566,
// the user's choice «Sì, per account», as the body since TASK-507 D):
// another account on the same phone sees none of them, and what one account
// has waiting is never sent with another's token.

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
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
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const doc = (name: string) => `file:///documents/${name}`;

const NOW = 1_793_610_000_000;
const FIRST = { point: [46.38, 11.52] as [number, number], timeMs: NOW - 3_600_000 };
const RUN = { track: { fixes: [FIRST] } } as unknown as SavedRun;

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  forgetNotes();
});

afterEach(() => {
  jest.useRealTimers();
});

test("another account sees none of the notes and days of the first, which finds them again", () => {
  setCurrentOwner(11);
  saveNotes("k1", { rating: 5, apres: true });
  saveSnow("powder");
  queueSkiDay(RUN, NOW);
  setCurrentOwner(22);
  expect(loadNotes("k1")).toEqual(NO_NOTES);
  expect(loadPending()).toEqual([]);
  setCurrentOwner(11);
  expect(loadNotes("k1")).toEqual({ rating: 5, apres: true });
  expect(loadPending()).toHaveLength(1);
});

test("the shares one account has waiting are not sent with another's token", async () => {
  setCurrentOwner(11);
  saveNotes("k1", { rating: 4, apres: false });
  shareNotes("k1", true);
  expect(waitingShares()).toEqual(["k1"]);
  setCurrentOwner(22);
  expect(waitingShares()).toEqual([]);
  const share = jest.fn(async () => "sent" as const);
  const unshare = jest.fn(async () => "sent" as const);
  await sendShares({ share, unshare });
  expect(share).not.toHaveBeenCalled();
  expect(unshare).not.toHaveBeenCalled();
});

test("the files of a phone from before go, with their copies, to the first account that reads them", () => {
  const notes = JSON.stringify({ k1: { rating: 3, apres: null } });
  const day = JSON.stringify({
    resort: null,
    snow: null,
    gear: "Skis 170",
    pending: [],
  });
  files.set(doc(DAY_NOTES_FILE), notes);
  files.set(doc(`${DAY_NOTES_FILE}.copy`), notes);
  files.set(doc(SKI_DAY_FILE), day);
  files.set(doc(`${SKI_DAY_FILE}.copy`), day);
  setCurrentOwner(11);
  // Read only, nothing saved.
  expect(loadNotes("k1")).toEqual({ rating: 3, apres: null });
  expect(loadGear()).toBe("Skis 170");
  setCurrentOwner(22);
  expect(loadNotes("k1")).toEqual(NO_NOTES);
  expect(loadGear()).toBe("");
});

test("the gear being written goes to the file of the account that wrote it, or nowhere", () => {
  jest.useFakeTimers();
  setCurrentOwner(11);
  saveGear("Skis 170");
  saveGearSoon("Skis 170, poles");
  setCurrentOwner(22);
  jest.advanceTimersByTime(GEAR_SAVE_MS);
  expect(loadGear()).toBe("");
  setCurrentOwner(11);
  expect(loadGear()).toBe("Skis 170");
});

test("the outbox is told when another account signs in", () => {
  const told = jest.fn();
  const stop = onSkiDayChange(told);
  setCurrentOwner(11);
  stop();
  expect(told).toHaveBeenCalled();
});

test("an account let go takes its ski days and notes, with their copies, not another's", () => {
  setCurrentOwner(11);
  saveNotes("k1", { rating: 5, apres: true });
  saveGear("Skis 170");
  setCurrentOwner(22);
  saveNotes("k2", { rating: 2, apres: false });
  forgetPhoneDataOf(11);
  expect([...files.keys()].filter((uri) => uri.includes(".11."))).toEqual([]);
  expect(loadNotes("k2")).toEqual({ rating: 2, apres: false });
  setCurrentOwner(11);
  expect(loadNotes("k1")).toEqual(NO_NOTES);
  expect(loadGear()).toBe("");
});
