import myPhotoPost from "@shaperoute/shared-types/fixtures/my-photo-post.json";
import myPhotoPosts from "@shaperoute/shared-types/fixtures/my-photo-posts.json";

import { fetchMyPhotoPosts, isMyPhotoPost } from "../api/photoPosts";
import {
  forgetPhotoPostsOf,
  keepPhotoPost,
  keepPhotoPostDeleted,
  loadPhotoPostOutbox,
  MAX_PHOTO_POSTS_WAITING,
  PHOTO_POST_PHOTO_PREFIX,
  sendWaitingPhotoPosts,
  waitingPhoto,
  waitingPost,
} from "./photoPostOutbox";

// The posts of photos only on the phone until the API has them (TASK-312
// part C2): the post, then its photos, the places emptied, the order;
// deleted ones deleted; a refused one not sent again.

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
const API = "http://api";
const KEY = "p1a2b3c4d5e6f708";
const CHOICE = {
  title: "Lake morning",
  description: null,
  visibility: "everyone" as const,
  tags: [],
};

type Call = { method: string; path: string; body: unknown };

/** The API, faked: every call recorded, each answered as `answer` says. */
function api(answer: (call: Call) => Response = () => Response.json(myPhotoPost)) {
  const calls: Call[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const call = {
      method: init?.method ?? "GET",
      path: url.slice(API.length),
      body: init?.body === undefined ? undefined : JSON.parse(String(init.body)),
    };
    calls.push(call);
    return call.method === "DELETE"
      ? new Response(null, { status: 204 })
      : answer(call);
  });
  return { calls, fetchFn: fetchFn as unknown as typeof fetch };
}

function photoFiles(): string[] {
  return [...files.keys()].filter((uri) => uri.includes(PHOTO_POST_PHOTO_PREFIX));
}

beforeEach(() => {
  files.clear();
});

test("the answers of the API are read as the shared examples say", () => {
  expect(isMyPhotoPost(myPhotoPost)).toBe(true);
  expect(isMyPhotoPost({ ...myPhotoPost, visibility: "only_me" })).toBe(false);
  expect(myPhotoPosts.photo_posts.every(isMyPhotoPost)).toBe(true);
});

test("the account's posts are listed with their keys; an API before: none", async () => {
  const listed = api(() => Response.json(myPhotoPosts));
  const outcome = await fetchMyPhotoPosts(API, "token", { fetchFn: listed.fetchFn });
  expect(outcome).toEqual({ kind: "ok", value: myPhotoPosts.photo_posts });
  expect(listed.calls).toEqual([
    { method: "GET", path: "/me/photo-posts", body: undefined },
  ]);
  const older = api(() =>
    Response.json(
      { error: { code: "http_error", message: "Not Found" } },
      { status: 404 },
    ),
  );
  expect(await fetchMyPhotoPosts(API, "token", { fetchFn: older.fetchFn })).toEqual({
    kind: "ok",
    value: [],
  });
});

test("a post goes whole, then its photos, then its order, and leaves the phone", async () => {
  expect(
    keepPhotoPost({
      owner: 1,
      key: KEY,
      choice: CHOICE,
      added: [
        { n: 1, base64: "AAA" },
        { n: 2, base64: "BBB" },
      ],
      removed: [],
      order: ["photo:2", "photo:1"],
    }),
  ).toBe("kept");
  expect(waitingPhoto(1, KEY, 2)).toBe("BBB");
  const { calls, fetchFn } = api();
  expect(await sendWaitingPhotoPosts(API, "token", 1, { fetchFn })).toEqual({
    sent: true,
    stopped: false,
  });
  expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
    `PUT /me/photo-posts/${KEY}`,
    `PUT /me/photo-posts/${KEY}/photos/1`,
    `PUT /me/photo-posts/${KEY}/photos/2`,
    `PUT /me/photo-posts/${KEY}/order`,
  ]);
  expect(calls[0]?.body).toEqual(CHOICE);
  expect(calls[1]?.body).toEqual({ image: "AAA" });
  expect(calls[3]?.body).toEqual({ order: ["photo:2", "photo:1"] });
  expect(loadPhotoPostOutbox()).toEqual([]);
  expect(photoFiles()).toEqual([]);
});

