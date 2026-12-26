import activities from "@shaperoute/shared-types/fixtures/activities.json";
import request from "@shaperoute/shared-types/fixtures/activity-request.json";
import myDrawing from "@shaperoute/shared-types/fixtures/my-drawing.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { LatLon, RunActivity, Session } from "@shaperoute/shared-types";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import { apiError } from "../account/testing";
import type { Account } from "../account/useAccount";
import type { ActivityRequest } from "../api/activities";
import { type DrawingChoice, isChosen, NOT_CHOSEN } from "../api/drawings";
import { asFlight } from "../imports/flightQueue";
import type { ImportedRun } from "../imports/importFile";
import type { SavedRun } from "../navigation/trackStore";
import { useActivitiesOf } from "./activitiesDoor";
import { keepWaiting, loadOutbox, type Waiting } from "./outbox";

// Every activity that ends on the phone goes to the API with its sport, from
// the one door they all pass (TASK-707): recorded here or on the watch, added
// from a file or from Apple Health, or waiting since before the update. With an
// API that does not know the sport yet it is saved as before, once.

// The phone's documents folder, in memory.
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
const URL = "http://api";
const signedIn = session as Session;
const OWNER = signedIn.user.id;
const doors = { onList: jest.fn(), onAccount: jest.fn(), onOpened: jest.fn() };
const ACCOUNT: Account = {
  state: { status: "signedIn", session: signedIn },
  busy: null,
  problem: null,
  signUp: jest.fn(),
  signIn: jest.fn(),
  signOut: jest.fn(),
  deleteAccount: jest.fn(),
  editProfile: jest.fn(),
  changeEmail: jest.fn(),
  changePhone: jest.fn(),
  changeNotifications: jest.fn(),
  clearProblem: jest.fn(),
  sessionEnded: jest.fn(),
};
const RUN: SavedRun = {
  version: 1,
  route: [],
  track: {
    fixes: request.track.map((fix) => ({
      point: fix.point as LatLon,
      timeMs: fix.time_ms,
      accuracyM: fix.accuracy_m,
    })),
    distanceM: 4007,
    pauses: [],
  },
  status: "stopped",
};

/** An API with every PUT it got: what of which activity, and its sport. It
 * takes an activity once, and refuses the sports it does not know. */
function api(unknown: readonly string[] = []) {
  const puts: [string, string, unknown][] = [];
  const kept = new Map<string, unknown>();
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const [key = "", what = "activity"] = url
      .replace(`${URL}/me/activities`, "")
      .split("/")
      .slice(1);
    if (init?.method !== "PUT") {
      return Response.json(activities);
    }
    if (what === "stats") {
      return Response.json({});
    }
    const { activity } = JSON.parse(String(init.body)) as { activity?: string };
    puts.push([what, key, activity]);
    if (what === "drawing") {
      return Response.json(myDrawing);
    }
    if (activity !== undefined && unknown.includes(activity)) {
      const message = "activity: Input should be 'running' or 'cycling'";
      return Response.json(apiError("invalid_request", message), { status: 422 });
    }
    expect(kept.has(key)).toBe(false);
    kept.set(key, activity);
    return Response.json(activities.activities[0], { status: 201 });
  });
  return { fetchFn, puts, kept };
}

async function door(fetchFn: jest.Mock) {
  const { result } = await renderHook(() =>
    useActivitiesOf(URL, ACCOUNT, doors, { fetchFn, key: null }),
  );
  return result;
}

function chosen(activity: RunActivity): DrawingChoice {
  return { ...NOT_CHOSEN, activity };
}

beforeEach(() => {
  files.clear();
});

test.each(["skiing", "paragliding", "golf", "walking"] as const)(
  "«Save» on %s says it with the activity, before the drawing",
  async (sport) => {
    const { fetchFn, puts } = api();
    const result = await door(fetchFn);
    await act(async () => {
      result.current.toDrawing(chosen(sport));
      expect(result.current.record(RUN, null)).toBe(true);
    });
    await waitFor(() => expect(puts).toHaveLength(2));
    const [[, key]] = puts;
    expect(puts).toEqual([
      ["activity", key, sport],
      ["drawing", key, sport],
    ]);
  },
);

test("a run with nothing chosen says it is a run, and sends no drawing", async () => {
  expect(isChosen(NOT_CHOSEN)).toBe(false);
  const { fetchFn, puts } = api();
  const result = await door(fetchFn);
  await act(async () => {
    result.current.toDrawing(null);
    expect(result.current.record(RUN, null)).toBe(true);
  });
  await waitFor(() => expect(loadOutbox()).toEqual([]));
  expect(puts).toEqual([["activity", expect.any(String), "running"]]);
});

/** As an older app left it on the phone: the sport only in the choice. */
function waits(id: string, activity: RunActivity): void {
  const run: Waiting = {
    id,
    owner: OWNER,
    request: request as ActivityRequest,
    drawing: chosen(activity),
  };
  expect(keepWaiting(run)).toBe("kept");
}

test("one that waited without a network since before the update says it too", async () => {
  waits("a", "cycling");
  const { fetchFn, puts } = api();
  await door(fetchFn);
  await waitFor(() => expect(puts).toHaveLength(2));
  expect(puts[0]).toEqual(["activity", "a", "cycling"]);
});

test("a sport the API does not know: each saved once, and its drawing says it", async () => {
  waits("a", "surfing");
  waits("b", "surfing");
  waits("c", "cycling");
  const { fetchFn, puts, kept } = api(["surfing"]);
  await door(fetchFn);
  await waitFor(() => expect(puts).toHaveLength(7));
  expect(puts).toEqual([
    // Refused for its sport, then taken without it, under its own key.
    ["activity", "a", "surfing"],
    ["activity", "a", undefined],
    // The next one of the round does not ask again; another sport does.
    ["activity", "b", undefined],
    ["activity", "c", "cycling"],
    ["drawing", "a", "surfing"],
    ["drawing", "b", "surfing"],
    ["drawing", "c", "cycling"],
  ]);
  expect([...kept.keys()]).toEqual(["a", "b", "c"]);
  expect(loadOutbox()).toEqual([]);
});

test("asked again in a later round: the API may know it by then", async () => {
  waits("a", "surfing");
  const unknown = ["surfing"];
  const { fetchFn, puts } = api(unknown);
  const result = await door(fetchFn);
  await waitFor(() => expect(puts).toHaveLength(3));
  unknown.pop();
  await act(async () => {
    result.current.toDrawing(chosen("surfing"));
    expect(result.current.record(RUN, null)).toBe(true);
  });
  await waitFor(() => expect(puts).toHaveLength(5));
  expect(puts[3]).toEqual(["activity", expect.any(String), "surfing"]);
});

test("an activity from a file says the sport of its form, flights added together theirs", async () => {
  const { fetchFn, puts } = api();
  const result = await door(fetchFn);
  const imported = {
    id: "b",
    request: { ...request, source: "file" } as ActivityRequest,
  } as ImportedRun;
  await act(async () => {
    result.current.toDrawing(chosen("kitesurfing"));
    expect(result.current.recordImported(imported)).toBe(true);
  });
  await waitFor(() => expect(puts).toHaveLength(2));
  expect(puts[0]).toEqual(["activity", "b", "kitesurfing"]);
  await act(async () => {
    result.current.toDrawing(null);
    const flight = asFlight({ ...imported, id: "c" });
    expect(result.current.recordImported(flight)).toBe(true);
  });
  await waitFor(() => expect(puts).toHaveLength(3));
  expect(puts[2]).toEqual(["activity", "c", "paragliding"]);
});
