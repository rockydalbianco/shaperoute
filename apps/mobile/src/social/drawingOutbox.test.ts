import request from "@shaperoute/shared-types/fixtures/activity-request.json";
import myDrawing from "@shaperoute/shared-types/fixtures/my-drawing.json";

import { answers, apiError } from "../account/testing";
import type { ActivityRequest } from "../api/activities";
import { type DrawingChoice, NOT_CHOSEN } from "../api/drawings";
import { toDrawingOf, type Waiting } from "../activities/outbox";
import { nextTurn } from "./drawingCounts";
import {
  DRAWING_OUTBOX_FILE,
  type DrawingKept,
  dropForDrawing,
  forgetForDrawing,
  keepForDrawing,
  keptDrawing,
  loadDrawingOutbox,
  MAX_DRAWINGS_WAITING,
  onDrawingsPublished,
  publishedSince,
  sendWaitingDrawings,
  waitingDrawing,
} from "./drawingOutbox";
import { keepOrder } from "./drawingOrder";
import { keepPhoto, loadDrawingPhotos, removePhoto } from "./drawingPhotos";
import { keepOutfit } from "./outfit/outfitKept";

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
const URI = `file:///documents/${DRAWING_OUTBOX_FILE}`;
const URL = "http://api";
const TOKEN = "the-token";
const options = (fetchFn: jest.Mock) => ({ fetchFn, key: null });

const ADAM = { public_id: "adam-id", username: "adam.trento" };
const HEART = {
  owner: 1,
  key: "a",
  title: "Heart",
  description: "Heavy legs.",
  activity: "running" as const,
  tags: [ADAM],
  visibility: "everyone" as const,
};
const ONLY_ME: DrawingChoice = { ...NOT_CHOSEN, title: null };

function bodyOf(fetchFn: jest.Mock, call: number): unknown {
  return JSON.parse(String(fetchFn.mock.calls[call][1]?.body));
}

beforeEach(() => {
  files.clear();
});

test("only the latest choice for a run waits, for its account", () => {
  expect(keepForDrawing(HEART)).toBe(true);
  expect(keepForDrawing({ owner: 2, key: "a", ...ONLY_ME })).toBe(true);
  expect(keepForDrawing({ ...HEART, visibility: "only_me" })).toBe(true);
  expect(loadDrawingOutbox()).toEqual([
    { owner: 2, key: "a", ...ONLY_ME },
    { ...HEART, visibility: "only_me" },
  ]);
  expect(waitingDrawing(1, "a")).toEqual({ ...HEART, visibility: "only_me" });
  expect(waitingDrawing(1, "b")).toBeNull();
});

/** The item in the file for the run `key`, with its mark and its stamp. */
function kept(key: string): DrawingKept {
  const item = keptDrawing(1, key);
  if (item === null) {
    throw new Error(`nothing kept for ${key}`);
  }
  return item;
}

test("a choice leaves the file only if no newer one took its place", () => {
  keepForDrawing(HEART);
  const first = kept("a");
  keepForDrawing({ ...HEART, visibility: "only_me" });
  dropForDrawing(first);
  expect(loadDrawingOutbox()).toEqual([{ ...HEART, visibility: "only_me" }]);
  // Made again, it is not the first (TASK-705).
  keepForDrawing(HEART);
  dropForDrawing(first);
  expect(loadDrawingOutbox()).toEqual([HEART]);
  dropForDrawing(kept("a"));
  expect(files.has(URI)).toBe(false);
});

test("a phone a long time without a network keeps the latest choices", () => {
  for (let i = 0; i <= MAX_DRAWINGS_WAITING; i += 1) {
    keepForDrawing({ ...HEART, key: `run-${i}` });
  }
  const list = loadDrawingOutbox();
  expect(list).toHaveLength(MAX_DRAWINGS_WAITING);
  expect(list[0].key).toBe("run-1");
});

test("a file that cannot be read is no choice; a choice of before TASK-208 is made whole", () => {
  files.set(URI, "not json");
  expect(loadDrawingOutbox()).toEqual([]);
  files.set(
    URI,
    JSON.stringify([
      { owner: 1, key: "a" },
      HEART,
      { owner: 1, key: "b", title: "Old heart", public: true },
    ]),
  );
  expect(loadDrawingOutbox()).toEqual([
    HEART,
    { owner: 1, key: "b", ...NOT_CHOSEN, title: "Old heart", visibility: "everyone" },
  ]);
});

