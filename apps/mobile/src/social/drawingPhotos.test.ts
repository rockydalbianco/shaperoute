import myDrawing from "@shaperoute/shared-types/fixtures/my-drawing.json";

import { answers, apiError } from "../account/testing";
import {
  DRAWING_PHOTO_PREFIX,
  DRAWING_PHOTOS_FILE,
  forgetAllPhotosOf,
  forgetPhotosOf,
  keepPhoto,
  keepPhotos,
  loadDrawingPhotos,
  phonePhotoUri,
  photosOnPhone,
  removePhoto,
  syncPhotos,
} from "./drawingPhotos";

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
const TOKEN = "the-token";
const options = (fetchFn: jest.Mock) => ({ fetchFn, key: null });
const photoFile = (owner: number, key: string, n: number) =>
  `file:///documents/${DRAWING_PHOTO_PREFIX}${owner}-${key}-${n}.b64`;

beforeEach(() => {
  files.clear();
});

test("a photo is kept in a file of its own, and listed as not sent", () => {
  expect(keepPhoto(1, "a", 2, "BBBB")).toBe(true);
  expect(files.get(photoFile(1, "a", 2))).toBe("BBBB");
  expect(loadDrawingPhotos()).toEqual([{ owner: 1, key: "a", n: 2, sent: false }]);
  expect(photosOnPhone(1, "a")).toEqual([{ n: 2, base64: "BBBB" }]);
  expect(phonePhotoUri("BBBB")).toBe("data:image/jpeg;base64,BBBB");
  // In place of the one there, and sent no more.
  files.set(
    `file:///documents/${DRAWING_PHOTOS_FILE}`,
    JSON.stringify([{ owner: 1, key: "a", n: 2, sent: true }]),
  );
  keepPhoto(1, "a", 2, "B2B2");
  expect(loadDrawingPhotos()).toEqual([{ owner: 1, key: "a", n: 2, sent: false }]);
  expect(photosOnPhone(1, "a")).toEqual([{ n: 2, base64: "B2B2" }]);
});

test("the photos of the end of a run take the places 1, 2, 3 in order", () => {
  keepPhotos(1, "a", ["AAAA", "BBBB"]);
  expect(photosOnPhone(1, "a")).toEqual([
    { n: 1, base64: "AAAA" },
    { n: 2, base64: "BBBB" },
  ]);
  expect(photosOnPhone(1, "b")).toEqual([]);
  expect(photosOnPhone(2, "a")).toEqual([]);
});

test("a photo taken off is gone from the phone; its place is to be emptied on the API", () => {
  // One this phone never saw go: its answer may have been lost (TASK-705).
  keepPhoto(1, "z", 1, "AAAA");
  removePhoto(1, "z", 1);
  expect(files.has(photoFile(1, "z", 1))).toBe(false);
  expect(loadDrawingPhotos()).toEqual([
    { owner: 1, key: "z", n: 1, sent: true, removed: true },
  ]);
  forgetPhotosOf(1, "z");

  keepPhoto(1, "a", 2, "BBBB");
  files.set(
    `file:///documents/${DRAWING_PHOTOS_FILE}`,
    JSON.stringify([{ owner: 1, key: "a", n: 2, sent: true }]),
  );
  removePhoto(1, "a", 2);
  expect(loadDrawingPhotos()).toEqual([
    { owner: 1, key: "a", n: 2, sent: true, removed: true },
  ]);
  expect(photosOnPhone(1, "a")).toEqual([]);

  // Never on this phone, only on the API: the same.
  removePhoto(1, "a", 3);
  expect(loadDrawingPhotos()).toContainEqual({
    owner: 1,
    key: "a",
    n: 3,
    sent: true,
    removed: true,
  });
});

test("a run gone takes its photos; an account gone takes them all", () => {
  keepPhotos(1, "a", ["AAAA"]);
  keepPhotos(1, "b", ["BBBB"]);
  keepPhotos(2, "a", ["CCCC"]);
  forgetPhotosOf(1, "a");
  expect(files.has(photoFile(1, "a", 1))).toBe(false);
  expect(loadDrawingPhotos().map((item) => [item.owner, item.key])).toEqual([
    [1, "b"],
    [2, "a"],
  ]);
  forgetAllPhotosOf(1);
  expect(files.has(photoFile(1, "b", 1))).toBe(false);
  expect(loadDrawingPhotos()).toEqual([{ owner: 2, key: "a", n: 1, sent: false }]);
});

