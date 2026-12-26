import drawingDetails from "@shaperoute/shared-types/fixtures/drawing-details.json";
import myDrawing from "@shaperoute/shared-types/fixtures/my-drawing.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import { answers, apiError } from "../account/testing";
import type { Account } from "../account/useAccount";
import { type DrawingChoice, NOT_CHOSEN } from "../api/drawings";
import {
  keepForDrawing,
  loadDrawingOutbox,
  sendWaitingDrawings,
  waitingDrawing,
} from "./drawingOutbox";
import { keepPhoto, loadDrawingPhotos, removePhoto } from "./drawingPhotos";
import { holdDrawing, onDrawingsPublished, useDrawingsOf } from "./drawingsDoor";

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
const options = (fetchFn: jest.Mock) => ({ fetchFn, key: null });
const doors = { onOpened: jest.fn(), onBack: jest.fn() };

function account(over: Partial<Account> = {}): Account {
  return {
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
    ...over,
  };
}

const ON: DrawingChoice = { ...NOT_CHOSEN, title: "Heart", visibility: "everyone" };
const OFF: DrawingChoice = { ...NOT_CHOSEN, title: "Heart" };

beforeEach(() => {
  files.clear();
});

test("«Public» turned on without a network, then off with one: nothing waits to turn it on again", async () => {
  const fetchFn = answers(new Error("offline"), {
    status: 200,
    body: { ...myDrawing, public: false },
  });
  const { result: door } = await renderHook(() =>
    useDrawingsOf(URL, account(), doors, options(fetchFn)),
  );

  await act(async () => {
    expect(await door.current.choose("a", ON)).toEqual({ kind: "waiting" });
  });
  expect(loadDrawingOutbox()).toEqual([{ owner: OWNER, key: "a", ...ON }]);

  await act(async () => {
    expect(await door.current.choose("a", OFF)).toMatchObject({ kind: "saved" });
  });
  expect(loadDrawingOutbox()).toEqual([]);

  // The next round of what waits sends nothing for this run.
  const later = answers();
  expect(await sendWaitingDrawings(URL, signedIn.token, OWNER, options(later))).toBe(
    "done",
  );
  expect(later).not.toHaveBeenCalled();
});

test("a choice the API refuses takes the older one out of the file too", async () => {
  const fetchFn = answers(new Error("offline"), {
    status: 422,
    body: apiError("invalid_request"),
  });
  const { result: door } = await renderHook(() =>
    useDrawingsOf(URL, account(), doors, options(fetchFn)),
  );

  await act(async () => {
    await door.current.choose("a", ON);
  });
  await act(async () => {
    const chosen = await door.current.choose("a", { ...ON, title: "Star" });
    expect(chosen).toMatchObject({ kind: "failed" });
  });
  expect(loadDrawingOutbox()).toEqual([]);
});

test("a choice that waits takes the place of the one before, and those of other runs stay", async () => {
  const fetchFn = answers(
    new Error("offline"),
    new Error("offline"),
    new Error("offline"),
  );
  const { result: door } = await renderHook(() =>
    useDrawingsOf(URL, account(), doors, options(fetchFn)),
  );

  await act(async () => {
    await door.current.choose("a", ON);
    await door.current.choose("b", ON);
    await door.current.choose("a", OFF);
  });
  expect(loadDrawingOutbox()).toEqual([
    { owner: OWNER, key: "b", ...ON },
    { owner: OWNER, key: "a", ...OFF },
  ]);
});

test("a session that ended leaves what waits for the account's next sign-in", async () => {
  const sessionEnded = jest.fn();
  const fetchFn = answers(new Error("offline"), {
    status: 401,
    body: apiError("not_signed_in"),
  });
  const { result: door } = await renderHook(() =>
    useDrawingsOf(URL, account({ sessionEnded }), doors, options(fetchFn)),
  );

  await act(async () => {
    await door.current.choose("a", ON);
  });
  await act(async () => {
    expect(await door.current.choose("a", { ...ON, title: "Star" })).toMatchObject({
      kind: "failed",
    });
  });
  expect(sessionEnded).toHaveBeenCalledWith(signedIn.token);
  expect(loadDrawingOutbox()).toEqual([{ owner: OWNER, key: "a", ...ON }]);
});