test("the choices of the account go whole, and leave the file", async () => {
  keepForDrawing(HEART);
  keepForDrawing({ owner: 2, key: "b", ...ONLY_ME });
  const fetchFn = answers({ status: 200, body: myDrawing });
  expect(await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn))).toBe("done");
  expect(fetchFn).toHaveBeenCalledTimes(1);
  const [url] = fetchFn.mock.calls[0];
  expect(url).toBe("http://api/me/activities/a/drawing");
  expect(bodyOf(fetchFn, 0)).toEqual({
    title: "Heart",
    visibility: "everyone",
    description: "Heavy legs.",
    activity: "running",
    tags: ["adam-id"],
  });
  // Another account's choice is not sent with this token.
  expect(loadDrawingOutbox()).toEqual([{ owner: 2, key: "b", ...ONLY_ME }]);
});

test("after the choice go the run's photos, while others see it", async () => {
  keepForDrawing(HEART);
  keepPhoto(1, "a", 1, "AAAA");
  keepPhoto(1, "a", 3, "CCCC");
  const fetchFn = answers(
    { status: 200, body: myDrawing },
    { status: 200, body: myDrawing },
    { status: 200, body: myDrawing },
  );
  expect(await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn))).toBe("done");
  expect(fetchFn.mock.calls.map(([url]) => url)).toEqual([
    "http://api/me/activities/a/drawing",
    "http://api/me/activities/a/drawing/photos/1",
    "http://api/me/activities/a/drawing/photos/3",
  ]);
  expect(bodyOf(fetchFn, 1)).toEqual({ image: "AAAA" });
  expect(loadDrawingOutbox()).toEqual([]);
  expect(loadDrawingPhotos().map((item) => item.sent)).toEqual([true, true]);
});

describe("an entry in a monthly challenge (TASK-343 part B)", () => {
  const ENTRY = { contest: "the-contest", entered: true };
  const NOTHING = { status: 204 };
  const ENTRY_URL = `http://api/contests/the-contest/entries/${myDrawing.id}`;

  test("it waits in the file with its choice, and a choice without one has none", () => {
    keepForDrawing({ ...HEART, entry: ENTRY });
    expect(waitingDrawing(1, "a")?.entry).toEqual(ENTRY);
    keepForDrawing({ ...HEART, key: "b" });
    expect(waitingDrawing(1, "b")).not.toHaveProperty("entry");
  });

  test("it goes after the drawing, and is not part of the drawing", async () => {
    keepForDrawing({ ...HEART, entry: ENTRY });
    const fetchFn = answers({ status: 200, body: myDrawing }, NOTHING);
    expect(await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn))).toBe("done");
    expect(fetchFn.mock.calls.map(([url]) => url)).toEqual([
      "http://api/me/activities/a/drawing",
      ENTRY_URL,
    ]);
    expect(bodyOf(fetchFn, 0)).not.toHaveProperty("entry");
    expect(fetchFn.mock.calls[1][1]?.method).toBe("PUT");
    expect(loadDrawingOutbox()).toEqual([]);
  });

  test("a withdrawal is a DELETE", async () => {
    keepForDrawing({ ...HEART, entry: { ...ENTRY, entered: false } });
    const fetchFn = answers({ status: 200, body: myDrawing }, NOTHING);
    expect(await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn))).toBe("done");
    expect(fetchFn.mock.calls[1][1]?.method).toBe("DELETE");
    expect(loadDrawingOutbox()).toEqual([]);
  });

  test("a drawing no longer for everyone sends no entry", async () => {
    keepForDrawing({ ...HEART, visibility: "followers", entry: ENTRY });
    const fetchFn = answers({ status: 200, body: myDrawing });
    expect(await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn))).toBe("done");
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  test("without a network it stays, to go again", async () => {
    keepForDrawing({ ...HEART, entry: ENTRY });
    const fetchFn = jest
      .fn()
      .mockResolvedValueOnce(Response.json(myDrawing))
      .mockRejectedValueOnce(new Error("offline"));
    expect(await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn))).toBe("done");
    expect(waitingDrawing(1, "a")?.entry).toEqual(ENTRY);
  });

  test("refused, or an API that has no such endpoint: it leaves, the drawing stays", async () => {
    for (const refusal of [
      { status: 409, body: apiError("not_entrant", "No.") },
      { status: 404, body: apiError("http_error", "Not Found") },
    ]) {
      keepForDrawing({ ...HEART, entry: ENTRY });
      const fetchFn = answers({ status: 200, body: myDrawing }, refusal);
      expect(await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn))).toBe("done");
      expect(fetchFn).toHaveBeenCalledTimes(2);
      expect(loadDrawingOutbox()).toEqual([]);
    }
  });

  test("an ended session stops and says so", async () => {
    keepForDrawing({ ...HEART, entry: ENTRY });
    const fetchFn = answers(
      { status: 200, body: myDrawing },
      { status: 401, body: apiError("session_expired", "Log in again.") },
    );
    expect(await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn))).toBe(
      "session_ended",
    );
    expect(waitingDrawing(1, "a")?.entry).toEqual(ENTRY);
  });
});

