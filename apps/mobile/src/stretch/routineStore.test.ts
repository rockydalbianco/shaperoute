/**
 * The stretching routines on the phone (TASK-466 part E): kept without a
 * network, at most 20, the API's list merged with what waits here, one
 * account's apart from another's.
 */
import routines from "@shaperoute/shared-types/fixtures/stretch-routines.json";
import type { StretchRoutine } from "@shaperoute/shared-types";

import { answers } from "../account/testing";
import {
  dropRoutine,
  forgetRoutines,
  forgetRoutinesOf,
  hasRoomFor,
  keepRoutine,
  mergeRoutines,
  routinesOf,
  syncRoutines,
} from "./routineStore";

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
const [DESK, LONG_RUN] = routines.routines as StretchRoutine[];
const OWNER = 7;
const T0 = Date.UTC(2026, 11, 4, 9);
const MINE = { name: "Mine", items: [{ exercise: "quad", seconds: 30 as const }] };

beforeEach(() => {
  files.clear();
  forgetRoutines();
});

test("a routine kept here waits; the API's list merges with it", () => {
  const kept = keepRoutine(OWNER, null, MINE, T0);
  expect(kept).not.toBe("full");
  expect(kept !== "full" && kept.state).toBe("waiting");
  expect(kept !== "full" && kept.key).toMatch(/^[a-z0-9]{8,40}$/);
  expect(routinesOf(OWNER).map((one) => one.name)).toEqual(["Mine"]);
  expect(routinesOf(OWNER + 1)).toEqual([]);

  // The API has its two, not Mine yet: Mine stays, waiting.
  mergeRoutines(OWNER, [DESK, LONG_RUN]);
  expect(
    Object.fromEntries(routinesOf(OWNER).map((one) => [one.name, one.state])),
  ).toEqual({ "Desk break": "sent", Mine: "waiting", "After the long run": "sent" });
  // In their order: by position, then by key.
  const order = routinesOf(OWNER);
  expect(order).toEqual(
    [...order].sort((a, b) => a.position - b.position || a.key.localeCompare(b.key)),
  );

  // Changed here after the API's version: this one stays.
  keepRoutine(OWNER, DESK.key, { name: "Desk", items: DESK.items }, T0);
  mergeRoutines(OWNER, [DESK, LONG_RUN]);
  expect(routinesOf(OWNER).find((one) => one.key === DESK.key)?.name).toBe("Desk");

  // Deleted here: gone from the list, waiting to tell the API.
  dropRoutine(OWNER, LONG_RUN.key);
  expect(routinesOf(OWNER).map((one) => one.name)).not.toContain("After the long run");

  // Kept in the file: read again, the same.
  forgetRoutines();
  expect(
    routinesOf(OWNER)
      .map((one) => one.name)
      .sort(),
  ).toEqual(["Desk", "Mine"]);
});

test("a routine the API no longer has, not changed here, is gone", () => {
  mergeRoutines(OWNER, [DESK, LONG_RUN]);
  mergeRoutines(OWNER, [LONG_RUN]);
  expect(routinesOf(OWNER).map((one) => one.name)).toEqual(["After the long run"]);
});

test("at most twenty: a new one past them is refused, one kept still changes", () => {
  for (let n = 0; n < 20; n += 1) {
    expect(keepRoutine(OWNER, null, MINE, T0 + n)).not.toBe("full");
  }
  expect(hasRoomFor(OWNER)).toBe(false);
  expect(keepRoutine(OWNER, null, MINE, T0 + 99)).toBe("full");
  const first = routinesOf(OWNER)[0];
  expect(keepRoutine(OWNER, first.key, { ...MINE, name: "Again" }, T0 + 100)).not.toBe(
    "full",
  );
  // One deleted makes room.
  dropRoutine(OWNER, first.key);
  expect(hasRoomFor(OWNER)).toBe(true);
});

test("only the name and the exercises are kept of what is given", () => {
  const given = { ...MINE, key: "x", updated_at: "y", position: 9 };
  const kept = keepRoutine(OWNER, null, given, T0);
  expect(kept !== "full" && kept.position).toBe(0);
  expect(kept !== "full" && kept.items).toEqual(MINE.items);
});

test("the sync sends what waits and forgets what was deleted", async () => {
  mergeRoutines(OWNER, [DESK]);
  const mine = keepRoutine(OWNER, null, MINE, T0);
  if (mine === "full") throw new Error("full");
  dropRoutine(OWNER, DESK.key);
  const calls: string[] = [];
  const fetchFn = jest.fn((url: string, init?: RequestInit) => {
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (init?.method === "PUT") {
      const { owner: _o, state: _s, ...back } = mine;
      return answers({ status: 201, body: back })(url, init);
    }
    if (init?.method === "DELETE") {
      return answers({ status: 204 })(url, init);
    }
    return answers({ status: 200, body: { routines: [DESK] } })(url, init);
  });
  await syncRoutines("http://api", "t", OWNER, fetchFn as unknown as typeof fetch);
  expect(calls).toEqual([
    "GET http://api/me/stretch-routines",
    `DELETE http://api/me/stretch-routines/${DESK.key}`,
    `PUT http://api/me/stretch-routines/${mine.key}`,
  ]);
  expect(routinesOf(OWNER).map((one) => [one.name, one.state])).toEqual([
    ["Mine", "sent"],
  ]);
});

test("an account's routines leave with it, the others' stay", () => {
  keepRoutine(OWNER, null, MINE, T0);
  keepRoutine(OWNER + 1, null, { ...MINE, name: "Theirs" }, T0);
  forgetRoutinesOf(OWNER);
  expect(routinesOf(OWNER)).toEqual([]);
  expect(routinesOf(OWNER + 1).map((one) => one.name)).toEqual(["Theirs"]);
});