describe("«Feed» is told of what others see now (TASK-679)", () => {
  const SEEN = { status: 200, body: { ...myDrawing, key: "a", public: true } };
  const HIDDEN = { status: 200, body: { ...myDrawing, key: "a", public: false } };
  const told = jest.fn();
  let stop = () => {};

  beforeEach(() => {
    told.mockReset();
    stop = onDrawingsPublished(told);
  });
  afterEach(() => stop());

  test("a run chosen for others to see, once its photos have gone too", async () => {
    keepPhoto(OWNER, "a", 1, "AAAA");
    const fetchFn = answers(SEEN, SEEN);
    const sent: number[] = [];
    told.mockImplementation(() => sent.push(fetchFn.mock.calls.length));
    const { result: door } = await renderHook(() =>
      useDrawingsOf(URL, account(), doors, options(fetchFn)),
    );
    await act(async () => {
      expect(await door.current.choose("a", ON)).toMatchObject({ kind: "saved" });
    });
    expect(sent).toEqual([2]);
  });

  test("a run hidden from who saw it, and not one its owner always kept", async () => {
    const fetchFn = answers(HIDDEN, HIDDEN, SEEN, HIDDEN);
    const { result: door } = await renderHook(() =>
      useDrawingsOf(URL, account(), doors, options(fetchFn)),
    );
    // As its form does: it asks what the choice is, then saves another.
    await act(async () => {
      await door.current.choiceOf("a");
      await door.current.choose("a", OFF);
    });
    expect(told).not.toHaveBeenCalled();
    await act(async () => {
      await door.current.choiceOf("a");
      await door.current.choose("a", OFF);
    });
    expect(told).toHaveBeenCalledTimes(1);
  });

  test("not while the choice waits for a network, nor when the API refuses it", async () => {
    const fetchFn = answers(new Error("offline"), {
      status: 422,
      body: apiError("invalid_request"),
    });
    const { result: door } = await renderHook(() =>
      useDrawingsOf(URL, account(), doors, options(fetchFn)),
    );
    await act(async () => {
      await door.current.choose("a", ON);
      await door.current.choose("a", ON);
    });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(told).not.toHaveBeenCalled();
  });
});

test("the titles of the posts come with the runs others see, and follow what is chosen", async () => {
  const fetchFn = answers(
    {
      status: 200,
      body: {
        drawings: [
          { ...myDrawing, key: "a", title: "Star", public: true },
          { ...myDrawing, key: "b", title: null, public: false, published_at: null },
          // Spaces alone are no title.
          { ...myDrawing, key: "c", title: "  ", public: false, published_at: null },
        ],
      },
    },
    { status: 200, body: { ...myDrawing, key: "b", title: "Heart", public: false } },
    { status: 200, body: { ...myDrawing, key: "a", title: null, public: true } },
  );
  const { result: door } = await renderHook(() =>
    useDrawingsOf(URL, account(), doors, options(fetchFn)),
  );
  expect([...(door.current.postTitles ?? [])]).toEqual([]);

  await act(async () => {
    door.current.refreshMine();
  });
  expect([...(door.current.postTitles ?? [])]).toEqual([["a", "Star"]]);
  expect([...door.current.publicKeys]).toEqual(["a"]);

  // A title given on a run's card is the list's at once, with no new asking.
  await act(async () => {
    expect(await door.current.choose("b", OFF)).toMatchObject({ kind: "saved" });
  });
  expect(door.current.postTitles?.get("b")).toBe("Heart");
  expect(door.current.postTitles?.get("a")).toBe("Star");

  // And one taken away is gone.
  await act(async () => {
    expect(await door.current.choose("a", { ...ON, title: null })).toMatchObject({
      kind: "saved",
    });
  });
  expect(door.current.postTitles?.has("a")).toBe(false);
  expect([...door.current.publicKeys]).toEqual(["a"]);
});