test("with «Only me» the photos stay on the phone, and nothing more is sent", async () => {
  keepForDrawing({ ...HEART, visibility: "only_me" });
  keepPhoto(1, "a", 1, "AAAA");
  const fetchFn = answers({ status: 200, body: myDrawing });
  expect(await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn))).toBe("done");
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(loadDrawingOutbox()).toEqual([]);
  expect(loadDrawingPhotos()).toEqual([{ owner: 1, key: "a", n: 1, sent: false }]);
});

test("a photo the API will not take yet keeps its choice waiting, to go again before it", async () => {
  keepForDrawing(HEART);
  keepPhoto(1, "a", 1, "AAAA");
  const fetchFn = answers(
    { status: 200, body: myDrawing },
    { status: 409, body: apiError("http_error", "Photos stay on the phone…") },
  );
  expect(await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn))).toBe("done");
  expect(loadDrawingOutbox()).toEqual([HEART]);
  expect(loadDrawingPhotos()).toEqual([{ owner: 1, key: "a", n: 1, sent: false }]);
});

test("without a network the choices wait on", async () => {
  keepForDrawing(HEART);
  keepForDrawing({ ...HEART, key: "b" });
  const fetchFn = answers(new TypeError("Network request failed"));
  expect(await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn))).toBe("done");
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(loadDrawingOutbox()).toHaveLength(2);
});

test("a run too short to publish keeps the rest of its choice, for its owner only", async () => {
  keepForDrawing(HEART);
  const short = {
    status: 422,
    body: apiError("invalid_request", "This run is too short to publish."),
  };
  // Nor without its tag, which may have been what the API refused.
  const fetchFn = answers(short, short, {
    status: 200,
    body: { ...myDrawing, public: false },
  });
  await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn));
  expect(bodyOf(fetchFn, 1)).toMatchObject({ visibility: "everyone", tags: [] });
  expect(bodyOf(fetchFn, 2)).toEqual({
    title: "Heart",
    visibility: "only_me",
    description: "Heavy legs.",
    activity: "running",
    tags: ["adam-id"],
  });
  expect(loadDrawingOutbox()).toEqual([]);
});

test("a run too short to publish with nothing else chosen is let go", async () => {
  keepForDrawing({ owner: 1, key: "a", ...NOT_CHOSEN, visibility: "everyone" });
  const fetchFn = answers({
    status: 422,
    body: apiError("invalid_request", "This run is too short to publish."),
  });
  await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn));
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(loadDrawingOutbox()).toEqual([]);
});

test("a run the API no longer has is let go", async () => {
  keepForDrawing(HEART);
  const fetchFn = answers({ status: 404, body: apiError("http_error") });
  await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn));
  expect(loadDrawingOutbox()).toEqual([]);
});

test("an ended session stops and says so", async () => {
  keepForDrawing(HEART);
  const fetchFn = answers({ status: 401, body: apiError("session_expired") });
  expect(await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn))).toBe(
    "session_ended",
  );
  expect(loadDrawingOutbox()).toEqual([HEART]);
});

describe("«Feed» is told of what others see now (TASK-679)", () => {
  const told = jest.fn();
  let stop = () => {};

  beforeEach(() => {
    told.mockReset();
    stop = onDrawingsPublished(told);
  });
  afterEach(() => stop());

  test("once for the whole round, when the photos have gone too", async () => {
    keepForDrawing(HEART);
    keepForDrawing({ ...HEART, key: "b" });
    keepPhoto(1, "b", 1, "AAAA");
    const fetchFn = answers(
      { status: 200, body: myDrawing },
      { status: 200, body: myDrawing },
      { status: 200, body: myDrawing },
    );
    const sent: number[] = [];
    told.mockImplementation(() => sent.push(fetchFn.mock.calls.length));
    const before = nextTurn();
    await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn));
    expect(sent).toEqual([3]);
    // A «Feed» built only now knows whether its page was asked before.
    expect(publishedSince(before)).toBe(true);
    expect(publishedSince(nextTurn())).toBe(false);
  });

  test("of one whose photo does not go, once; then when it has gone", async () => {
    keepForDrawing({ ...HEART, key: "c" });
    keepPhoto(1, "c", 1, "AAAA");
    // The API has the choice: each return to the app sends its photo alone.
    const offline = new TypeError("Network request failed");
    for (const replies of [
      [{ status: 200, body: myDrawing }, offline],
      [offline],
      [offline],
    ]) {
      const stuck = answers(...replies);
      await sendWaitingDrawings(URL, TOKEN, 1, options(stuck));
      expect(stuck).toHaveBeenCalledTimes(replies.length);
      expect(told).toHaveBeenCalledTimes(1);
    }
    const through = answers({ status: 200, body: myDrawing });
    await sendWaitingDrawings(URL, TOKEN, 1, options(through));
    expect(loadDrawingOutbox()).toEqual([]);
    expect(told).toHaveBeenCalledTimes(2);
  });

  test("not of one its owner keeps, or the API does not take", async () => {
    const before = nextTurn();
    keepForDrawing({ ...HEART, visibility: "only_me" });
    const taken = answers({ status: 200, body: myDrawing });
    await sendWaitingDrawings(URL, TOKEN, 1, options(taken));
    expect(taken).toHaveBeenCalledTimes(1);
    for (const answer of [
      new TypeError("Network request failed"),
      { status: 404, body: apiError("http_error") },
      { status: 401, body: apiError("session_expired") },
    ]) {
      keepForDrawing(HEART);
      const refused = answers(answer);
      await sendWaitingDrawings(URL, TOKEN, 1, options(refused));
      expect(refused).toHaveBeenCalledTimes(1);
    }
    expect(told).not.toHaveBeenCalled();
    expect(publishedSince(before)).toBe(false);
  });
});

