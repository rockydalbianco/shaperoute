import { answers, apiError } from "../account/testing";
import {
  askDataCopy,
  copyFileName,
  dataCopyState,
  downloadDataCopy,
  isDataCopy,
} from "./dataCopy";

const URL = "http://api";
const TOKEN = "the-token";
const READY = { state: "ready", bytes: 1_234_567, expires_at: "2026-12-12T15:00:00Z" };

test("the state comes with the session, and only a whole answer is taken", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 200, body: READY },
    { status: 200, body: { state: "lost", bytes: null, expires_at: null } },
  );
  expect(await dataCopyState(URL, TOKEN, { fetchFn, key: null })).toEqual({
    kind: "ok",
    value: READY,
  });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe("http://api/me/data-copy");
  expect(init).toMatchObject({
    method: "GET",
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  expect(await dataCopyState(URL, TOKEN, { fetchFn, key: null })).toMatchObject({
    kind: "bad_answer",
  });
});

test("asking answers 202 preparing; a second in a day is too many", async () => {
  const preparing = { state: "preparing", bytes: null, expires_at: null };
  const fetchFn: jest.Mock = answers(
    { status: 202, body: preparing },
    { status: 429, body: apiError("too_many_requests") },
  );
  expect(await askDataCopy(URL, TOKEN, { fetchFn, key: null })).toEqual({
    kind: "ok",
    value: preparing,
  });
  expect(fetchFn.mock.calls[0][1]).toMatchObject({ method: "POST" });
  expect(await askDataCopy(URL, TOKEN, { fetchFn, key: null })).toMatchObject({
    kind: "api_error",
    code: "too_many_requests",
  });
});

test("an answer is a copy only with a known state and a size of 0 or more", () => {
  expect(isDataCopy(READY)).toBe(true);
  expect(isDataCopy({ state: "none", bytes: null, expires_at: null })).toBe(true);
  expect(isDataCopy({ ...READY, bytes: -1 })).toBe(false);
  expect(isDataCopy([READY])).toBe(false);
  expect(isDataCopy({ ...READY, expires_at: 5 })).toBe(false);
});

test("the ZIP goes into the folder with the key and the session, named by the day", async () => {
  const download = jest.fn(async () => undefined);
  const now = new Date("2026-12-05T22:00:00Z");
  const uri = await downloadDataCopy(URL, TOKEN, {
    key: "the-key",
    download,
    now,
    folder: "file:///cache/",
  });
  expect(copyFileName(now)).toBe("muw-data-2026-12-05.zip");
  expect(uri).toBe("file:///cache/muw-data-2026-12-05.zip");
  expect(download).toHaveBeenCalledWith(
    "http://api/me/data-copy/file",
    "file:///cache/muw-data-2026-12-05.zip",
    expect.objectContaining({ Authorization: `Bearer ${TOKEN}` }),
  );
});

test("a download that fails gives no file", async () => {
  const download = jest.fn(async () => {
    throw new Error("response has status 404");
  });
  expect(
    await downloadDataCopy(URL, TOKEN, { key: null, download, folder: "file:///c" }),
  ).toBeNull();
});