test("while others see the run, the photos not on the API go to their places, in order", async () => {
  keepPhotos(1, "a", ["AAAA", "BBBB", "CCCC"]);
  files.set(
    `file:///documents/${DRAWING_PHOTOS_FILE}`,
    JSON.stringify([
      { owner: 1, key: "a", n: 3, sent: false },
      { owner: 1, key: "a", n: 1, sent: true },
      { owner: 1, key: "a", n: 2, sent: false },
    ]),
  );
  const fetchFn = answers(
    { status: 200, body: myDrawing },
    { status: 200, body: myDrawing },
  );
  expect(await syncPhotos(URL, TOKEN, 1, "a", "followers", options(fetchFn))).toBe(
    "done",
  );
  expect(fetchFn.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
    ["http://api/me/activities/a/drawing/photos/2", "PUT"],
    ["http://api/me/activities/a/drawing/photos/3", "PUT"],
  ]);
  expect(JSON.parse(String(fetchFn.mock.calls[0][1]?.body))).toEqual({ image: "BBBB" });
  expect(loadDrawingPhotos().every((item) => item.sent)).toBe(true);
});

test("with «Only me» the API dropped its photos: they are all to send again", async () => {
  keepPhotos(1, "a", ["AAAA"]);
  files.set(
    `file:///documents/${DRAWING_PHOTOS_FILE}`,
    JSON.stringify([
      { owner: 1, key: "a", n: 1, sent: true },
      { owner: 1, key: "a", n: 2, sent: true, removed: true },
      { owner: 2, key: "a", n: 1, sent: true },
    ]),
  );
  const fetchFn = answers();
  expect(await syncPhotos(URL, TOKEN, 1, "a", "only_me", options(fetchFn))).toBe(
    "done",
  );
  expect(fetchFn).not.toHaveBeenCalled();
  expect(loadDrawingPhotos()).toEqual([
    { owner: 1, key: "a", n: 1, sent: false },
    { owner: 2, key: "a", n: 1, sent: true },
  ]);
});

test("a place emptied here is emptied on the API, then forgotten", async () => {
  files.set(
    `file:///documents/${DRAWING_PHOTOS_FILE}`,
    JSON.stringify([{ owner: 1, key: "a", n: 2, sent: true, removed: true }]),
  );
  const fetchFn = answers({ status: 204 });
  expect(await syncPhotos(URL, TOKEN, 1, "a", "everyone", options(fetchFn))).toBe(
    "done",
  );
  expect(fetchFn.mock.calls[0][0]).toBe("http://api/me/activities/a/drawing/photos/2");
  expect(fetchFn.mock.calls[0][1]).toMatchObject({ method: "DELETE" });
  expect(loadDrawingPhotos()).toEqual([]);
});

test("a photo the API will not take yet waits, with the ones after it", async () => {
  keepPhotos(1, "a", ["AAAA", "BBBB"]);
  const fetchFn = answers({
    status: 409,
    body: apiError("http_error", "Photos stay on the phone…"),
  });
  // Others do not see this run: its photos stay, the other runs go.
  expect(await syncPhotos(URL, TOKEN, 1, "a", "everyone", options(fetchFn))).toBe(
    "not_seen",
  );
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(loadDrawingPhotos().map((item) => item.sent)).toEqual([false, false]);

  const offline = answers(new TypeError("Network request failed"));
  expect(await syncPhotos(URL, TOKEN, 1, "a", "everyone", options(offline))).toBe(
    "waits",
  );
});

test("a file the API will never take is let go", async () => {
  keepPhotos(1, "a", ["notaphoto", "BBBB"]);
  const fetchFn = answers(
    { status: 422, body: apiError("invalid_request", "Not a photo.") },
    { status: 200, body: myDrawing },
  );
  expect(await syncPhotos(URL, TOKEN, 1, "a", "everyone", options(fetchFn))).toBe(
    "done",
  );
  expect(files.has(photoFile(1, "a", 1))).toBe(false);
  expect(loadDrawingPhotos()).toEqual([{ owner: 1, key: "a", n: 2, sent: true }]);
});

