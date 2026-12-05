import readingExample from "@shaperoute/shared-types/fixtures/food-photo-reading.json";

import type { AccountOutcome } from "../../api/accounts";
import type { FoodPhotoReading } from "./foodPhotoApi";
import type { MemoryDisk } from "./memoryDisk";
import {
  loadPhotoReading,
  newPhotoReading,
  PHOTO_READING_FILE,
  PHOTO_READING_GIVE_UP_MS,
  photoReadingFrom,
  savePhotoReading,
  whileWaiting,
  withAnswer,
} from "./photoReadings";

// The photo being read, kept on the phone (TASK-489 part M): the list is
// written down the moment it comes, because the server forgets it.

jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk").memoryDisk());

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

afterEach(() => {
  disk.files.clear();
  disk.state.failing = false;
});

const SENT = 1_764_760_000_000;
const PHOTO = "nutrition-photo-2026-12-03-lunch-1764760000000.jpg";
const WAITING = newPhotoReading(readingExample.id, "2026-12-03", "lunch", PHOTO, SENT);
const DONE = readingExample as FoodPhotoReading;

function ok(status: FoodPhotoReading["status"]): AccountOutcome<FoodPhotoReading> {
  return {
    kind: "ok",
    value: status === "done" ? DONE : { id: DONE.id, status, items: null },
  };
}

function refused(code: string): AccountOutcome<FoodPhotoReading> {
  return {
    kind: "api_error",
    code,
    message: "…",
    suggested_distance_m: null,
    reason: null,
    retryAfterS: null,
  } as AccountOutcome<FoodPhotoReading>;
}

test("a photo just sent waits, with the meal it is for", () => {
  expect(WAITING).toEqual({
    id: readingExample.id,
    day: "2026-12-03",
    meal: "lunch",
    photo: PHOTO,
    sentAt: SENT,
    state: "waiting",
    items: null,
  });
});

test("in the queue or being read, the phone goes on waiting", () => {
  expect(withAnswer(WAITING, ok("queued"), SENT + 5000)).toBe(WAITING);
  expect(withAnswer(WAITING, ok("reading"), SENT + 60_000)).toBe(WAITING);
});

test("the list is written down when it comes; no food is an empty list", () => {
  expect(withAnswer(WAITING, ok("done"), SENT + 150_000)).toEqual({
    ...WAITING,
    state: "ready",
    items: readingExample.items,
  });
  const nothing: AccountOutcome<FoodPhotoReading> = {
    kind: "ok",
    value: { id: DONE.id, status: "done", items: [] },
  };
  expect(withAnswer(WAITING, nothing, SENT + 150_000)).toMatchObject({
    state: "ready",
    items: [],
  });
});

test("a reading the server could not make, or made with the model off, failed", () => {
  expect(withAnswer(WAITING, ok("failed"), SENT + 480_000).state).toBe("failed");
  expect(withAnswer(WAITING, refused("ai_unavailable"), SENT + 9000).state).toBe(
    "failed",
  );
});

test("a reading the server forgot is lost", () => {
  expect(withAnswer(WAITING, refused("http_error"), SENT + 700_000)).toEqual({
    ...WAITING,
    state: "lost",
  });
});

test("no network, a broken answer or a session that ended keep it waiting", () => {
  const silent: AccountOutcome<FoodPhotoReading>[] = [
    { kind: "unreachable", url: "http://api" },
    { kind: "bad_answer", status: 502 },
    refused("unauthorized"),
  ];
  for (const outcome of silent) {
    expect(withAnswer(WAITING, outcome, SENT + 60_000)).toBe(WAITING);
    expect(
      withAnswer(WAITING, outcome, SENT + PHOTO_READING_GIVE_UP_MS + 1).state,
    ).toBe("lost");
  }
  expect(
    withAnswer(WAITING, ok("queued"), SENT + PHOTO_READING_GIVE_UP_MS + 1).state,
  ).toBe("lost");
  expect(whileWaiting(WAITING, SENT + PHOTO_READING_GIVE_UP_MS)).toBe(WAITING);
});

