import {
  asFlight,
  type FlightQueueDoors,
  type FlightsProgress,
  importFlights,
  OUTBOX_ROOM,
  WAIT_MS,
} from "./flightQueue";
import type { ImportedRun } from "./importFile";
import type { Picked } from "./pickActivityFile";
import type { FlightFile } from "./pickFlightFiles";

// «Import several flights» (TASK-642): the files one at a time, the
// duplicates skipped, the phone's queue never past its room, «Stop», and a
// summary that adds up to the files picked.

/** An invented flight starting at 10:MM:00 on 31 May 2026: no real pilot,
 * glider or place. */
function igc(minute: number): string {
  const mm = String(minute).padStart(2, "0");
  return [
    "AXXXabc Test Vario",
    "HFDTEDATE:310526,01",
    `B10${mm}004543200N01050400EA0000001700`,
    `B10${mm}014543300N01050500EA0000001705`,
  ].join("\r\n");
}

const GPX =
  '<?xml version="1.0"?><gpx><trk><trkseg>' +
  '<trkpt lat="46.0" lon="11.0"><time>2026-05-31T10:00:00Z</time></trkpt>' +
  '<trkpt lat="46.001" lon="11.0"><time>2026-05-31T10:00:10Z</time></trkpt>' +
  "</trkseg></trk></gpx>";

const bytes = (text: string) => new Uint8Array(Buffer.from(text, "utf8"));

/** A file picked: its content, read once; `dropped` tells which copies
 * were deleted unread. */
function picked(
  name: string,
  read: Picked,
  log: { read: string[]; dropped: string[] },
) {
  return {
    name,
    read: jest.fn(async () => {
      log.read.push(name);
      return read;
    }),
    drop: jest.fn(() => log.dropped.push(name)),
  } satisfies FlightFile;
}

function doors(over: Partial<FlightQueueDoors> = {}) {
  const kept: ImportedRun[] = [];
  const shown: FlightsProgress[] = [];
  const all = {
    alreadyKept: jest.fn(async (_id: string) => false),
    waiting: jest.fn((): number | null => 0),
    keep: jest.fn((run: ImportedRun) => {
      kept.push(run);
      return true;
    }),
    sleep: jest.fn(async (_ms: number) => {}),
    stopped: jest.fn(() => false),
    onProgress: jest.fn((progress: FlightsProgress) => shown.push(progress)),
    ...over,
  };
  return { all, kept, shown };
}

test("each IGC becomes a paragliding flight without a drawing, in order", async () => {
  const log = { read: [] as string[], dropped: [] as string[] };
  const files = [1, 2, 3].map((m) =>
    picked(`f${m}.igc`, { kind: "picked", bytes: bytes(igc(m)) }, log),
  );
  const { all, kept, shown } = doors();
  const end = await importFlights(files, all);
  expect(end).toEqual({
    at: 3,
    total: 3,
    added: 3,
    same: 0,
    notRead: [],
    waiting: false,
    end: "done",
  });
  expect(log.read).toEqual(["f1.igc", "f2.igc", "f3.igc"]);
  expect(kept).toHaveLength(3);
  for (const run of kept) {
    expect((run.request as { activity?: string }).activity).toBe("paragliding");
    expect(run.request.source).toBe("file");
    // The whole flight, for the archive on the phone.
    expect(run.flight).not.toBeNull();
  }
  // Told before the first file and after each.
  expect(shown.map((p) => p.at)).toEqual([0, 1, 2, 3]);
  expect(log.dropped).toEqual([]);
});

test("duplicates: already kept, or picked twice in the same go", async () => {
  const log = { read: [] as string[], dropped: [] as string[] };
  const files = [
    picked("a.igc", { kind: "picked", bytes: bytes(igc(1)) }, log),
    picked("b.igc", { kind: "picked", bytes: bytes(igc(2)) }, log),
    picked("a-copy.igc", { kind: "picked", bytes: bytes(igc(1)) }, log),
  ];
  // b is the account's already.
  let calls = 0;
  const { all, kept } = doors({
    alreadyKept: jest.fn(async () => {
      calls += 1;
      return calls === 2;
    }),
  });
  const end = await importFlights(files, all);
  expect(end.added).toBe(1);
  expect(end.same).toBe(2);
  expect(end.notRead).toEqual([]);
  // The copy picked twice is not asked of the API again.
  expect(all.alreadyKept).toHaveBeenCalledTimes(2);
  expect(kept).toHaveLength(1);
});

test("a flight goes as paragliding, the rest of the run as it was", () => {
  const run = {
    id: "k",
    request: { source: "file" },
  } as unknown as ImportedRun;
  expect(asFlight(run)).toEqual({
    id: "k",
    request: { source: "file", activity: "paragliding" },
  });
  // Not the run it came from.
  expect("activity" in run.request).toBe(false);
});

