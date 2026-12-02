import sportOutings from "@shaperoute/shared-types/fixtures/sport-outings.json";

import { answers } from "../account/testing";
import { fetchSportOutings, isSportOuting, isSportOutings } from "./sportOutings";

// The outings of a sport without «Draw» (TASK-526 part A): the same JSON as
// the API's test_sport_outings.py.

const API = "http://api";
const replies = (...list: Parameters<typeof answers>): jest.Mock => answers(...list);

test("the example is the body", () => {
  expect(isSportOutings(sportOutings)).toBe(true);
  for (const outing of sportOutings.outings) {
    expect(isSportOuting(outing)).toBe(true);
  }
});

test("a body with an odd outing or another sport is not one", () => {
  const [first] = sportOutings.outings;
  expect(isSportOutings({ ...sportOutings, activity: "running" })).toBe(false);
  expect(
    isSportOutings({ ...sportOutings, outings: [{ ...first, climb_m: "1240" }] }),
  ).toBe(false);
  expect(isSportOutings({ ...sportOutings, outings: null })).toBe(false);
  expect(isSportOuting({ ...first, title: 3 })).toBe(false);
  expect(isSportOuting({ ...first, distance_m: Number.NaN })).toBe(false);
});

test("the outings are asked for one sport between two days, with the token", async () => {
  const fetchFn = replies({ status: 200, body: sportOutings });
  const outcome = await fetchSportOutings(
    API,
    "tok",
    "ski_touring",
    "2026-07-01",
    "2027-06-30",
    { fetchFn },
  );
  expect(outcome).toEqual({ kind: "ok", value: sportOutings });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(
    `${API}/me/sport-outings?activity=ski_touring&from=2026-07-01&to=2027-06-30`,
  );
  expect(init?.method).toBe("GET");
  expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer tok");
});

test("an answer that is not the body is a bad answer", async () => {
  const fetchFn = replies({ status: 200, body: { outings: "none" } });
  const outcome = await fetchSportOutings(
    API,
    "tok",
    "alpinism",
    "2026-01-01",
    "2026-12-31",
    {
      fetchFn,
    },
  );
  expect(outcome.kind).toBe("bad_answer");
});