test("without a network it all waits, and goes the next time", async () => {
  keepPhotoPost({
    owner: 1,
    key: KEY,
    choice: CHOICE,
    added: [{ n: 1, base64: "AAA" }],
    removed: [],
    order: null,
  });
  const offline = jest.fn(async () => {
    throw new TypeError("Network request failed");
  }) as unknown as typeof fetch;
  expect(await sendWaitingPhotoPosts(API, "token", 1, { fetchFn: offline })).toEqual({
    sent: false,
    stopped: true,
  });
  expect(waitingPost(1, KEY)?.photos).toEqual([1]);
  const { calls, fetchFn } = api();
  await sendWaitingPhotoPosts(API, "token", 1, { fetchFn });
  expect(calls).toHaveLength(2);
  expect(loadPhotoPostOutbox()).toEqual([]);
});

test("a change on top of one waiting adds its photos and empties its places", () => {
  keepPhotoPost({
    owner: 1,
    key: KEY,
    choice: CHOICE,
    added: [
      { n: 1, base64: "AAA" },
      { n: 2, base64: "BBB" },
    ],
    removed: [],
    order: null,
  });
  keepPhotoPost({
    owner: 1,
    key: KEY,
    choice: { ...CHOICE, title: "Lake at dawn" },
    added: [{ n: 3, base64: "CCC" }],
    removed: [2, 5],
    order: null,
  });
  const waiting = waitingPost(1, KEY);
  expect(waiting?.choice.title).toBe("Lake at dawn");
  expect(waiting?.photos).toEqual([1, 3]);
  expect(waiting?.removed).toEqual([2, 5]);
  expect(waitingPhoto(1, KEY, 2)).toBeNull();
});

test("a post deleted is deleted on the API, its photos gone from the phone", async () => {
  keepPhotoPost({
    owner: 1,
    key: KEY,
    choice: CHOICE,
    added: [{ n: 1, base64: "AAA" }],
    removed: [],
    order: null,
  });
  expect(keepPhotoPostDeleted(1, KEY)).toBe(true);
  expect(photoFiles()).toEqual([]);
  const { calls, fetchFn } = api();
  await sendWaitingPhotoPosts(API, "token", 1, { fetchFn });
  expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
    `DELETE /me/photo-posts/${KEY}`,
  ]);
  expect(loadPhotoPostOutbox()).toEqual([]);
});

test("a post deleted while its photos go is still deleted on the API", async () => {
  // TASK-569: the end of the round used to take the deleted post off the
  // phone as if it were sent, and its DELETE never went.
  keepPhotoPost({
    owner: 1,
    key: KEY,
    choice: CHOICE,
    added: [
      { n: 1, base64: "AAA" },
      { n: 2, base64: "BBB" },
    ],
    removed: [],
    order: null,
  });
  const calls: string[] = [];
  let release: () => void = () => {};
  let reached: () => void = () => {};
  const photoOnItsWay = new Promise<void>((resolve) => {
    reached = resolve;
  });
  let holdOne = true;
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const path = url.slice(API.length);
    calls.push(`${method} ${path}`);
    if (method === "DELETE") {
      return new Response(null, { status: 204 });
    }
    if (path.includes("/photos/") && holdOne) {
      holdOne = false;
      reached();
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    }
    return Response.json(myPhotoPost);
  }) as unknown as typeof fetch;

  const round = sendWaitingPhotoPosts(API, "token", 1, { fetchFn });
  await photoOnItsWay;
  expect(keepPhotoPostDeleted(1, KEY)).toBe(true);
  release();
  await round;
  // The deletion waits, with no photo left on the phone.
  expect(waitingPost(1, KEY)?.deleted).toBe(true);
  expect(photoFiles()).toEqual([]);

  await sendWaitingPhotoPosts(API, "token", 1, { fetchFn });
  expect(calls).toEqual([
    `PUT /me/photo-posts/${KEY}`,
    `PUT /me/photo-posts/${KEY}/photos/1`,
    `DELETE /me/photo-posts/${KEY}`,
  ]);
  expect(loadPhotoPostOutbox()).toEqual([]);
});

test("a post the API refuses stays, marked, and is not sent again", async () => {
  keepPhotoPost({
    owner: 1,
    key: KEY,
    choice: { ...CHOICE, title: "x".repeat(61) },
    added: [{ n: 1, base64: "AAA" }],
    removed: [],
    order: null,
  });
  const refusing = api(() =>
    Response.json(
      {
        error: {
          code: "invalid_request",
          message: "A title is at most 60 characters.",
        },
      },
      { status: 422 },
    ),
  );
  await sendWaitingPhotoPosts(API, "token", 1, { fetchFn: refusing.fetchFn });
  expect(waitingPost(1, KEY)?.refused?.code).toBe("invalid_request");
  const again = api();
  await sendWaitingPhotoPosts(API, "token", 1, { fetchFn: again.fetchFn });
  expect(again.calls).toEqual([]);
});