test("an ended session stops and says so", async () => {
  keepPhotos(1, "a", ["AAAA"]);
  const fetchFn = answers({ status: 401, body: apiError("session_expired") });
  expect(await syncPhotos(URL, TOKEN, 1, "a", "everyone", options(fetchFn))).toBe(
    "session_ended",
  );
  expect(loadDrawingPhotos()).toEqual([{ owner: 1, key: "a", n: 1, sent: false }]);
});

test("nothing to send is done at once", async () => {
  const fetchFn = answers();
  expect(await syncPhotos(URL, TOKEN, 1, "a", "everyone", options(fetchFn))).toBe(
    "done",
  );
  expect(fetchFn).not.toHaveBeenCalled();
});

/** Answers that are not a «no» of the API to what was sent (TASK-705). */
const NOT_A_NO = [
  { status: 404, body: apiError("http_error", "Not Found") },
  { status: 500, body: apiError("engine_error") },
  // The page of a public Wi-Fi.
  { status: 200, body: "Log in" },
];

test("a photo the API fails on waits alone, and goes later (TASK-705)", async () => {
  for (const later of NOT_A_NO) {
    files.clear();
    keepPhotos(1, "a", ["AAAA", "BBBB"]);
    const fetchFn = answers(later, { status: 200, body: myDrawing });
    expect(await syncPhotos(URL, TOKEN, 1, "a", "everyone", options(fetchFn))).toBe(
      "this_waits",
    );
    expect(photosOnPhone(1, "a")).toHaveLength(2);
    expect(loadDrawingPhotos().map((item) => [item.n, item.sent])).toEqual([
      [1, false],
      [2, true],
    ]);
    const again = answers({ status: 200, body: myDrawing });
    expect(await syncPhotos(URL, TOKEN, 1, "a", "everyone", options(again))).toBe(
      "done",
    );
    expect(again).toHaveBeenCalledTimes(1);
  }
});

test("a photo taken off is not forgotten before the API has let it go", async () => {
  for (const later of [
    ...NOT_A_NO,
    { status: 503, body: apiError("accounts_unavailable") },
  ]) {
    files.clear();
    removePhoto(1, "a", 2);
    const fetchFn = answers(later);
    expect(await syncPhotos(URL, TOKEN, 1, "a", "everyone", options(fetchFn))).not.toBe(
      "done",
    );
    // Forgotten here, the others would still see it.
    expect(loadDrawingPhotos()).toMatchObject([{ n: 2, removed: true }]);
  }
  const unknown = answers({
    status: 404,
    body: apiError("http_error", "No activity with this key."),
  });
  expect(await syncPhotos(URL, TOKEN, 1, "a", "everyone", options(unknown))).toBe(
    "done",
  );
  expect(loadDrawingPhotos()).toEqual([]);
});

