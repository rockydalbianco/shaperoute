/**
 * The video goes when the activity ends (TASK-667 part B): asked only for
 * a live this phone sent a link for, and again later when no answer came.
 */
import type { KeptValue } from "../storage/keptValue";
import {
  MAX_LIVE_VIDEO_ENDS,
  removeVideoAtEnd,
  videoIsOff,
  videoMayBeOn,
  videoOver,
  videosOver,
  videoToRemove,
} from "./liveVideoEnds";

function memory(): KeptValue {
  let value: unknown = null;
  return {
    load: () => value,
    save: (next: unknown) => {
      value = next;
    },
  } as KeptValue;
}

type Answer = { status: number } | Error;

function api(...answers: Answer[]) {
  const fetchFn = jest.fn(async (_url: string, _init?: RequestInit) => {
    const answer = answers.shift();
    if (answer === undefined || answer instanceof Error) {
      throw answer ?? new Error("no answer left");
    }
    return new Response(null, { status: answer.status });
  });
  return {
    fetchFn,
    options: {
      baseUrl: "http://api",
      token: "tok",
      fetchFn: fetchFn as unknown as typeof fetch,
      key: null,
    },
  };
}

test("a live without a link from this phone costs no request", async () => {
  const { fetchFn, options } = api();
  expect(await removeVideoAtEnd(options, "s1", memory())).toBe("done");
  expect(fetchFn).not.toHaveBeenCalled();
});

test("a live with a link: the video is taken off, once", async () => {
  const store = memory();
  const { fetchFn, options } = api({ status: 204 });
  videoMayBeOn("s1", store);
  expect(await removeVideoAtEnd(options, "s1", store)).toBe("done");
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe("http://api/me/live-shares/s1/video");
  expect(init?.method).toBe("DELETE");
  expect(videoToRemove("s1", store)).toBe(false);
  expect(await removeVideoAtEnd(options, "s1", store)).toBe("done");
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test.each([[new Error("offline")], [{ status: 503 }], [{ status: 429 }]])(
  "with no answer or a server in trouble it waits, and is asked again: %j",
  async (answer) => {
    const store = memory();
    const { fetchFn, options } = api(answer, { status: 204 });
    videoMayBeOn("s1", store);
    expect(await removeVideoAtEnd(options, "s1", store)).toBe("later");
    expect(videoToRemove("s1", store)).toBe(true);
    expect(await removeVideoAtEnd(options, "s1", store)).toBe("done");
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(videoToRemove("s1", store)).toBe(false);
  },
);

test("a live that is over has no video left: nothing waits", async () => {
  const store = memory();
  videoMayBeOn("s1", store);
  expect(await removeVideoAtEnd(api({ status: 404 }).options, "s1", store)).toBe(
    "done",
  );
  expect(videoToRemove("s1", store)).toBe(false);
});

test("a session that is over does not hold the end back", async () => {
  const store = memory();
  videoMayBeOn("s1", store);
  expect(await removeVideoAtEnd(api({ status: 401 }).options, "s1", store)).toBe(
    "done",
  );
  // Nothing was taken off: it is still to do, for who signs in again.
  expect(videoToRemove("s1", store)).toBe(true);
});

test("«Remove video» done by hand leaves nothing to do at the end", () => {
  const store = memory();
  videoMayBeOn("s1", store);
  videoMayBeOn("s1", store);
  videoIsOff("s1", store);
  expect(videoToRemove("s1", store)).toBe(false);
});

test("only ids, and never more than a few", () => {
  const store = memory();
  for (let n = 0; n < MAX_LIVE_VIDEO_ENDS + 3; n += 1) {
    videoMayBeOn(`s${n}`, store);
  }
  const written = store.load() as Record<string, unknown>[];
  expect(written).toHaveLength(MAX_LIVE_VIDEO_ENDS);
  expect(written.every((line) => Object.keys(line).sort().join() === "id,over")).toBe(
    true,
  );
  expect(videoToRemove("s0", store)).toBe(false);
  expect(videoToRemove(`s${MAX_LIVE_VIDEO_ENDS + 2}`, store)).toBe(true);
});

test("a file that holds something else is read as empty", () => {
  const store = memory();
  store.save({ not: "a list" });
  expect(videoToRemove("s1", store)).toBe(false);
});

test("a live that ended is to take its video off; one without a link is not", () => {
  const store = memory();
  expect(videoOver("s1", store)).toBe(false);
  expect(videosOver(store)).toEqual([]);
  videoMayBeOn("s1", store);
  videoMayBeOn("s2", store);
  // Going on: nothing to take off yet.
  expect(videosOver(store)).toEqual([]);
  expect(videoOver("s1", store)).toBe(true);
  expect(videosOver(store)).toEqual(["s1"]);
  videoIsOff("s1", store);
  expect(videosOver(store)).toEqual([]);
});