test("files not read, with why; the summary adds up to the files picked", async () => {
  const log = { read: [] as string[], dropped: [] as string[] };
  const files = [
    picked("ok.igc", { kind: "picked", bytes: bytes(igc(1)) }, log),
    picked("ride.gpx", { kind: "picked", bytes: bytes(GPX) }, log),
    picked("notes.txt", { kind: "picked", bytes: bytes("hello") }, log),
    picked(
      "empty.igc",
      { kind: "picked", bytes: bytes("AXXX\r\nHFDTEDATE:310526") },
      log,
    ),
    picked("huge.igc", { kind: "too_big" }, log),
    picked("broken.igc", { kind: "unreadable" }, log),
  ];
  const { all } = doors();
  const end = await importFlights(files, all);
  expect(end.added).toBe(1);
  expect(end.notRead).toEqual([
    { name: "ride.gpx", reason: "not_igc" },
    { name: "notes.txt", reason: "not_activity_file" },
    { name: "empty.igc", reason: "igc_no_points" },
    { name: "huge.igc", reason: "too_big" },
    { name: "broken.igc", reason: "unreadable" },
  ]);
  expect(end.added + end.same + end.notRead.length).toBe(files.length);
});

test("a flight the phone would not keep is a file not read", async () => {
  const log = { read: [] as string[], dropped: [] as string[] };
  const { all } = doors({ keep: jest.fn(() => false) });
  const end = await importFlights(
    [picked("a.igc", { kind: "picked", bytes: bytes(igc(1)) }, log)],
    all,
  );
  expect(end.notRead).toEqual([{ name: "a.igc", reason: "not_kept" }]);
  expect(end.added).toBe(0);
});

test("the phone's queue full: the next flight waits until it goes down", async () => {
  const log = { read: [] as string[], dropped: [] as string[] };
  const files = [1, 2].map((m) =>
    picked(`f${m}.igc`, { kind: "picked", bytes: bytes(igc(m)) }, log),
  );
  // Full for the first flight twice (no network), then room.
  const counts = [OUTBOX_ROOM, OUTBOX_ROOM + 2, OUTBOX_ROOM - 1, 0];
  const { all, shown } = doors({
    waiting: jest.fn(() => counts.shift() ?? 0),
  });
  const end = await importFlights(files, all);
  expect(end.added).toBe(2);
  expect(all.sleep).toHaveBeenCalledTimes(2);
  expect(all.sleep).toHaveBeenCalledWith(WAIT_MS);
  // «Waiting for a connection…» shown once while it waited, then gone.
  expect(shown.filter((p) => p.waiting)).toHaveLength(1);
  expect(shown[shown.length - 1].waiting).toBe(false);
  // Never more kept than there was room for.
  expect(all.keep).toHaveBeenCalledTimes(2);
});

test("«Stop» stops after the flight under way; the copies left are deleted", async () => {
  const log = { read: [] as string[], dropped: [] as string[] };
  const files = [1, 2, 3, 4].map((m) =>
    picked(`f${m}.igc`, { kind: "picked", bytes: bytes(igc(m)) }, log),
  );
  let stop = false;
  let keeps = 0;
  const { all } = doors({
    stopped: jest.fn(() => stop),
    keep: jest.fn(() => {
      keeps += 1;
      // «Stop» pressed while the second flight goes.
      if (keeps === 2) {
        stop = true;
      }
      return true;
    }),
  });
  const end = await importFlights(files, all);
  expect(end.end).toBe("stopped");
  expect(end.added).toBe(2);
  expect(log.read).toEqual(["f1.igc", "f2.igc"]);
  expect(log.dropped).toEqual(["f3.igc", "f4.igc"]);
});

test("«Stop» while waiting for room: that flight is not added", async () => {
  const log = { read: [] as string[], dropped: [] as string[] };
  const files = [1, 2].map((m) =>
    picked(`f${m}.igc`, { kind: "picked", bytes: bytes(igc(m)) }, log),
  );
  let stop = false;
  const { all } = doors({
    waiting: jest.fn(() => OUTBOX_ROOM),
    sleep: jest.fn(async () => {
      stop = true;
    }),
    stopped: jest.fn(() => stop),
  });
  const end = await importFlights(files, all);
  expect(end).toMatchObject({ end: "stopped", added: 0, same: 0, notRead: [] });
  expect(all.keep).not.toHaveBeenCalled();
  expect(log.dropped).toEqual(["f2.igc"]);
});

test("signed out mid-way: the go ends, nothing more is kept", async () => {
  const log = { read: [] as string[], dropped: [] as string[] };
  const files = [1, 2].map((m) =>
    picked(`f${m}.igc`, { kind: "picked", bytes: bytes(igc(m)) }, log),
  );
  const { all } = doors({ waiting: jest.fn(() => null) });
  const end = await importFlights(files, all);
  expect(end.end).toBe("signed_out");
  expect(all.keep).not.toHaveBeenCalled();
  expect(log.dropped).toEqual(["f2.igc"]);
});