test("a run waiting for the API keeps what was chosen for after", () => {
  const run: Waiting = { id: "a", owner: 1, request: request as ActivityRequest };
  expect(toDrawingOf(run)).toBeNull();
  const { owner: _owner, key: _key, ...choice } = HEART;
  expect(toDrawingOf({ ...run, drawing: choice })).toEqual(choice);
  // A run saved by the app of before TASK-208.
  expect(
    toDrawingOf({
      ...run,
      drawing: { title: "Heart", public: true },
    } as unknown as Waiting),
  ).toEqual({ ...NOT_CHOSEN, title: "Heart", visibility: "everyone" });
  expect(
    toDrawingOf({
      ...run,
      drawing: { title: "", public: false },
    } as unknown as Waiting),
  ).toEqual(NOT_CHOSEN);
  expect(
    toDrawingOf({ ...run, drawing: { title: "Heart" } } as unknown as Waiting),
  ).toBeNull();
});

describe("what is not a «no» of the API (TASK-705)", () => {
  const OK = { status: 200, body: myDrawing };
  const LATER = [
    { status: 404, body: apiError("http_error", "Not Found") },
    { status: 500, body: apiError("engine_error") },
    // The page of a public Wi-Fi.
    { status: 200, body: "Log in" },
  ];
  const B = { ...HEART, key: "b" };
  const send = (fetchFn: jest.Mock) =>
    sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn));
  const paths = (fetchFn: jest.Mock) =>
    fetchFn.mock.calls.map(([url]) =>
      String(url).slice(`${URL}/me/activities/`.length),
    );

  test("a choice waits, the next goes, and it goes later", async () => {
    for (const later of LATER) {
      keepForDrawing(HEART);
      keepForDrawing(B);
      const fetchFn = answers(later, OK);
      expect(await send(fetchFn)).toBe("done");
      expect(paths(fetchFn)).toEqual(["a/drawing", "b/drawing"]);
      expect(loadDrawingOutbox()).toEqual([HEART]);
      await send(answers(OK));
      expect(loadDrawingOutbox()).toEqual([]);
    }
  });

  test("with the API's database away the round stops, and all wait", async () => {
    keepForDrawing(HEART);
    keepForDrawing(B);
    const fetchFn = answers({ status: 503, body: apiError("accounts_unavailable") });
    expect(await send(fetchFn)).toBe("done");
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(loadDrawingOutbox()).toEqual([HEART, B]);
  });

  test("a photo or an order that waits holds its own run alone", async () => {
    for (const later of LATER) {
      files.clear();
      keepForDrawing(HEART);
      keepPhoto(1, "a", 1, "AAAA");
      keepForDrawing(B);
      keepOrder(1, "b", ["photo:1", "drawing"]);
      keepForDrawing({ ...HEART, key: "c" });
      const fetchFn = answers(OK, later, OK, later, OK);
      expect(await send(fetchFn)).toBe("done");
      expect(paths(fetchFn)).toEqual([
        "a/drawing",
        "a/drawing/photos/1",
        "b/drawing",
        "b/drawing/order",
        "c/drawing",
      ]);
      expect(loadDrawingOutbox()).toEqual([HEART, B]);
    }
  });

  test("«Feed» is told once of each that waits for its photo, then when it goes", async () => {
    const told = jest.fn();
    const stop = onDrawingsPublished(told);
    for (const key of ["d", "e"]) {
      keepForDrawing({ ...HEART, key });
      keepPhoto(1, key, 1, "AAAA");
    }
    await send(answers(OK, LATER[1], OK, LATER[1]));
    expect(told).toHaveBeenCalledTimes(1);
    await send(answers(LATER[1], LATER[1]));
    expect(told).toHaveBeenCalledTimes(1);
    await send(answers(OK, OK));
    expect(told).toHaveBeenCalledTimes(2);
    expect(loadDrawingOutbox()).toEqual([]);
    stop();
  });

  test("what waits undoes no change made since on another phone", async () => {
    keepForDrawing(HEART);
    keepPhoto(1, "a", 1, "AAAA");
    await send(answers(OK, LATER[1]));
    // Changed there, others still see it: the photo goes, the choice does not.
    const again = answers(LATER[1]);
    await send(again);
    expect(paths(again)).toEqual(["a/drawing/photos/1"]);
    expect(loadDrawingOutbox()).toEqual([HEART]);
    // Hidden there, or its run deleted: it is not shown again from here.
    for (const [status, message] of [
      [409, "Photos stay on the phone while only you see the run."],
      [404, "No activity with this key."],
    ] as const) {
      const hidden = answers({ status, body: apiError("http_error", message) });
      await send(hidden);
      expect(paths(hidden)).toEqual(["a/drawing/photos/1"]);
      expect(loadDrawingOutbox()).toEqual([]);
      expect(loadDrawingPhotos()).toMatchObject([{ n: 1, sent: false }]);
      keepForDrawing(HEART, { id: myDrawing.id });
    }
    // Chosen here anew, it is a choice of now: it goes whole.
    keepForDrawing(HEART);
    const anew = answers(OK, OK);
    await send(anew);
    expect(paths(anew)).toEqual(["a/drawing", "a/drawing/photos/1"]);
    expect(loadDrawingOutbox()).toEqual([]);
  });

  test("another choice kept meanwhile leaves the mark of the one the API has", async () => {
    keepForDrawing(HEART);
    keepPhoto(1, "a", 1, "AAAA");
    await send(answers(OK, LATER[1]));
    keepForDrawing(B);
    dropForDrawing(kept("b"));
    const again = answers(OK);
    await send(again);
    expect(paths(again)).toEqual(["a/drawing/photos/1"]);
  });

  test("a run to hide goes before the photos of another", async () => {
    keepForDrawing(HEART);
    keepPhoto(1, "a", 1, "AAAA");
    keepForDrawing({ ...B, visibility: "only_me" });
    const fetchFn = answers(OK, OK, {
      status: 429,
      body: apiError("too_many_requests"),
    });
    await send(fetchFn);
    expect(paths(fetchFn)).toEqual(["b/drawing", "a/drawing", "a/drawing/photos/1"]);
    expect(loadDrawingOutbox()).toEqual([HEART]);
  });

  test("a run too short, kept for its owner only: it waits when that does not go", async () => {
    const short = {
      status: 422,
      body: apiError("invalid_request", "This run is too short to publish."),
    };
    for (const later of [
      ...LATER,
      new TypeError("Network request failed"),
      { status: 401, body: apiError("session_expired") },
    ]) {
      keepForDrawing(HEART);
      await send(answers(short, short, later));
      expect(loadDrawingOutbox()).toEqual([HEART]);
    }
  });

  test("an entry the API fails on waits with its choice; the next goes", async () => {
    const withEntry = { ...HEART, entry: { contest: "the-contest", entered: true } };
    // «Not Found» is an API with no challenges: that one is a «no», above.
    for (const later of LATER.slice(1)) {
      keepForDrawing(withEntry);
      keepForDrawing(B);
      const fetchFn = answers(OK, later, OK);
      expect(await send(fetchFn)).toBe("done");
      expect(fetchFn).toHaveBeenCalledTimes(3);
      expect(loadDrawingOutbox()).toEqual([withEntry]);
      // Alone, and to the drawing the API answered with.
      const entry = answers({ status: 204 });
      await send(entry);
      expect(entry.mock.calls.map(([url]) => url)).toEqual([
        `${URL}/contests/the-contest/entries/${myDrawing.id}`,
      ]);
      expect(loadDrawingOutbox()).toEqual([]);
    }
  });
});

