import activities from "@shaperoute/shared-types/fixtures/activities.json";
import request from "@shaperoute/shared-types/fixtures/activity-request.json";
import myDrawing from "@shaperoute/shared-types/fixtures/my-drawing.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  CourtMatchRequest,
  IndoorCourtMatchRequest,
  IndoorMatchRequest,
  MatchRequest,
  PoolSwimRequest,
  Session,
  StretchSessionRequest,
} from "@shaperoute/shared-types";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { apiError } from "../account/testing";
import type { Account } from "../account/useAccount";
import type { ActivityRequest } from "../api/activities";
import { type DrawingChoice, NOT_CHOSEN } from "../api/drawings";
import { keepCourtIndoorWaiting, loadCourtIndoorOutbox } from "../match/courtIndoorOut";
import { keepIndoorWaiting, loadIndoorOutbox } from "../match/indoorOutbox";
import { keepPoolWaiting, poolToSend } from "../pool/poolOutbox";
import { keepPhotos, photosOnPhone } from "../social/drawingPhotos";
import { keepStretchWaiting, stretchToSend } from "../stretchSport/stretchOutbox";
import { useActivitiesOf } from "./activitiesDoor";
import { keepWaiting, loadOutbox, markRefused, type Waiting } from "./outbox";

/**
 * A run deleted stays deleted, and nothing of it is seen by others after
 * (TASK-705): its photos when the same file is added again, the run itself
 * when the answer to its upload was lost.
 */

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
    move(to: { uri: string }): void {
      files.set(to.uri, files.get(this.uri) ?? "");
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
const RUN = { id: "x", request: request as ActivityRequest };
const EVERYONE: DrawingChoice = {
  ...NOT_CHOSEN,
  title: "Lake",
  visibility: "everyone",
};
const ONLY_ME: DrawingChoice = { ...NOT_CHOSEN, title: "Lake" };

let comeBack: () => void = () => {};

beforeEach(() => {
  files.clear();
  setCurrentOwner(OWNER);
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    comeBack = () => (listener as (next: AppStateStatus) => void)("active");
    return { remove: jest.fn() } as unknown as ReturnType<
      typeof AppState.addEventListener
    >;
  });
});
afterEach(() => {
  setCurrentOwner(null);
  jest.restoreAllMocks();
});

/** An API that keeps the runs it takes; `lost` loses the answer of a call it
 * has done, `offline` does none. `calls`: what it did, a photo by its bytes. */
function api(...has: string[]) {
  const state = {
    runs: new Set(has),
    calls: [] as string[],
    lost: "",
    offline: false,
    hold: null as Promise<void> | null,
  };
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const [id, ...rest] = url.replace(`${URL}/me/activities`, "").slice(1).split("/");
    if (state.offline) {
      throw new TypeError("Network request failed");
    }
    if (rest[0] === "stats") {
      return Response.json({});
    }
    if (id === "") {
      const list = [...state.runs].map((one) => ({
        ...activities.activities[0],
        id: one,
      }));
      return Response.json({ activities: list, next: null, total: list.length });
    }
    if (method === "GET") {
      return state.runs.has(id)
        ? Response.json({ ...activities.activities[0], id, track: request.track })
        : Response.json(apiError("http_error", "No activity with this key."), {
            status: 404,
          });
    }
    const body = init?.body === undefined ? {} : JSON.parse(String(init.body));
    const what = [id, ...rest].join("/");
    state.calls.push(
      `${method} ${what}${"image" in body ? ` ${body.image}` : ""}${
        "visibility" in body ? ` ${body.visibility}` : ""
      }`,
    );
    if (rest.length === 0) {
      if (method === "DELETE") {
        state.runs.delete(id);
      } else {
        state.runs.add(id);
      }
    }
    if (state.hold !== null && method === "DELETE") {
      await state.hold;
    }
    if (state.lost === `${method} ${what}`) {
      throw new TypeError("Network request failed");
    }
    if (method === "DELETE") {
      return new Response(null, { status: 204 });
    }
    return rest.length === 0
      ? Response.json({ ...activities.activities[0], id })
      : Response.json({ ...myDrawing, key: id, visibility: body.visibility });
  });
  return { state, fetchFn };
}

async function door(fetchFn: jest.Mock) {
  const account = {
    state: { status: "signedIn", session: signedIn },
    sessionEnded: jest.fn(),
  } as unknown as Account;
  const { result } = await renderHook(() =>
    useActivitiesOf(URL, account, doors, { fetchFn, key: null }),
  );
  await act(async () => {});
  return result;
}
type Door = Awaited<ReturnType<typeof door>>;

/** The same file added again: asked for first, then saved, if not here. */
async function addAgain(result: Door, choice: DrawingChoice, photos: string[]) {
  let had = true;
  await act(async () => {
    had = await result.current.alreadyKept("x");
  });
  await act(async () => {
    result.current.toDrawing(choice);
    result.current.toPhotos(photos);
    result.current.recordImported(RUN);
  });
  return had;
}

const photosOf = () => photosOnPhone(OWNER, "x").map((photo) => photo.base64);

