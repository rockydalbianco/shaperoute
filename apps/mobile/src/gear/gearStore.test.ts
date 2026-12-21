import list from "@shaperoute/shared-types/fixtures/gear-list.json";
import type { Gear } from "@shaperoute/shared-types";

import { answers, apiError } from "../account/testing";
import { forgetMyGear, readMyGear } from "./gearStore";

// The list of one's gear read once and shared (TASK-537, O19).

const URL = "http://api";
const GEAR = list.gear as Gear[];

afterEach(() => forgetMyGear());

function calls(fetchFn: jest.Mock): number {
  return fetchFn.mock.calls.filter(([url]) => String(url).endsWith("/me/gear")).length;
}

test("two rows asking at once, then a third, make one read", async () => {
  const fetchFn: jest.Mock = answers({ status: 200, body: list });
  const options = { fetchFn, key: null };
  const [one, two] = await Promise.all([
    readMyGear(URL, "tok", options),
    readMyGear(URL, "tok", options),
  ]);
  const three = await readMyGear(URL, "tok", options);
  expect(one).toEqual({ kind: "ok", value: GEAR });
  expect(two).toEqual(one);
  expect(three).toEqual(one);
  expect(calls(fetchFn)).toBe(1);
});

test("an API without gear is kept too: no second read", async () => {
  const fetchFn: jest.Mock = answers({
    status: 404,
    body: apiError("http_error", "Not Found"),
  });
  const options = { fetchFn, key: null };
  expect(await readMyGear(URL, "tok", options)).toEqual({ kind: "ok", value: null });
  expect(await readMyGear(URL, "tok", options)).toEqual({ kind: "ok", value: null });
  expect(calls(fetchFn)).toBe(1);
});

test("forgotten after a change, a fresh read, another account: the API again", async () => {
  const ok = { status: 200, body: list };
  const fetchFn: jest.Mock = answers(ok, ok, ok, ok);
  const options = { fetchFn, key: null };
  await readMyGear(URL, "tok", options);
  forgetMyGear();
  await readMyGear(URL, "tok", options);
  expect(calls(fetchFn)).toBe(2);
  await readMyGear(URL, "tok", options, true);
  expect(calls(fetchFn)).toBe(3);
  // What the fresh read brought is what the others get.
  await readMyGear(URL, "tok", options);
  expect(calls(fetchFn)).toBe(3);
  await readMyGear(URL, "other", options);
  expect(calls(fetchFn)).toBe(4);
});

test("a failed read is not kept", async () => {
  const failing: jest.Mock = answers(new Error("offline"), new Error("offline"));
  const outcome = await readMyGear(URL, "tok", { fetchFn: failing, key: null });
  expect(outcome.kind).not.toBe("ok");
  await readMyGear(URL, "tok", { fetchFn: failing, key: null });
  expect(calls(failing)).toBe(2);
});
