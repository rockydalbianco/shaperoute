/**
 * A stretching routine as a post (TASK-466 part EB, ADR-0378): the calls
 * of docs/API.md «Routine posts», and «Post» kept on the phone until the
 * API has it, so that a routine is posted without a network too.
 */
import myPost from "@shaperoute/shared-types/fixtures/my-routine-post.json";
import request from "@shaperoute/shared-types/fixtures/routine-post-request.json";
import type { MyRoutinePost, RoutinePostRequest } from "@shaperoute/shared-types";

import { answers, apiError } from "../account/testing";
import {
  isMyRoutinePost,
  keepRoutinePost,
  keepRoutinePostDeleted,
  loadRoutinePosts,
  MAX_ROUTINE_POSTS_WAITING,
  removeRoutinePost,
  routinePostKeyOf,
  saveRoutinePost,
  sendWaitingRoutinePosts,
} from "./routinePosts";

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
const TOKEN = "the-token";
const OWNER = 7;
const KEY = "rp7k2m9q4x1c";
const REQUEST = request as RoutinePostRequest;
const POST = myPost as MyRoutinePost;
const options = (fetchFn: jest.Mock) => ({ fetchFn, key: null });
const via = (fetchFn: jest.Mock) => ({ fetchFn: fetchFn as unknown as typeof fetch });

beforeEach(() => {
  files.clear();
});

test("the API's example is what the app reads, never «Only me»", () => {
  expect(isMyRoutinePost(POST)).toBe(true);
  expect(isMyRoutinePost({ ...POST, visibility: "only_me" })).toBe(false);
  expect(isMyRoutinePost({ ...POST, routine: { name: "Empty", items: [] } })).toBe(
    false,
  );
  expect(
    isMyRoutinePost({
      ...POST,
      routine: { name: "Odd", items: [{ exercise: "quad", seconds: 25 }] },
    }),
  ).toBe(false);
});

test("it posts and deletes a routine by the phone's key", async () => {
  const saving = answers({ status: 200, body: POST });
  expect(await saveRoutinePost(URL, TOKEN, KEY, REQUEST, options(saving))).toEqual({
    kind: "ok",
    value: POST,
  });
  const [url, init] = saving.mock.calls[0];
  expect(String(url)).toBe(`${URL}/me/routine-posts/${KEY}`);
  expect(init?.method).toBe("PUT");
  expect(JSON.parse(String(init?.body))).toEqual(REQUEST);

  const dropping = answers({ status: 204 });
  expect(await removeRoutinePost(URL, TOKEN, KEY, options(dropping))).toEqual({
    kind: "ok",
    value: null,
  });
  expect(dropping.mock.calls[0][1]?.method).toBe("DELETE");
});

test("«Post» without a network waits on the phone and goes later, once", async () => {
  expect(keepRoutinePost(OWNER, KEY, REQUEST, 1000)).toBe("kept");
  const offline = answers(new TypeError("Network request failed"));
  expect(await sendWaitingRoutinePosts(URL, TOKEN, OWNER, via(offline))).toEqual({
    sent: false,
    stopped: true,
  });
  expect(loadRoutinePosts()).toMatchObject([{ key: KEY, state: "waiting" }]);

  const online = answers({ status: 200, body: POST });
  expect(await sendWaitingRoutinePosts(URL, TOKEN, OWNER, via(online))).toEqual({
    sent: true,
    stopped: false,
  });
  expect(loadRoutinePosts()).toMatchObject([{ key: KEY, state: "sent", id: POST.id }]);
  const none = answers();
  await sendWaitingRoutinePosts(URL, TOKEN, OWNER, via(none));
  expect(none).not.toHaveBeenCalled();
});

test("one's own post is found by its id and deleted, here then on the API", async () => {
  keepRoutinePost(OWNER, KEY, REQUEST, 1000);
  await sendWaitingRoutinePosts(
    URL,
    TOKEN,
    OWNER,
    via(answers({ status: 200, body: POST })),
  );
  expect(routinePostKeyOf(OWNER, POST.id)).toBe(KEY);
  expect(routinePostKeyOf(8, POST.id)).toBeNull();

  expect(keepRoutinePostDeleted(OWNER, KEY)).toBe(true);
  expect(routinePostKeyOf(OWNER, POST.id)).toBeNull();
  const deleting = answers({ status: 204 });
  await sendWaitingRoutinePosts(URL, TOKEN, OWNER, via(deleting));
  expect(deleting.mock.calls[0][1]?.method).toBe("DELETE");
  expect(loadRoutinePosts()).toEqual([]);
});

test("a post deleted before it went up is just forgotten", () => {
  keepRoutinePost(OWNER, KEY, REQUEST, 1000);
  keepRoutinePostDeleted(OWNER, KEY);
  expect(loadRoutinePosts()).toEqual([]);
});