// ── The drawing of the post open, asked once (TASK-501) ──────────────────

test("two that hold a drawing share one answer, until the last lets it go", async () => {
  const fetchFn = answers(
    { status: 200, body: drawingDetails },
    { status: 200, body: drawingDetails },
  );
  const page = holdDrawing(URL, signedIn.token, drawingDetails.id, options(fetchFn));
  const map = holdDrawing(URL, signedIn.token, drawingDetails.id, options(fetchFn));
  expect(map.answer).toBe(page.answer);
  expect(await map.answer).toMatchObject({
    kind: "ok",
    value: { id: drawingDetails.id },
  });
  expect(fetchFn).toHaveBeenCalledTimes(1);

  page.release();
  page.release(); // twice is once
  const still = holdDrawing(URL, signedIn.token, drawingDetails.id, options(fetchFn));
  expect(still.answer).toBe(map.answer);
  map.release();
  still.release();

  // Nobody holds it: the next asks again.
  const again = holdDrawing(URL, signedIn.token, drawingDetails.id, options(fetchFn));
  expect(again.answer).not.toBe(map.answer);
  await again.answer;
  expect(fetchFn).toHaveBeenCalledTimes(2);
  again.release();
});

test("a drawing asked another way is not the one held", async () => {
  const one = answers({ status: 200, body: drawingDetails });
  const other = answers({ status: 200, body: drawingDetails });
  const page = holdDrawing(URL, signedIn.token, drawingDetails.id, options(one));
  const elsewhere = holdDrawing(URL, signedIn.token, drawingDetails.id, options(other));
  expect(elsewhere.answer).not.toBe(page.answer);
  await Promise.all([page.answer, elsewhere.answer]);
  expect(one).toHaveBeenCalledTimes(1);
  expect(other).toHaveBeenCalledTimes(1);
  page.release();
  elsewhere.release();
});

describe("what cannot go after the choice waits with it (TASK-705)", () => {
  const SAVED = { status: 200, body: { ...myDrawing, key: "a", public: true } };
  const ENDED = { status: 401, body: apiError("session_expired") };
  const ENTRY = { contest: "the-contest", entered: true };

  async function chosen(choice: DrawingChoice, ...replies: Parameters<typeof answers>) {
    const sessionEnded = jest.fn();
    const { result: door } = await renderHook(() =>
      useDrawingsOf(
        URL,
        account({ sessionEnded }),
        doors,
        options(answers(...replies)),
      ),
    );
    let outcome: unknown;
    await act(async () => {
      outcome = await door.current.choose("a", choice);
    });
    return { outcome, sessionEnded };
  }

  test("a photo with the session over, or that the API fails on", async () => {
    for (const [reply, ends] of [
      [ENDED, true],
      [{ status: 500, body: apiError("engine_error") }, false],
    ] as const) {
      files.clear();
      keepPhoto(OWNER, "a", 1, "AAAA");
      const { outcome, sessionEnded } = await chosen(ON, SAVED, reply);
      expect(outcome).toMatchObject({ kind: "saved" });
      expect(sessionEnded.mock.calls.length > 0).toBe(ends);
      expect(loadDrawingOutbox()).toMatchObject([{ owner: OWNER, key: "a" }]);
      // The API has the choice: only the photo goes with the next round.
      const later = answers(SAVED);
      await sendWaitingDrawings(URL, signedIn.token, OWNER, options(later));
      expect(later.mock.calls.map(([url]) => url)).toEqual([
        "http://api/me/activities/a/drawing/photos/1",
      ]);
      expect(loadDrawingOutbox()).toEqual([]);
    }
  });

  test("an entry with the session over; one that did not go is told, as before", async () => {
    const ended = await chosen({ ...ON, entry: ENTRY }, SAVED, ENDED);
    expect(ended.sessionEnded).toHaveBeenCalled();
    expect(loadDrawingOutbox()).toMatchObject([{ key: "a", entry: ENTRY }]);
    files.clear();
    const failed = { status: 500, body: apiError("engine_error") };
    const { outcome } = await chosen({ ...ON, entry: ENTRY }, SAVED, failed);
    expect(outcome).toMatchObject({ kind: "saved", entryProblem: expect.any(String) });
    expect(loadDrawingOutbox()).toEqual([]);
  });
});