test("each account has its own posts, and as many as the phone holds", () => {
  for (let i = 0; i < MAX_PHOTO_POSTS_WAITING; i += 1) {
    keepPhotoPost({
      owner: 1,
      key: `p${String(i).padStart(8, "0")}`,
      choice: CHOICE,
      added: [],
      removed: [],
      order: null,
    });
  }
  const one = { choice: CHOICE, added: [], removed: [], order: null };
  expect(keepPhotoPost({ ...one, owner: 1, key: "pfullfull" })).toBe("full");
  expect(keepPhotoPost({ ...one, owner: 2, key: "pfullfull" })).toBe("kept");
  forgetPhotoPostsOf(1);
  expect(loadPhotoPostOutbox().map((item) => item.owner)).toEqual([2]);
});

describe("what is not a «no» of the API (TASK-705)", () => {
  const said = (status: number, code: string, message: string) =>
    Response.json({ error: { code, message } }, { status });
  const noRoute = () => said(404, "http_error", "Not Found");
  const wifi = () => new Response("<html>Log in</html>", { status: 200 });
  const failing = () => said(500, "engine_error", "The engine failed.");
  const ended = () => said(401, "session_expired", "Log in again.");

  /** The API, faked: DELETE too answers as `answer` says. */
  function every(answer: (method: string, path: string) => Response) {
    const calls: string[] = [];
    const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const path = url.slice(API.length);
      calls.push(`${method} ${path}`);
      return answer(method, path);
    });
    return { calls, fetchFn: fetchFn as unknown as typeof fetch };
  }
  const send = (fetchFn: typeof fetch) =>
    sendWaitingPhotoPosts(API, "token", 1, { fetchFn });
  const keep = (key: string, photos: string[] = []) =>
    keepPhotoPost({
      owner: 1,
      key,
      choice: CHOICE,
      added: photos.map((base64, i) => ({ n: i + 1, base64 })),
      removed: [],
      order: null,
    });

  test("a post deleted with the session over is still deleted after", async () => {
    keepPhotoPostDeleted(1, KEY);
    expect(await send(every(ended).fetchFn)).toEqual({ sent: false, stopped: true });
    // Forgotten here, it would stay for everyone to see.
    expect(waitingPost(1, KEY)?.deleted).toBe(true);
    const { calls, fetchFn } = api();
    await send(fetchFn);
    expect(calls.map((call) => call.method)).toEqual(["DELETE"]);
    expect(loadPhotoPostOutbox()).toEqual([]);
  });

  test("nor does a public Wi-Fi, a 500 or a missing route forget a deletion", async () => {
    keepPhotoPostDeleted(1, KEY);
    for (const answer of [wifi, failing, noRoute]) {
      expect(await send(every(answer).fetchFn)).toEqual({
        sent: false,
        stopped: false,
      });
      expect(waitingPost(1, KEY)?.deleted).toBe(true);
    }
  });

  test("a photo that must wait holds neither the others nor the next post", async () => {
    for (const answer of [wifi, failing, noRoute]) {
      files.clear();
      keepPhotoPost({
        owner: 1,
        key: KEY,
        choice: CHOICE,
        added: [
          { n: 1, base64: "AAA" },
          { n: 2, base64: "BBB" },
        ],
        removed: [3],
        order: ["photo:2", "photo:1"],
      });
      keep("p2second");
      const first = every((method, path) =>
        path.endsWith("/photos/1")
          ? answer()
          : method === "DELETE"
            ? new Response(null, { status: 204 })
            : Response.json(myPhotoPost),
      );
      // The second photo published the post: the Feed is told.
      expect(await send(first.fetchFn)).toEqual({ sent: true, stopped: false });
      // One try of the first, and no order before all the rest went.
      expect(first.calls).toEqual([
        `PUT /me/photo-posts/${KEY}`,
        `PUT /me/photo-posts/${KEY}/photos/1`,
        `PUT /me/photo-posts/${KEY}/photos/2`,
        `DELETE /me/photo-posts/${KEY}/photos/3`,
        "PUT /me/photo-posts/p2second",
      ]);
      expect(loadPhotoPostOutbox()).toMatchObject([
        { key: KEY, photos: [1], removed: [], order: ["photo:2", "photo:1"] },
      ]);
      expect(waitingPhoto(1, KEY, 1)).toBe("AAA");
      const { calls, fetchFn } = api();
      await send(fetchFn);
      // The API has the post: only what is left of it.
      expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
        `PUT /me/photo-posts/${KEY}/photos/1`,
        `PUT /me/photo-posts/${KEY}/order`,
      ]);
      expect(loadPhotoPostOutbox()).toEqual([]);
      expect(photoFiles()).toEqual([]);
    }
  });

  test("with no photo gone the Feed is not told", async () => {
    keep(KEY, ["AAA"]);
    const { fetchFn } = every((_method, path) =>
      path.includes("/photos/") ? failing() : Response.json(myPhotoPost),
    );
    expect(await send(fetchFn)).toEqual({ sent: false, stopped: false });
  });

  /** The API refusing the post, whose answer finds `meanwhile` done. */
  const refusing = (meanwhile: () => void) =>
    every(() => {
      meanwhile();
      return said(422, "invalid_request", "A tag is not an account.");
    });

  test("a post deleted while its change is refused is still deleted", async () => {
    keep(KEY, ["AAA"]);
    await send(refusing(() => keepPhotoPostDeleted(1, KEY)).fetchFn);
    expect(waitingPost(1, KEY)).toMatchObject({ deleted: true });
    expect(waitingPost(1, KEY)?.refused).toBeUndefined();
    const { calls, fetchFn } = api();
    await send(fetchFn);
    expect(calls.map((call) => call.method)).toEqual(["DELETE"]);
    expect(loadPhotoPostOutbox()).toEqual([]);
  });

  test("a post corrected while it is refused goes as corrected", async () => {
    keep(KEY);
    const corrected = { ...CHOICE, title: "Lake at dawn" };
    const change = {
      owner: 1,
      key: KEY,
      choice: corrected,
      added: [],
      removed: [],
      order: null,
    };
    await send(refusing(() => void keepPhotoPost(change)).fetchFn);
    expect(waitingPost(1, KEY)?.refused).toBeUndefined();
    const { calls, fetchFn } = api();
    await send(fetchFn);
    expect(calls.map((call) => call.body)).toEqual([corrected]);
    expect(loadPhotoPostOutbox()).toEqual([]);
  });

  test("a deletion goes before the photos of a post kept earlier", async () => {
    keep("p2first", ["AAA"]);
    keepPhotoPostDeleted(1, KEY);
    const { calls, fetchFn } = every((method, path) =>
      method === "DELETE"
        ? new Response(null, { status: 204 })
        : path.includes("/photos/")
          ? said(429, "too_many_requests", "Too many photos.")
          : Response.json(myPhotoPost),
    );
    expect(await send(fetchFn)).toEqual({ sent: true, stopped: true });
    expect(calls).toEqual([
      `DELETE /me/photo-posts/${KEY}`,
      "PUT /me/photo-posts/p2first",
      "PUT /me/photo-posts/p2first/photos/1",
    ]);
    expect(loadPhotoPostOutbox().map((item) => item.key)).toEqual(["p2first"]);
  });

  test("the session over at a photo stops the round, and the photo stays", async () => {
    keep(KEY, ["AAA"]);
    const { fetchFn } = every((_method, path) =>
      path.includes("/photos/") ? ended() : Response.json(myPhotoPost),
    );
    expect(await send(fetchFn)).toEqual({ sent: false, stopped: true });
    expect(waitingPhoto(1, KEY, 1)).toBe("AAA");
  });

  test("a place to empty and an order wait too", async () => {
    keepPhotoPost({
      owner: 1,
      key: KEY,
      choice: CHOICE,
      added: [],
      removed: [2],
      order: ["photo:1"],
    });
    await send(
      every((method) => (method === "DELETE" ? wifi() : Response.json(myPhotoPost)))
        .fetchFn,
    );
    expect(waitingPost(1, KEY)?.removed).toEqual([2]);
    await send(
      every((method, path) =>
        method === "DELETE"
          ? new Response(null, { status: 204 })
          : path.endsWith("/order")
            ? noRoute()
            : Response.json(myPhotoPost),
      ).fetchFn,
    );
    expect(waitingPost(1, KEY)).toMatchObject({ removed: [], order: ["photo:1"] });
    await send(api().fetchFn);
    expect(loadPhotoPostOutbox()).toEqual([]);
  });

  test("a photo the API refuses in its own words is let go", async () => {
    keep(KEY, ["AAA"]);
    const { fetchFn } = every((_method, path) =>
      path.includes("/photos/")
        ? said(404, "http_error", "No post of photos with this key.")
        : Response.json(myPhotoPost),
    );
    await send(fetchFn);
    expect(loadPhotoPostOutbox()).toEqual([]);
    expect(photoFiles()).toEqual([]);
  });
});