test("added again after a «Delete» with no answer, it does not show the photos of before", async () => {
  const { state, fetchFn } = api("x");
  keepPhotos(OWNER, "x", ["PRIV1", "PRIV2", "PRIV3"]);
  const result = await door(fetchFn);
  state.lost = "DELETE x";
  await act(async () => result.current.remove("x"));
  expect(photosOf()).toHaveLength(3);
  // The list read again no longer has it.
  await act(async () => result.current.refresh());
  expect(await addAgain(result, EVERYONE, ["NEW1"])).toBe(false);
  await waitFor(() => expect(state.calls).toContain("PUT x/drawing/photos/1 NEW1"));
  expect(state.calls.join()).not.toContain("PRIV");
  expect(photosOf()).toEqual(["NEW1"]);
});

test("the same after it was deleted from another phone, or refused and discarded", async () => {
  const elsewhere = api();
  keepPhotos(OWNER, "x", ["PRIV1", "PRIV2"]);
  const one = await door(elsewhere.fetchFn);
  await addAgain(one, EVERYONE, ["NEW1"]);
  await waitFor(() =>
    expect(elsewhere.state.calls).toContain("PUT x/drawing/photos/1 NEW1"),
  );
  expect(elsewhere.state.calls.join()).not.toContain("PRIV");

  files.clear();
  keepWaiting({ ...RUN, owner: OWNER } as Waiting);
  markRefused(OWNER, "x", { code: "invalid_request", message: "Full." });
  keepPhotos(OWNER, "x", ["PRIV1", "PRIV2"]);
  const other = await door(api().fetchFn);
  await act(async () => other.current.discard("x"));
  expect(loadOutbox()).toEqual([]);
  expect(photosOf()).toEqual([]);
});

test("without a network nothing says it is gone: its photos stay", async () => {
  const { state, fetchFn } = api("x");
  state.offline = true;
  keepPhotos(OWNER, "x", ["PRIV1", "PRIV2", "PRIV3"]);
  const result = await door(fetchFn);
  expect(await addAgain(result, ONLY_ME, [])).toBe(false);
  expect(photosOf()).toEqual(["PRIV1", "PRIV2", "PRIV3"]);
});

test("a run deleted does not go up again from the file of those to send", async () => {
  const { state, fetchFn } = api();
  keepWaiting({ ...RUN, owner: OWNER, drawing: EVERYONE } as Waiting);
  // Taken by the API, its answer lost.
  state.lost = "PUT x";
  const result = await door(fetchFn);
  await waitFor(() => expect(state.runs.has("x")).toBe(true));
  expect(loadOutbox()).toHaveLength(1);
  await act(async () => result.current.refresh());
  await waitFor(() => expect(result.current.list.map(({ id }) => id)).toEqual(["x"]));
  await act(async () => result.current.remove("x"));
  expect(loadOutbox()).toEqual([]);
  expect(result.current.waiting).toBe(0);
  state.lost = "";
  state.calls.length = 0;
  await act(async () => comeBack());
  expect(state.calls).toEqual([]);
  expect(state.runs.has("x")).toBe(false);
});

test("nor from those of the pool, of stretching and of the matches indoors", async () => {
  const times = {
    started_at: "2026-12-04T19:00:00Z",
    ended_at: "2026-12-04T19:30:00Z",
  };
  const { fetchFn } = api("x");
  const result = await door(fetchFn);
  const keepAll = () => {
    const run = { ...times, activity: "futsal", distance_m: null };
    keepPoolWaiting({
      owner: OWNER,
      key: "x",
      request: { ...times, pool_length_m: 25, lengths: 40 } as PoolSwimRequest,
    });
    keepStretchWaiting({
      owner: OWNER,
      key: "x",
      request: { ...times, routine: "neck" } as StretchSessionRequest,
    });
    keepIndoorWaiting({
      key: "x",
      run: run as unknown as IndoorMatchRequest,
      match: { halves: [], events: [] } as unknown as MatchRequest,
    });
    keepCourtIndoorWaiting({
      key: "x",
      run: { ...run, activity: "padel" } as unknown as IndoorCourtMatchRequest,
      match: { score_us: 1, score_them: 0 } as unknown as CourtMatchRequest,
    });
  };
  const left = () => [
    poolToSend(OWNER).length,
    stretchToSend(OWNER).length,
    loadIndoorOutbox().length,
    loadCourtIndoorOutbox().length,
  ];
  keepAll();
  expect(left()).toEqual([1, 1, 1, 1]);
  await act(async () => result.current.remove("x"));
  expect(left()).toEqual([0, 0, 0, 0]);

  // The files of the matches are of the account signed in now: another's by
  // the time the answer comes, they are not touched.
  setCurrentOwner(OWNER + 1);
  keepAll();
  await act(async () => result.current.remove("x"));
  expect(left()).toEqual([0, 0, 1, 1]);
});

test("added again while its «Delete» is on its way, the new one is kept whole", async () => {
  const { state, fetchFn } = api("x");
  keepPhotos(OWNER, "x", ["PRIV1"]);
  const result = await door(fetchFn);
  let answer: () => void = () => {};
  state.hold = new Promise((resolve) => {
    answer = resolve;
  });
  await act(async () => result.current.remove("x"));
  state.lost = "PUT x";
  await addAgain(result, ONLY_ME, ["NEW1"]);
  expect(loadOutbox()).toHaveLength(1);
  await act(async () => answer());
  // The late answer is about the one before.
  expect(photosOf()).toEqual(["NEW1"]);
  expect(loadOutbox()).toHaveLength(1);
});