describe("a run hidden stays hidden (TASK-705)", () => {
  const SAVED = { status: 200, body: { ...myDrawing, key: "a", public: true } };
  const HIDDEN = {
    status: 200,
    body: { ...myDrawing, key: "a", public: false, visibility: "only_me" },
  };
  const FAILS = { status: 500, body: apiError("engine_error") };
  const doorTo = async (fetchFn: jest.Mock) =>
    (await renderHook(() => useDrawingsOf(URL, account(), doors, options(fetchFn))))
      .result;

  test("«Only me» waits after an answer that is not the API's «no»", async () => {
    for (const reply of [
      FAILS,
      { status: 503, body: apiError("accounts_unavailable") },
      // The page of a public Wi-Fi.
      { status: 200, body: "Log in" },
    ]) {
      const door = await doorTo(answers(new Error("offline"), reply));
      await act(async () => {
        await door.current.choose("a", OFF);
      });
      const renamed = { ...OFF, title: "Lake" };
      await act(async () => {
        expect(await door.current.choose("a", renamed)).toEqual({ kind: "waiting" });
      });
      expect(loadDrawingOutbox()).toEqual([{ owner: OWNER, key: "a", ...renamed }]);
    }
  });

  test("the form asks for a choice the API has, and keeps the entry to send", async () => {
    const entry = { contest: "the-contest", entered: true };
    keepForDrawing({ owner: OWNER, key: "a", ...ON, entry }, { id: myDrawing.id });
    // Hidden from another phone since.
    const door = await doorTo(answers(HIDDEN, new Error("offline"), FAILS));
    await act(async () => {
      expect(await door.current.choiceOf("a")).toMatchObject({
        kind: "known",
        waiting: false,
        choice: { visibility: "only_me", entry },
      });
      // Without an answer, the one on the phone.
      for (let i = 0; i < 2; i += 1) {
        expect(await door.current.choiceOf("a")).toMatchObject({
          waiting: true,
          choice: { visibility: "everyone", entry },
        });
      }
    });
  });

  test("a photo that ends late does not take the place of «Only me»", async () => {
    keepPhoto(OWNER, "a", 1, "AAAA");
    const hide = { owner: OWNER, key: "a", ...OFF };
    const replies = [
      () => Response.json(SAVED.body),
      () => {
        // Kept from the form opened again, with the API away.
        keepForDrawing(hide);
        return new Response("Bad gateway", { status: 502 });
      },
    ];
    const door = await doorTo(jest.fn(async () => replies.shift()?.()));
    await act(async () => {
      await door.current.choose("a", ON);
    });
    expect(loadDrawingOutbox()).toEqual([hide]);
  });

  test("a run hidden elsewhere while its photo goes is not kept as seen", async () => {
    keepPhoto(OWNER, "a", 1, "AAAA");
    const no = { status: 409, body: apiError("http_error", "Only you see it.") };
    const door = await doorTo(answers(SAVED, no));
    await act(async () => {
      await door.current.choose("a", ON);
    });
    expect(loadDrawingOutbox()).toEqual([]);
  });

  /** A fetch whose answers wait: `calls[i].answer(...)` gives the i-th. */
  function slow() {
    const calls: { body: string; answer: (response: Response | Error) => void }[] = [];
    const fetchFn = jest.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          calls.push({
            body: String(init?.body),
            answer: (response) =>
              response instanceof Error ? reject(response) : resolve(response),
          });
        }),
    );
    return { calls, fetchFn };
  }
  const taken = (reply: { body: unknown }) => Response.json(reply.body);
  const busy = () => Response.json(apiError("accounts_unavailable"), { status: 503 });
  const RUN = { owner: OWNER, key: "a" };

  test("what waits leaves its place before «Only me» goes, not after", async () => {
    keepForDrawing({ ...RUN, ...ON });
    const { calls, fetchFn } = slow();
    const door = await doorTo(fetchFn);
    await act(async () => {
      const chosen = door.current.choose("a", OFF);
      // A round begun meanwhile, or the app opened again, finds the hide.
      expect(loadDrawingOutbox()).toEqual([{ ...RUN, ...OFF }]);
      calls[0].answer(taken(HIDDEN));
      await chosen;
    });
    expect(loadDrawingOutbox()).toEqual([]);

    // With nothing waiting it is not written: a full file would let one go.
    await act(async () => {
      const chosen = door.current.choose("a", OFF);
      expect(loadDrawingOutbox()).toEqual([]);
      calls[1].answer(taken(HIDDEN));
      await chosen;
    });
  });

  test("an older choice answered late neither comes back nor undoes the last", async () => {
    // The hide taken by the API; the older one ends without an answer.
    const first = slow();
    const door = await doorTo(first.fetchFn);
    await act(async () => {
      const old = door.current.choose("a", ON);
      const hide = door.current.choose("a", OFF);
      first.calls[1].answer(taken(HIDDEN));
      await hide;
      first.calls[0].answer(new Error("timeout"));
      await old;
    });
    expect(loadDrawingOutbox()).toEqual([]);

    // The hide waits; the older one is taken, or refused.
    for (const late of [
      () => taken(SAVED),
      () => Response.json(apiError("invalid_request"), { status: 422 }),
    ]) {
      const { calls, fetchFn } = slow();
      const other = await doorTo(fetchFn);
      await act(async () => {
        const old = other.current.choose("a", ON);
        const hide = other.current.choose("a", OFF);
        calls[1].answer(busy());
        expect(await hide).toEqual({ kind: "waiting" });
        calls[0].answer(late());
        await old;
      });
      expect(loadDrawingOutbox()).toEqual([{ ...RUN, ...OFF }]);
    }
  });

  test("with the session over the file keeps the one that fewer see", async () => {
    const ended = () => Response.json(apiError("session_expired"), { status: 401 });
    for (const [waits, chosen] of [
      [OFF, ON],
      [ON, OFF],
    ]) {
      keepForDrawing({ ...RUN, ...waits });
      const door = await doorTo(jest.fn(async () => ended()));
      await act(async () => {
        expect(await door.current.choose("a", chosen)).toMatchObject({
          kind: "failed",
        });
      });
      expect(loadDrawingOutbox()).toEqual([{ ...RUN, ...OFF }]);
    }
  });

  test("a title the API refuses does not take away the hide that waits", async () => {
    keepForDrawing({ ...RUN, ...OFF });
    const no = { status: 422, body: apiError("invalid_request", "Too long.") };
    const door = await doorTo(answers(no));
    await act(async () => {
      const chosen = await door.current.choose("a", { ...OFF, title: "x".repeat(99) });
      expect(chosen).toMatchObject({ kind: "failed" });
    });
    expect(loadDrawingOutbox()).toEqual([{ ...RUN, ...OFF }]);
  });

  test("nor the narrowing that waits", async () => {
    const no = { status: 422, body: apiError("invalid_request", "A tag is gone.") };
    const followers = { ...ON, visibility: "followers" as const };
    for (const [chosen, left] of [
      [{ ...followers, title: "New" }, [{ ...RUN, ...followers }]],
      [{ ...ON, title: "New" }, [{ ...RUN, ...followers }]],
    ] as const) {
      files.clear();
      keepForDrawing({ ...RUN, ...followers });
      const door = await doorTo(answers(no));
      await act(async () => {
        expect(await door.current.choose("a", chosen)).toMatchObject({
          kind: "failed",
        });
      });
      expect(loadDrawingOutbox()).toEqual(left);
    }
  });

  test("a hide answered late does not forget a photo taken off since", async () => {
    const { calls, fetchFn } = slow();
    const door = await doorTo(fetchFn);
    await act(async () => {
      const hide = door.current.choose("a", OFF);
      const show = door.current.choose("a", ON);
      removePhoto(OWNER, "a", 2);
      calls[0].answer(taken(HIDDEN));
      await hide;
      expect(loadDrawingPhotos()).toMatchObject([{ n: 2, removed: true }]);
      calls[1].answer(taken(SAVED));
      await waitFor(() => expect(calls).toHaveLength(3));
      calls[2].answer(new Response(null, { status: 204 }));
      await show;
    });
    expect(String(fetchFn.mock.calls[2][0])).toContain("/photos/2");
    expect(loadDrawingPhotos()).toEqual([]);
  });

  test("«Only me» refused is kept, and the round hides the run without its tag", async () => {
    const no = { status: 422, body: apiError("invalid_request", "A tag is gone.") };
    const ada = { public_id: "gone-id", username: "ada" };
    const hide = { ...OFF, tags: [ada] };
    for (const before of [null, { ...ON, visibility: "followers" as const }]) {
      files.clear();
      if (before !== null) {
        keepForDrawing({ ...RUN, ...before });
      }
      const door = await doorTo(answers(no));
      await act(async () => {
        expect(await door.current.choose("a", hide)).toEqual({ kind: "waiting" });
      });
      expect(loadDrawingOutbox()).toEqual([{ ...RUN, ...hide }]);
      const fetchFn = answers(no, HIDDEN);
      await sendWaitingDrawings(URL, signedIn.token, OWNER, options(fetchFn));
      expect(JSON.parse(String(fetchFn.mock.calls[1][1]?.body))).toMatchObject({
        visibility: "only_me",
        tags: [],
      });
      expect(loadDrawingOutbox()).toEqual([]);
    }
  });

  /** The app closed while `choice` goes, after `answered` answers, and opened
   * again: the run is under another key, as no form is sending it any more. */
  async function closedWhile(choice: DrawingChoice, ...answered: Response[]) {
    const { calls, fetchFn } = slow();
    const door = await doorTo(fetchFn);
    closed += 1;
    const [key, again] = [`closed-${closed}`, `again-${closed}`];
    const rename = (from: string, to: string) => {
      for (const [uri, text] of [...files]) {
        files.delete(uri);
        files.set(uri.replaceAll(from, to), text.replaceAll(from, to));
      }
    };
    rename("the-run", key);
    await act(async () => {
      void door.current.choose(key, choice);
      for (const [i, response] of answered.entries()) {
        calls[i].answer(response);
        await waitFor(() => expect(calls).toHaveLength(i + 2));
      }
    });
    rename(key, again);
    return again;
  }
  let closed = 0;
  /** What a round asks for `key`: method, end of the path, visibility. */
  async function asked(key: string, ...replies: Parameters<typeof answers>) {
    const fetchFn = answers(...replies);
    await sendWaitingDrawings(URL, signedIn.token, OWNER, options(fetchFn));
    return fetchFn.mock.calls.map(([url, init]) => {
      const { visibility } =
        init?.body === undefined ? {} : JSON.parse(String(init.body));
      const path = String(url).replace(`${URL}/me/activities/${key}/`, "");
      return [init?.method, path, visibility].filter(Boolean).join(" ");
    });
  }

  test("closed before its choice arrived, a run goes with its photo as the form says", async () => {
    // Only its owner sees it, and nothing waits: «Everyone», with a photo.
    keepPhoto(OWNER, "the-run", 1, "AAAA");
    const key = await closedWhile(ON);
    expect(waitingDrawing(OWNER, key)).toMatchObject(ON);
    expect(await asked(key, SAVED, SAVED)).toEqual([
      "PUT drawing everyone",
      "PUT drawing/photos/1",
    ]);
    expect(loadDrawingOutbox()).toEqual([]);
  });

  test("closed before its narrowing arrived, no photo goes to more than chosen", async () => {
    keepPhoto(OWNER, "the-run", 1, "AAAA");
    const key = await closedWhile({ ...ON, visibility: "followers" });
    expect(await asked(key, SAVED, SAVED)).toEqual([
      "PUT drawing followers",
      "PUT drawing/photos/1",
    ]);
  });

  test("closed after it, what is left goes alone", async () => {
    for (const [change, call] of [
      [() => removePhoto(OWNER, "the-run", 1), "DELETE drawing/photos/1"],
      [() => keepPhoto(OWNER, "the-run", 1, "AAAA"), "PUT drawing/photos/1"],
    ] as const) {
      files.clear();
      change();
      const key = await closedWhile(ON, taken(SAVED));
      const reply = call.startsWith("DELETE") ? { status: 204 } : SAVED;
      expect(await asked(key, reply)).toEqual([call]);
      expect(loadDrawingOutbox()).toEqual([]);
    }
  });

  test("a photo taken off goes though a later change was refused, or the session was over", async () => {
    for (const reply of [
      { status: 422, body: apiError("invalid_request") },
      { status: 401, body: apiError("session_expired") },
    ]) {
      files.clear();
      removePhoto(OWNER, "a", 1);
      const door = await doorTo(answers(reply));
      await act(async () => {
        const chosen = await door.current.choose("a", { ...ON, title: "Star" });
        expect(chosen).toMatchObject({ kind: "failed" });
      });
      // The photo alone: nothing of the change that failed.
      const next = answers({ status: 204 });
      await sendWaitingDrawings(URL, signedIn.token, OWNER, options(next));
      expect(next.mock.calls.map(([, init]) => init?.method)).toEqual(["DELETE"]);
      expect(loadDrawingOutbox()).toEqual([]);
    }
  });

  test("a round beside the form leaves it the run it is sending", async () => {
    keepPhoto(OWNER, "a", 1, "AAAA");
    const { calls, fetchFn } = slow();
    const door = await doorTo(fetchFn);
    await act(async () => {
      const chosen = door.current.choose("a", ON);
      const before = answers();
      await sendWaitingDrawings(URL, signedIn.token, OWNER, options(before));
      expect(before).not.toHaveBeenCalled();
      calls[0].answer(taken(SAVED));
      await waitFor(() => expect(calls).toHaveLength(2));
      const beside = answers();
      await sendWaitingDrawings(URL, signedIn.token, OWNER, options(beside));
      expect(beside).not.toHaveBeenCalled();
      calls[1].answer(taken(SAVED));
      await chosen;
    });
    expect(loadDrawingOutbox()).toEqual([]);
  });

  test("the entry of a choice answered late still goes", async () => {
    const { calls, fetchFn } = slow();
    const door = await doorTo(fetchFn);
    await act(async () => {
      const entry = { contest: "the-contest", entered: true };
      const old = door.current.choose("a", { ...ON, entry });
      const late = door.current.choose("a", { ...ON, title: "Star" });
      calls[1].answer(taken(SAVED));
      await late;
      calls[0].answer(taken(SAVED));
      await waitFor(() => expect(calls).toHaveLength(3));
      calls[2].answer(new Response(null, { status: 204 }));
      await old;
    });
    expect(String(fetchFn.mock.calls[2][0])).toContain(
      "/contests/the-contest/entries/",
    );
  });
});