test("a routine the API refuses stays marked; a session ended keeps it", async () => {
  keepRoutinePost(OWNER, KEY, REQUEST, 1000);
  const ended = answers({ status: 401, body: apiError("session_expired") });
  expect(await sendWaitingRoutinePosts(URL, TOKEN, OWNER, via(ended))).toEqual({
    sent: false,
    stopped: true,
  });
  expect(loadRoutinePosts()[0].refused).toBeUndefined();

  const refusing = answers({ status: 422, body: apiError("invalid_request") });
  await sendWaitingRoutinePosts(URL, TOKEN, OWNER, via(refusing));
  expect(loadRoutinePosts()).toMatchObject([{ key: KEY, refused: "invalid_request" }]);
  const none = answers();
  await sendWaitingRoutinePosts(URL, TOKEN, OWNER, via(none));
  expect(none).not.toHaveBeenCalled();
});

test("each account has its own, and at most 20 wait", () => {
  for (let i = 0; i < MAX_ROUTINE_POSTS_WAITING; i += 1) {
    expect(keepRoutinePost(OWNER, `key${String(i).padStart(6, "0")}`, REQUEST, i)).toBe(
      "kept",
    );
  }
  expect(keepRoutinePost(OWNER, "onemore000", REQUEST, 99)).toBe("full");
  expect(keepRoutinePost(8, "another000", REQUEST, 99)).toBe("kept");
});

describe("what is not a «no» of the API (TASK-705)", () => {
  const NO_ROUTE = { status: 404, body: apiError("http_error", "Not Found") };
  const wifi = (): jest.Mock =>
    jest.fn(async () => new Response("<html>Log in</html>", { status: 200 }));
  const send = (fetchFn: jest.Mock) =>
    sendWaitingRoutinePosts(URL, TOKEN, OWNER, via(fetchFn));

  /** A post on the API, deleted on this phone. */
  async function deletedHere(): Promise<void> {
    keepRoutinePost(OWNER, KEY, REQUEST, 1000);
    await send(answers({ status: 200, body: POST }));
    keepRoutinePostDeleted(OWNER, KEY);
  }

  test.each(["session_expired", "not_signed_in"])(
    "a post deleted with the session over (%s) is still deleted after",
    async (code) => {
      await deletedHere();
      const ended = answers({ status: 401, body: apiError(code) });
      expect(await send(ended)).toEqual({ sent: false, stopped: true });
      // Forgotten here, it would stay for everyone to see.
      expect(loadRoutinePosts()).toMatchObject([{ key: KEY, state: "deleted" }]);
      const again = answers({ status: 204 });
      await send(again);
      expect(again.mock.calls[0][1]?.method).toBe("DELETE");
      expect(loadRoutinePosts()).toEqual([]);
    },
  );

  test("nor does a public Wi-Fi, a 500 or a missing route forget a deletion", async () => {
    await deletedHere();
    for (const fetchFn of [
      wifi(),
      answers({ status: 500, body: apiError("engine_error") }),
      answers({ status: 405, body: apiError("http_error", "Method Not Allowed") }),
    ]) {
      expect(await send(fetchFn)).toEqual({ sent: false, stopped: false });
      expect(fetchFn).toHaveBeenCalledTimes(1);
      expect(loadRoutinePosts()).toMatchObject([{ key: KEY, state: "deleted" }]);
    }
  });

  test("an API without the route yet: it waits, the next is tried, then both go", async () => {
    keepRoutinePost(OWNER, KEY, REQUEST, 1000);
    keepRoutinePost(OWNER, "second00", REQUEST, 2000);
    const older = answers(NO_ROUTE, { status: 200, body: POST });
    expect(await send(older)).toEqual({ sent: true, stopped: false });
    expect(older).toHaveBeenCalledTimes(2);
    const [first] = loadRoutinePosts().filter((one) => one.key === KEY);
    expect(first).toMatchObject({ state: "waiting" });
    expect(first.refused).toBeUndefined();
    await send(answers({ status: 200, body: POST }));
    expect(loadRoutinePosts().map((one) => one.state)).toEqual(["sent", "sent"]);
  });

  test("the API failing on its side marks nothing; its own words do", async () => {
    keepRoutinePost(OWNER, KEY, REQUEST, 1000);
    await send(answers({ status: 500, body: apiError("engine_error") }));
    await send(answers({ status: 503, body: apiError("accounts_unavailable") }));
    await send(wifi());
    expect(loadRoutinePosts()[0].refused).toBeUndefined();
    const taken = "Another post of yours has this key.";
    await send(answers({ status: 409, body: apiError("http_error", taken) }));
    expect(loadRoutinePosts()).toMatchObject([{ key: KEY, refused: "http_error" }]);
  });
});