describe("a choice made while others go (TASK-705)", () => {
  const OK = { status: 200, body: myDrawing };
  const B = { ...HEART, key: "b" };
  type Call = { path: string; body: Record<string, unknown> };

  /** Sends what waits: `meanwhile` runs inside each answer, before it. */
  async function sendWhile(meanwhile: (call: Call) => Response | void) {
    const calls: Call[] = [];
    const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
      const path = `${init?.method} ${url.slice(`${URL}/me/activities/`.length)}`;
      const call = {
        path,
        body: init?.body === undefined ? {} : JSON.parse(String(init.body)),
      };
      calls.push(call);
      const answer = meanwhile(call) as Response | undefined;
      return (
        answer ??
        (init?.method === "DELETE"
          ? new Response(null, { status: 204 })
          : Response.json(OK.body))
      );
    });
    await sendWaitingDrawings(URL, TOKEN, 1, options(fetchFn));
    return calls;
  }
  const said = (status: number, code: string) =>
    Response.json(apiError(code), { status });
  const drawings = (calls: Call[]) =>
    calls
      .filter(({ path }) => path.endsWith("/drawing"))
      .map(({ path, body }) => `${path} ${String(body.visibility)}`);

  test("a run hidden while the photo of another goes is not shown again", async () => {
    keepForDrawing(HEART);
    keepPhoto(1, "a", 1, "AAAA");
    keepForDrawing(B);
    keepPhoto(1, "b", 1, "BBBB");
    const calls = await sendWhile(({ path }) => {
      if (path === "PUT a/drawing/photos/1") {
        // As the form does once the API took «Only me».
        forgetForDrawing(1, "b");
      }
    });
    expect(calls.map(({ path }) => path)).toEqual([
      "PUT a/drawing",
      "PUT a/drawing/photos/1",
    ]);
  });

  test("one hidden meanwhile without a network goes next, in the same round", async () => {
    keepForDrawing(HEART);
    keepPhoto(1, "a", 1, "AAAA");
    keepForDrawing(B);
    const calls = await sendWhile(({ path }) => {
      if (path === "PUT a/drawing/photos/1") {
        keepForDrawing({ ...B, visibility: "only_me" });
      }
    });
    expect(drawings(calls)).toEqual([
      "PUT a/drawing everyone",
      "PUT b/drawing only_me",
    ]);
    expect(loadDrawingOutbox()).toEqual([]);
  });

  test("one hidden while it goes itself is not taken for the one sent", async () => {
    keepForDrawing(HEART);
    keepPhoto(1, "a", 1, "AAAA");
    let first = true;
    const calls = await sendWhile(() => {
      if (first) {
        first = false;
        keepForDrawing({ ...HEART, visibility: "only_me" });
      }
    });
    // No photo of a run its owner hid.
    expect(calls.map(({ path }) => path)).toEqual(["PUT a/drawing", "PUT a/drawing"]);
    expect(drawings(calls)[1]).toBe("PUT a/drawing only_me");
    expect(loadDrawingOutbox()).toEqual([]);
  });

  test("one opened again while it is hidden has its photos sent again", async () => {
    keepForDrawing({ ...HEART, visibility: "only_me" });
    keepPhoto(1, "a", 1, "AAAA");
    files.set(
      "file:///documents/drawing-photos.json",
      JSON.stringify([{ owner: 1, key: "a", n: 1, sent: true }]),
    );
    const calls = await sendWhile(({ body }) => {
      if (body.visibility === "only_me") {
        keepForDrawing(HEART);
      }
    });
    // «Only me» made the API drop it.
    expect(calls.map(({ path }) => path)).toEqual([
      "PUT a/drawing",
      "PUT a/drawing",
      "PUT a/drawing/photos/1",
    ]);
  });

  test("no more photos of a run go once another choice for it waits", async () => {
    keepForDrawing(HEART);
    for (const n of [1, 2, 3]) {
      keepPhoto(1, "a", n, "AAAA");
    }
    const calls = await sendWhile(({ path }) => {
      if (path === "PUT a/drawing/photos/1") {
        keepForDrawing({ ...HEART, visibility: "only_me" });
      }
    });
    expect(calls.map(({ path }) => path)).toEqual([
      "PUT a/drawing",
      "PUT a/drawing/photos/1",
      "PUT a/drawing",
    ]);
    // None is taken for one the API still has.
    expect(loadDrawingPhotos().map((item) => item.sent)).toEqual([false, false, false]);
  });

  test("a run to hide with a tag of an account since deleted is hidden without it", async () => {
    const hide = { ...HEART, visibility: "only_me" as const };
    keepForDrawing(hide);
    const calls = await sendWhile(({ body }) =>
      (body.tags as string[]).length > 0 ? said(422, "invalid_request") : undefined,
    );
    expect(calls.map(({ body }) => [body.visibility, body.title, body.tags])).toEqual([
      ["only_me", "Heart", ["adam-id"]],
      ["only_me", "Heart", []],
    ]);
    expect(loadDrawingOutbox()).toEqual([]);

    // Its texts go only when they are what the API refuses.
    keepForDrawing(hide);
    const texts = await sendWhile(({ body }) =>
      body.title === null ? undefined : said(422, "invalid_request"),
    );
    expect(texts.at(-1)?.body).toMatchObject({
      visibility: "only_me",
      title: null,
      description: null,
      tags: [],
    });
    expect(loadDrawingOutbox()).toEqual([]);

    // Refused every way, it still waits: it is never let go.
    keepForDrawing(hide);
    await sendWhile(() => said(422, "invalid_request"));
    expect(loadDrawingOutbox()).toEqual([hide]);
  });

  test("one narrowed or published with a tag of an account since deleted goes without it", async () => {
    for (const visibility of ["followers", "everyone"] as const) {
      keepForDrawing({ ...HEART, visibility });
      const calls = await sendWhile(({ body }) =>
        (body.tags as string[]).length > 0 ? said(422, "invalid_request") : undefined,
      );
      // Let go, a public run would stay open to everyone.
      expect(calls.map(({ body }) => [body.visibility, body.title, body.tags])).toEqual(
        [
          [visibility, "Heart", ["adam-id"]],
          [visibility, "Heart", []],
        ],
      );
      expect(loadDrawingOutbox()).toEqual([]);
    }

    // Too short to publish as well: for its owner only, without the tag.
    keepForDrawing(HEART);
    const calls = await sendWhile(({ body }) =>
      body.visibility === "everyone" || (body.tags as string[]).length > 0
        ? said(422, "invalid_request")
        : undefined,
    );
    expect(calls.at(-1)?.body).toMatchObject({
      visibility: "only_me",
      title: "Heart",
      tags: [],
    });
    expect(loadDrawingOutbox()).toEqual([]);
  });

  test("first the runs to hide, then to narrow, then a photo to take off", async () => {
    keepForDrawing(HEART);
    keepPhoto(1, "a", 1, "AAAA");
    keepForDrawing(B);
    keepPhoto(1, "b", 1, "BBBB");
    removePhoto(1, "b", 2);
    keepForDrawing({ ...HEART, key: "c", visibility: "followers" });
    keepForDrawing({ ...HEART, key: "d", visibility: "only_me" });
    // The first upload finds the API busy: the round stops there.
    const calls = await sendWhile(({ path }) =>
      path.startsWith("PUT") && path.includes("/photos/")
        ? said(429, "too_many_requests")
        : undefined,
    );
    expect(calls.map(({ path }) => path)).toEqual([
      "PUT d/drawing",
      "PUT c/drawing",
      "PUT b/drawing",
      "DELETE b/drawing/photos/2",
      "PUT b/drawing/photos/1",
    ]);
  });

  test("hidden, with no answer or from another phone, its photos go again when shown", async () => {
    for (const hidden of [
      // Taken by the API, its answer lost; then shown again from the form.
      async () => {
        keepForDrawing({ ...HEART, visibility: "only_me" });
        await sendWhile(() => {
          throw new TypeError("Network request failed");
        });
      },
      // Hidden there while a photo waited here.
      async () => {
        keepForDrawing(HEART, { id: myDrawing.id });
        keepPhoto(1, "a", 3, "CCCC");
        await sendWhile(() => said(409, "http_error"));
        expect(loadDrawingOutbox()).toEqual([]);
        keepPhoto(1, "a", 3, "CCCC");
        removePhoto(1, "a", 3);
      },
    ]) {
      files.clear();
      keepForDrawing(HEART);
      keepPhoto(1, "a", 1, "AAAA");
      keepPhoto(1, "a", 2, "BBBB");
      keepOrder(1, "a", ["photo:1", "drawing"]);
      await sendWhile(() => {});
      expect(loadDrawingPhotos().every((item) => item.sent)).toBe(true);
      removePhoto(1, "a", 2);
      await hidden();
      keepForDrawing(HEART);
      const calls = (await sendWhile(() => {})).map(({ path }) => path);
      expect(calls).toContain("PUT a/drawing/photos/1");
      expect(calls).toContain("PUT a/drawing/order");
      // One taken off meanwhile does not come back.
      expect(calls).not.toContain("PUT a/drawing/photos/2");
    }
  });

  test("chosen, changed and chosen again while one answer is slow, it is not the first", async () => {
    for (const visibility of ["only_me", "followers"] as const) {
      const again = { ...HEART, visibility };
      keepForDrawing(again);
      let first = true;
      const calls = await sendWhile(() => {
        if (first) {
          first = false;
          // «Everyone» taken from the form, then this one kept, the API away.
          forgetForDrawing(1, "a");
          keepForDrawing(again);
        }
      });
      expect(drawings(calls)).toEqual([
        `PUT a/drawing ${visibility}`,
        `PUT a/drawing ${visibility}`,
      ]);
      expect(loadDrawingOutbox()).toEqual([]);
    }
  });

  test("items tagged during the last call of a round still go", async () => {
    keepForDrawing(HEART, { id: myDrawing.id });
    keepOrder(1, "a", ["photo:1", "drawing"]);
    keepPhoto(1, "a", 1, "AAAA");
    await sendWhile(({ path }) => {
      if (path === "PUT a/drawing/order") {
        keepOutfit(1, "a", 1, []);
      }
    });
    expect(loadDrawingOutbox()).toEqual([HEART]);
    const calls = await sendWhile(({ path }) =>
      path.endsWith("/tags") ? Response.json({ tags: [] }) : undefined,
    );
    expect(calls.map(({ path }) => path)).toEqual(["PUT a/drawing/photos/1/tags"]);
    expect(loadDrawingOutbox()).toEqual([]);
  });

  test("a photo taken off during the last call of a round still goes", async () => {
    keepForDrawing(HEART, { id: myDrawing.id });
    keepOrder(1, "a", ["photo:1", "drawing"]);
    await sendWhile(({ path }) => {
      if (path === "PUT a/drawing/order") {
        // From the form, whose own «Save» found the API away.
        removePhoto(1, "a", 1);
      }
    });
    expect(loadDrawingOutbox()).toEqual([HEART]);
    const calls = await sendWhile(() => {});
    expect(calls.map(({ path }) => path)).toEqual(["DELETE a/drawing/photos/1"]);
    expect(loadDrawingOutbox()).toEqual([]);
  });

  test("the photos of a post for followers hold no run to narrow, nor a photo to take off", async () => {
    const followers = { ...HEART, visibility: "followers" as const };
    keepForDrawing({ ...followers, key: "sent" }, { id: myDrawing.id });
    keepPhoto(1, "sent", 1, "AAAA");
    keepForDrawing({ ...followers, key: "new" });
    keepPhoto(1, "new", 1, "AAAA");
    keepForDrawing({ ...followers, key: "narrowed" });
    keepForDrawing({ ...HEART, key: "emptied" }, { id: myDrawing.id });
    removePhoto(1, "emptied", 1);
    // No upload gets through.
    const calls = await sendWhile(({ path }) =>
      path.startsWith("PUT") && path.includes("/photos/")
        ? said(429, "too_many_requests")
        : undefined,
    );
    expect(calls.map(({ path }) => path)).toEqual([
      "PUT new/drawing",
      "PUT narrowed/drawing",
      "DELETE emptied/drawing/photos/1",
      "PUT sent/drawing/photos/1",
    ]);
  });

  test("hidden, shown and hidden again in one round, it ends hidden", async () => {
    const hide = { ...HEART, visibility: "only_me" as const };
    keepForDrawing(hide);
    const next = [HEART, hide];
    const calls = await sendWhile(() => {
      const chosen = next.shift();
      if (chosen !== undefined) {
        keepForDrawing(chosen);
      }
    });
    expect(drawings(calls)).toEqual([
      "PUT a/drawing only_me",
      "PUT a/drawing everyone",
      "PUT a/drawing only_me",
    ]);
    expect(loadDrawingOutbox()).toEqual([]);
  });

  test("a choice changed at every answer does not keep the round going", async () => {
    keepForDrawing(HEART);
    let title = 0;
    const calls = await sendWhile(() => {
      title += 1;
      keepForDrawing({ ...HEART, title: `${title}` });
    });
    expect(calls).toHaveLength(6);
    expect(loadDrawingOutbox()).toHaveLength(1);
  });

  test("past the limit, one to narrow or with a photo to take off goes last", () => {
    keepForDrawing({ ...HEART, key: "narrow", visibility: "followers" });
    keepForDrawing({ ...HEART, key: "emptied" });
    removePhoto(1, "emptied", 1);
    for (let i = 0; i <= MAX_DRAWINGS_WAITING; i += 1) {
      keepForDrawing({ ...HEART, key: `run-${i}` });
    }
    const keys = loadDrawingOutbox().map((item) => item.key);
    expect(keys).toHaveLength(MAX_DRAWINGS_WAITING);
    expect(keys.slice(0, 3)).toEqual(["narrow", "emptied", "run-3"]);
  });

  test("more than the phone holds never lets go of a run to hide", () => {
    const hide = { ...HEART, key: "hide", visibility: "only_me" as const };
    keepForDrawing(hide);
    keepForDrawing({ ...HEART, key: "narrow", visibility: "followers" });
    for (let i = 0; i < MAX_DRAWINGS_WAITING; i += 1) {
      keepForDrawing(
        { ...HEART, key: `run-${i}` },
        i === 5 ? { id: myDrawing.id } : undefined,
      );
    }
    const keys = loadDrawingOutbox().map((item) => item.key);
    expect(keys).toHaveLength(MAX_DRAWINGS_WAITING);
    // First the one the API has already, then the oldest for everyone.
    expect(keys).toEqual(expect.arrayContaining(["hide", "narrow", "run-1"]));
    expect(keys).not.toContain("run-5");
    expect(keys).not.toContain("run-0");
  });

  test("runs to hide alone are all kept, past the limit too", () => {
    for (let i = 0; i <= MAX_DRAWINGS_WAITING; i += 1) {
      keepForDrawing({ ...HEART, key: `run-${i}`, visibility: "only_me" });
    }
    expect(loadDrawingOutbox()).toHaveLength(MAX_DRAWINGS_WAITING + 1);
    keepForDrawing({ ...HEART, key: "last" });
    expect(waitingDrawing(1, "last")).not.toBeNull();
  });
});
