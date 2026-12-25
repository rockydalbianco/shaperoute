import request from "@shaperoute/shared-types/fixtures/group-run-ride-request.json";
import rides from "@shaperoute/shared-types/fixtures/group-run-rides.json";
import type { GroupRunRideRequest } from "@shaperoute/shared-types";

import { answers, apiError } from "../../account/testing";
import { fetchRides, isGroupRunRides, putRide, removeRide } from "./ridesApi";

const URL = "http://api";
const TOKEN = "the-token";
const ID = "3c2b1a09-8f7e-4d6c-9b5a-4e3d2c1b0a99";
const options = (fetchFn: jest.Mock) => ({ fetchFn, key: null });

test("the example of the API is what the app reads", () => {
  expect(isGroupRunRides(rides)).toBe(true);
  expect(isGroupRunRides({ ...rides, status: "lost" })).toBe(false);
  expect(isGroupRunRides({ ...rides, may_ride: "yes" })).toBe(false);
  // A driver without seats, or with more than 8; one who needs a ride with seats.
  const driver = rides.drivers[0];
  expect(isGroupRunRides({ ...rides, drivers: [{ ...driver, seats: null }] })).toBe(
    false,
  );
  expect(isGroupRunRides({ ...rides, drivers: [{ ...driver, seats: 9 }] })).toBe(false);
  expect(
    isGroupRunRides({ ...rides, looking: [{ ...rides.looking[0], seats: 2 }] }),
  ).toBe(false);
  // A driver in the list of who needs a ride.
  expect(isGroupRunRides({ ...rides, looking: [driver] })).toBe(false);
  expect(isGroupRunRides({ ...rides, mine: null })).toBe(true);
  // A field the app does not know is left alone.
  expect(isGroupRunRides({ ...rides, something_new: 1 })).toBe(true);
});

test("the rides are read with the token", async () => {
  const fetchFn = answers({ status: 200, body: rides });
  const outcome = await fetchRides(URL, TOKEN, ID, options(fetchFn));
  expect(outcome).toEqual({ kind: "ok", value: rides });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${URL}/group-runs/${ID}/rides`);
  expect(init).toMatchObject({
    method: "GET",
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
});

test("an outsider gets a 403, an API of before a 404", async () => {
  for (const status of [403, 404]) {
    const fetchFn = answers({ status, body: apiError("http_error", "Not Found") });
    const outcome = await fetchRides(URL, TOKEN, ID, options(fetchFn));
    expect(outcome).toMatchObject({ kind: "api_error", code: "http_error" });
  }
});

test("«I can drive» sends the kind and the seats and reads the rides after", async () => {
  const fetchFn = answers({ status: 200, body: rides });
  const outcome = await putRide(
    URL,
    TOKEN,
    ID,
    request as GroupRunRideRequest,
    options(fetchFn),
  );
  expect(outcome).toEqual({ kind: "ok", value: rides });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${URL}/group-runs/${ID}/ride`);
  expect(init?.method).toBe("PUT");
  expect(JSON.parse(init?.body as string)).toEqual({ kind: "drive", seats: 3 });
});

test("«I need a ride» sends no seats", async () => {
  const fetchFn = answers({ status: 200, body: rides });
  await putRide(URL, TOKEN, ID, { kind: "need" }, options(fetchFn));
  expect(JSON.parse(fetchFn.mock.calls[0][1]?.body as string)).toEqual({
    kind: "need",
  });
});

test("«Remove» is a DELETE answered with 204", async () => {
  const fetchFn = answers({ status: 204 });
  const outcome = await removeRide(URL, TOKEN, ID, options(fetchFn));
  expect(outcome).toEqual({ kind: "ok", value: null });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${URL}/group-runs/${ID}/ride`);
  expect(init?.method).toBe("DELETE");
});
