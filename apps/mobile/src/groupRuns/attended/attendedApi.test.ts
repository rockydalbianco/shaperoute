import asking from "@shaperoute/shared-types/fixtures/group-run-attended-asking.json";
import attended from "@shaperoute/shared-types/fixtures/group-run-attended.json";
import counts from "@shaperoute/shared-types/fixtures/group-runs-attended-counts.json";

import { answers, apiError } from "../../account/testing";
import {
  addAttended,
  fetchAttended,
  fetchAttendedCounts,
  isGroupRunAttended,
  isGroupRunsAttendedCounts,
  refuseAttended,
  removeAttended,
} from "./attendedApi";

const URL = "http://api";
const TOKEN = "the-token";
const ID = "3c2b1a09-8f7e-4d6c-9b5a-4e3d2c1b0a99";
const options = (fetchFn: jest.Mock) => ({ fetchFn, key: null });

test("the examples of the API are what the app reads", () => {
  expect(isGroupRunAttended(attended)).toBe(true);
  expect(isGroupRunAttended(asking)).toBe(true);
  expect(isGroupRunsAttendedCounts(counts)).toBe(true);
  expect(isGroupRunAttended({ ...attended, status: "lost" })).toBe(false);
  expect(isGroupRunAttended({ ...attended, count: -1 })).toBe(false);
  expect(
    isGroupRunAttended({ ...attended, people: [{ ...attended.people[0], line: "x" }] }),
  ).toBe(false);
  expect(
    isGroupRunAttended({
      ...asking,
      fitting: [{ ...asking.fitting[0], started_at: "?" }],
    }),
  ).toBe(false);
  expect(isGroupRunsAttendedCounts({ outings: [{ group_run_id: ID }] })).toBe(false);
  // A field the app does not know is left alone.
  expect(isGroupRunAttended({ ...attended, something_new: 1 })).toBe(true);
});

test("who was there is read with the token", async () => {
  const fetchFn = answers({ status: 200, body: attended });
  const outcome = await fetchAttended(URL, TOKEN, ID, options(fetchFn));
  expect(outcome).toEqual({ kind: "ok", value: attended });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${URL}/group-runs/${ID}/attended`);
  expect(init).toMatchObject({
    method: "GET",
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
});

test("an outsider, or an API of before, gets a 404", async () => {
  const fetchFn = answers({ status: 404, body: apiError("http_error", "Not Found") });
  const outcome = await fetchAttended(URL, TOKEN, ID, options(fetchFn));
  expect(outcome).toMatchObject({ kind: "api_error", code: "http_error" });
});

test("«Yes» sends the activity's key and reads who was there after", async () => {
  const fetchFn = answers({ status: 200, body: attended });
  const outcome = await addAttended(URL, TOKEN, ID, "k3m9q2x7w1", options(fetchFn));
  expect(outcome).toEqual({ kind: "ok", value: attended });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${URL}/group-runs/${ID}/attended`);
  expect(init?.method).toBe("PUT");
  expect(JSON.parse(String(init?.body))).toEqual({ key: "k3m9q2x7w1" });
});

test("«No» sends the activity's key and has no answer", async () => {
  const fetchFn = answers({ status: 204 });
  const outcome = await refuseAttended(URL, TOKEN, ID, "k3m9q2x7w1", options(fetchFn));
  expect(outcome).toEqual({ kind: "ok", value: null });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${URL}/group-runs/${ID}/attended/no`);
  expect(init?.method).toBe("POST");
  expect(JSON.parse(String(init?.body))).toEqual({ key: "k3m9q2x7w1" });
});

test("one removes one's own, the admin another's by its id", async () => {
  const fetchFn = answers({ status: 204 }, { status: 204 });
  expect(await removeAttended(URL, TOKEN, ID, null, options(fetchFn))).toEqual({
    kind: "ok",
    value: null,
  });
  const other = attended.people[0].person.public_id;
  expect(await removeAttended(URL, TOKEN, ID, other, options(fetchFn))).toEqual({
    kind: "ok",
    value: null,
  });
  expect(fetchFn.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
    [`${URL}/group-runs/${ID}/attended`, "DELETE"],
    [`${URL}/group-runs/${ID}/attended/${other}`, "DELETE"],
  ]);
});

test("the counts of a group's outings", async () => {
  const fetchFn = answers({ status: 200, body: counts });
  const outcome = await fetchAttendedCounts(URL, TOKEN, "g-1", options(fetchFn));
  expect(outcome).toEqual({ kind: "ok", value: counts });
  expect(fetchFn.mock.calls[0][0]).toBe(`${URL}/groups/g-1/outings/attended`);
});