describe("a post the API has is not sent whole again (TASK-705)", () => {
  const POST = `/me/photo-posts/${KEY}`;
  const said = (status: number, code: string, message = "No.") =>
    Response.json({ error: { code, message } }, { status });

  /** Sends what waits: `meanwhile` runs inside each answer, before it. */
  async function sendWhile(meanwhile: (call: string) => Response | void) {
    const calls: string[] = [];
    const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
      const call = `${init?.method} ${url.slice(API.length)}`;
      calls.push(call);
      const answer = meanwhile(call) as Response | undefined;
      return (
        answer ??
        (init?.method === "DELETE"
          ? new Response(null, { status: 204 })
          : Response.json(myPhotoPost))
      );
    }) as unknown as typeof fetch;
    await sendWaitingPhotoPosts(API, "token", 1, { fetchFn });
    return calls;
  }
  const keep = (key: string, choice: typeof CHOICE, photos: [number, string][] = []) =>
    keepPhotoPost({
      owner: 1,
      key,
      choice,
      added: photos.map(([n, base64]) => ({ n, base64 })),
      removed: [],
      order: null,
    });
  const failing = (call: string) =>
    call.endsWith("/photos/2") ? said(500, "engine_error") : undefined;

  test("changed or deleted from another phone since, it is not as it was here", async () => {
    keep(KEY, CHOICE, [
      [1, "AAA"],
      [2, "BBB"],
    ]);
    await sendWhile(failing);
    expect(waitingPost(1, KEY)).toMatchObject({ photos: [2], taken: true });
    expect(await sendWhile(failing)).toEqual([`PUT ${POST}/photos/2`]);
    // Deleted there: it is not made again, and nothing of it is left here.
    const gone = await sendWhile(() =>
      said(404, "http_error", "No post of photos with this key."),
    );
    expect(gone).toEqual([`PUT ${POST}/photos/2`]);
    expect(loadPhotoPostOutbox()).toEqual([]);
    expect(photoFiles()).toEqual([]);
  });

  test("changed here, it goes whole", async () => {
    keep(KEY, CHOICE, [[2, "BBB"]]);
    await sendWhile(failing);
    keep(KEY, { ...CHOICE, title: "Lake at dawn" });
    expect(await sendWhile(() => {})).toEqual([`PUT ${POST}`, `PUT ${POST}/photos/2`]);
    expect(loadPhotoPostOutbox()).toEqual([]);
  });

  test("one deleted while the photo of another goes is not made again", async () => {
    keep("p0first", CHOICE, [[1, "AAA"]]);
    keep(KEY, { ...CHOICE, title: "Lake at dawn" });
    const calls = await sendWhile((call) => {
      if (call.endsWith("/photos/1")) {
        keepPhotoPostDeleted(1, KEY);
      }
    });
    expect(calls).toEqual([
      "PUT /me/photo-posts/p0first",
      "PUT /me/photo-posts/p0first/photos/1",
      `DELETE ${POST}`,
    ]);
    expect(loadPhotoPostOutbox()).toEqual([]);
  });

  test("a photo changed while it goes is sent again, as it is now", async () => {
    keep(KEY, CHOICE, [[1, "OLD"]]);
    await sendWhile((call) => {
      if (call.endsWith("/photos/1")) {
        keep(KEY, CHOICE, [[1, "NEW"]]);
      }
    });
    expect(waitingPhoto(1, KEY, 1)).toBe("NEW");
    expect(await sendWhile(() => {})).toContain(`PUT ${POST}/photos/1`);
    expect(photoFiles()).toEqual([]);
  });

  test("a key of another post is refused once, not asked for ever", async () => {
    keep(KEY, CHOICE);
    const taken = "This key is of another post, not of photos only.";
    expect(await sendWhile(() => said(409, "http_error", taken))).toHaveLength(1);
    expect(waitingPost(1, KEY)?.refused?.message).toBe(taken);
    expect(await sendWhile(() => {})).toEqual([]);
  });

  test("a pasted tab, or a tag of an account since deleted, stops no post", async () => {
    const bodies: { title: string; tags: string[] }[] = [];
    const fetchFn = jest.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      bodies.push(body);
      return body.tags.length > 0
        ? said(422, "invalid_request")
        : Response.json(myPhotoPost);
    }) as unknown as typeof fetch;
    keep(KEY, { ...CHOICE, title: "Lake\tmorning", tags: ["gone-id"] as never[] });
    await sendWaitingPhotoPosts(API, "token", 1, { fetchFn });
    expect(bodies.map(({ title, tags }) => [title, tags])).toEqual([
      ["Lake morning", ["gone-id"]],
      ["Lake morning", []],
    ]);
    expect(loadPhotoPostOutbox()).toEqual([]);
  });
});
