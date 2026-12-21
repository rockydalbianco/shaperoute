import routines from "@shaperoute/shared-types/fixtures/stretch-routines.json";
import type { StretchRoutine } from "@shaperoute/shared-types";

import { answers, apiError } from "../account/testing";
import {
  dropStretchRoutine,
  fetchStretchRoutines,
  isStretchRoutinePosted,
  isStretchRoutines,
  saveStretchRoutine,
} from "./stretchRoutines";

// TASK-466 part E: the stretching routines, as the API gives and keeps them.

const URL = "http://api";
const TOKEN = "the-token";
const options = (fetchFn: jest.Mock) => ({ fetchFn, key: null });
const [desk] = routines.routines as StretchRoutine[];

test("the example of the API is what the app reads", () => {
  expect(isStretchRoutines(routines)).toBe(true);
  expect(isStretchRoutines({ routines: [] })).toBe(true);
  for (const broken of [
    { ...desk, items: [] },
    { ...desk, items: [{ exercise: "quad", seconds: 25 }] },
    { ...desk, items: [{ exercise: "quad stretch", seconds: 30 }] },
    { ...desk, items: Array(21).fill({ exercise: "quad", seconds: 30 }) },
    { ...desk, name: "" },
    { ...desk, name: "x".repeat(41) },
    { ...desk, updated_at: "yesterday" },
  ]) {
    expect(isStretchRoutines({ routines: [broken] })).toBe(false);
  }
});

test("an exercise this version does not know is still a routine's", () => {
  // A newer app may name one; this one leaves it out where it shows it.
  const newer = { ...desk, items: [{ exercise: "someNewPose", seconds: 30 }] };
  expect(isStretchRoutines({ routines: [newer] })).toBe(true);
});

test("what a post shows is the name and the exercises only", () => {
  expect(isStretchRoutinePosted({ name: desk.name, items: desk.items })).toBe(true);
  expect(isStretchRoutinePosted({ name: desk.name })).toBe(false);
});

test("it lists, keeps and drops a routine by its key", async () => {
  const fetchFn = jest.fn(answers({ status: 200, body: routines }));
  expect(await fetchStretchRoutines(URL, TOKEN, options(fetchFn))).toEqual({
    kind: "ok",
    value: routines,
  });
  expect(String(fetchFn.mock.calls[0][0])).toBe("http://api/me/stretch-routines");

  const saving = jest.fn(answers({ status: 201, body: desk }));
  const { key, ...request } = desk;
  const saved = await saveStretchRoutine(URL, TOKEN, key, request, options(saving));
  expect(saved).toEqual({ kind: "ok", value: desk });
  const [url, init] = saving.mock.calls[0];
  expect(String(url)).toBe(`http://api/me/stretch-routines/${key}`);
  expect(init?.method).toBe("PUT");
  expect(JSON.parse(String(init?.body))).toEqual(request);

  const dropping = jest.fn(answers({ status: 204 }));
  expect(await dropStretchRoutine(URL, TOKEN, key, options(dropping))).toEqual({
    kind: "ok",
    value: null,
  });
  expect(dropping.mock.calls[0][1]?.method).toBe("DELETE");
});

test("an API without routines is an error, not a list", async () => {
  const fetchFn = jest.fn(answers({ status: 404, body: apiError("http_error") }));
  expect((await fetchStretchRoutines(URL, TOKEN, options(fetchFn))).kind).not.toBe(
    "ok",
  );
});