describe("photos changed while they go (TASK-705)", () => {
  /** Syncs the run «a»: `meanwhile` runs inside each answer, before it. */
  async function syncWhile(meanwhile: (path: string) => Response | void) {
    const calls: string[] = [];
    const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
      const path = `${init?.method} ${url.slice(url.lastIndexOf("/") + 1)}`;
      calls.push(path);
      const answer = meanwhile(path) as Response | undefined;
      return (
        answer ??
        (init?.method === "DELETE"
          ? new Response(null, { status: 204 })
          : Response.json(myDrawing))
      );
    });
    const synced = await syncPhotos(URL, TOKEN, 1, "a", "everyone", options(fetchFn));
    return { calls, synced };
  }
  const failing = () => Response.json(apiError("engine_error"), { status: 500 });

  test("one taken off while it goes is taken off the API too", async () => {
    keepPhotos(1, "a", ["AAAA", "BBBB"]);
    const takeOff = (path: string) => {
      if (path === "PUT 1") {
        removePhoto(1, "a", 1);
      }
    };
    const { calls, synced } = await syncWhile(takeOff);
    expect(calls).toEqual(["PUT 1", "DELETE 1", "PUT 2"]);
    expect(synced).toBe("done");
    expect(loadDrawingPhotos()).toEqual([{ owner: 1, key: "a", n: 2, sent: true }]);

    // When that does not go, the run still waits for it.
    keepPhoto(1, "a", 1, "AAAA");
    const later = await syncWhile((path) => {
      takeOff(path);
      return path.startsWith("DELETE") ? failing() : undefined;
    });
    expect(later.synced).toBe("this_waits");
    expect(loadDrawingPhotos()).toContainEqual(
      expect.objectContaining({ n: 1, removed: true }),
    );
    expect((await syncWhile(() => {})).calls).toEqual(["DELETE 1"]);
  });

  test("one changed while it goes is sent again, as it is now", async () => {
    for (const answer of [
      undefined,
      Response.json(apiError("invalid_request"), { status: 422 }),
    ]) {
      files.clear();
      keepPhotos(1, "a", ["AAAA"]);
      const { synced } = await syncWhile(() => {
        keepPhoto(1, "a", 1, "NEW");
        return answer;
      });
      expect(synced).toBe("this_waits");
      expect(photosOnPhone(1, "a")).toEqual([{ n: 1, base64: "NEW" }]);
      expect((await syncWhile(() => {})).synced).toBe("done");
    }
  });

  test("one put in a place while it is emptied stays, to be sent", async () => {
    removePhoto(1, "a", 1);
    const { synced } = await syncWhile(() => {
      keepPhoto(1, "a", 1, "NEW");
    });
    expect(synced).toBe("this_waits");
    expect(photosOnPhone(1, "a")).toEqual([{ n: 1, base64: "NEW" }]);
  });

  test("the places to empty go before the photos to send", async () => {
    keepPhotos(1, "a", ["AAAA"]);
    removePhoto(1, "a", 3);
    const { calls } = await syncWhile((path) => {
      if (path.startsWith("PUT")) {
        throw new TypeError("Network request failed");
      }
    });
    expect(calls).toEqual(["DELETE 3", "PUT 1"]);
    expect(loadDrawingPhotos().map((item) => item.n)).toEqual([1]);
  });

  test("after two in a row that the API fails on, the others wait", async () => {
    keepPhotos(1, "a", ["AAAA", "BBBB", "CCCC", "DDDD"]);
    const all = await syncWhile(failing);
    expect(all).toEqual({ calls: ["PUT 1", "PUT 2"], synced: "this_waits" });
    // The next time those go last: two that always fail hold no other.
    const some = await syncWhile((path) =>
      path === "PUT 1" || path === "PUT 2" ? failing() : undefined,
    );
    expect(some.calls).toEqual(["PUT 3", "PUT 4", "PUT 1", "PUT 2"]);
    expect(loadDrawingPhotos().filter((item) => item.sent)).toHaveLength(2);
    expect(photosOnPhone(1, "a")).toHaveLength(4);
  });

  test("one that goes in between starts the count again", async () => {
    keepPhotos(1, "c", ["AAAA", "BBBB", "CCCC", "DDDD"]);
    const calls: string[] = [];
    const fetchFn = jest.fn(async (url: string) => {
      const n = url.slice(-1);
      calls.push(n);
      return n === "2" ? Response.json(myDrawing) : failing();
    });
    await syncPhotos(URL, TOKEN, 1, "c", "everyone", options(fetchFn));
    expect(calls).toEqual(["1", "2", "3", "4"]);
  });

  test("one taken off whose upload had no answer is still taken off", async () => {
    keepPhotos(1, "a", ["AAAA"]);
    await syncWhile(() => {
      removePhoto(1, "a", 1);
      throw new TypeError("Network request failed");
    });
    expect((await syncWhile(() => {})).calls).toEqual(["DELETE 1"]);
    expect(loadDrawingPhotos()).toEqual([]);
  });

  test("one replaced, then taken off, takes off the one the API has", async () => {
    keepPhotos(1, "a", ["OLD"]);
    await syncWhile(() => {});
    keepPhoto(1, "a", 1, "NEW");
    removePhoto(1, "a", 1);
    expect((await syncWhile(() => {})).calls).toEqual(["DELETE 1"]);
  });
});