test("a list written down is never replaced or lost to a later answer", () => {
  const ready = withAnswer(WAITING, ok("done"), SENT + 150_000);
  expect(withAnswer(ready, refused("http_error"), SENT + 900_000)).toBe(ready);
  expect(withAnswer(ready, ok("failed"), SENT + 900_000)).toBe(ready);
  expect(whileWaiting(ready, SENT + PHOTO_READING_GIVE_UP_MS * 2)).toBe(ready);
});

test("the reading is read back at the next opening, and forgotten when done with", () => {
  expect(loadPhotoReading()).toBeNull();
  const ready = withAnswer(WAITING, ok("done"), SENT + 150_000);
  expect(savePhotoReading(WAITING)).toBe(true);
  expect(loadPhotoReading()).toEqual(WAITING);
  expect(savePhotoReading(ready)).toBe(true);
  expect(loadPhotoReading()).toEqual(ready);
  expect(savePhotoReading(null)).toBe(true);
  expect(loadPhotoReading()).toBeNull();
  expect(disk.files.size).toBe(0);
});

test("a full phone says the reading was not kept", () => {
  disk.state.failing = true;
  expect(savePhotoReading(WAITING)).toBe(false);
});

test("a file that is not a reading is none; a list keeps only foods and grams", () => {
  const file = `file:///documents/${PHOTO_READING_FILE}`;
  disk.files.set(file, "{not json");
  expect(loadPhotoReading()).toBeNull();
  for (const broken of [
    null,
    [],
    { ...WAITING, id: "" },
    { ...WAITING, day: "2026-13-40" },
    { ...WAITING, meal: "brunch" },
    { ...WAITING, photo: "nutrition-plan.json" },
    { ...WAITING, sentAt: "now" },
    { ...WAITING, state: "later" },
    { ...WAITING, state: "ready", items: null },
  ]) {
    expect(photoReadingFrom(broken)).toBeNull();
  }
  expect(
    photoReadingFrom({
      ...WAITING,
      state: "ready",
      items: [{ name: "rice", grams: 120 }, { name: "rice" }, "pasta"],
      extra: true,
    }),
  ).toEqual({ ...WAITING, state: "ready", items: [{ name: "rice", grams: 120 }] });
  // A list on a reading that is not ready is not kept.
  expect(photoReadingFrom({ ...WAITING, items: [{ name: "rice", grams: 1 }] })).toEqual(
    WAITING,
  );
});

/** Makes each write of `uri` fail after the file was emptied: the app
 * closed by iOS in between, or the phone full (TASK-566). */
function failWritesOf(uri: string): jest.SpyInstance {
  const write = disk.File.prototype.write;
  return jest.spyOn(disk.File.prototype, "write").mockImplementation(function (
    this: { uri: string },
    text: string,
  ) {
    if (this.uri === uri) {
      throw new Error("No space left on device");
    }
    write.call(this, text);
  });
}

test("a save cut short after the file was emptied keeps the reading", () => {
  const file = `file:///documents/${PHOTO_READING_FILE}`;
  expect(savePhotoReading(WAITING)).toBe(true);
  const ready = withAnswer(WAITING, ok("done"), SENT + 1000);
  const spy = failWritesOf(file);
  try {
    expect(savePhotoReading(ready)).toBe(false);
  } finally {
    spy.mockRestore();
  }
  expect(disk.files.get(file)).toBe("");
  expect(loadPhotoReading()).toEqual(ready);
});

test("a reading kept before the copy existed is read as it is", () => {
  const file = `file:///documents/${PHOTO_READING_FILE}`;
  disk.files.set(file, JSON.stringify(WAITING));
  expect(loadPhotoReading()).toEqual(WAITING);
  expect(disk.files.has(`${file}.copy`)).toBe(false);
});
