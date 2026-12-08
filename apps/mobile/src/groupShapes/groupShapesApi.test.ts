import request from "@shaperoute/shared-types/fixtures/group-shape-request.json";
import shape from "@shaperoute/shared-types/fixtures/group-shape.json";
import shapes from "@shaperoute/shared-types/fixtures/group-shapes.json";
import runRequest from "@shaperoute/shared-types/fixtures/group-shape-piece-run-request.json";
import run from "@shaperoute/shared-types/fixtures/group-shape-piece-run.json";

import { answers, apiError } from "../account/testing";
import {
  cancelGroupShape,
  createGroupShape,
  drawPiece,
  fetchGroupShape,
  fetchGroupShapes,
  holdPiece,
  isGroupShape,
  isGroupShapePieceRun,
  isGroupShapes,
} from "./groupShapesApi";

const URL = "http://api";
const TOKEN = "the-token";
const options = (fetchFn: jest.Mock) => ({ fetchFn, key: null });

test("the examples of the API are what the app reads", () => {
  expect(isGroupShape(shape)).toBe(true);
  expect(isGroupShapes(shapes)).toBe(true);
  expect(isGroupShapePieceRun(run)).toBe(true);
  expect(isGroupShape({ ...shape, status: "lost" })).toBe(false);
  expect(isGroupShape({ ...shape, ends_at: "soon" })).toBe(false);
  expect(isGroupShape({ ...shape, pieces: shape.pieces.slice(0, 1) })).toBe(false);
  expect(
    isGroupShape({ ...shape, pieces: [{ ...shape.pieces[0], state: "won" }] }),
  ).toBe(false);
  expect(isGroupShapes({ shapes: [{}] })).toBe(false);
  expect(isGroupShapePieceRun({ ...run, shape: {} })).toBe(false);
});

test("a shape is started in its group from the route, with the token", async () => {
  const fetchFn = answers({ status: 201, body: shape });
  const outcome = await createGroupShape(
    URL,
    TOKEN,
    shape.group_id,
    request as Parameters<typeof createGroupShape>[3],
    options(fetchFn),
  );
  expect(outcome).toEqual({ kind: "ok", value: shape });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${URL}/groups/${shape.group_id}/shapes`);
  expect(init).toMatchObject({
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  expect(JSON.parse(String(init?.body))).toEqual(request);
});

test("the group's shapes, one shape, and its cancel", async () => {
  let fetchFn = answers({ status: 200, body: shapes });
  const listed = await fetchGroupShapes(URL, TOKEN, shape.group_id, options(fetchFn));
  expect(listed).toEqual({ kind: "ok", value: shapes });
  expect(fetchFn.mock.calls[0][0]).toBe(`${URL}/groups/${shape.group_id}/shapes`);

  fetchFn = answers({ status: 200, body: shape });
  await fetchGroupShape(URL, TOKEN, shape.id, options(fetchFn));
  expect(fetchFn.mock.calls[0][0]).toBe(`${URL}/group-shapes/${shape.id}`);

  fetchFn = answers({ status: 204 });
  const cancelled = await cancelGroupShape(URL, TOKEN, shape.id, options(fetchFn));
  expect(cancelled).toEqual({ kind: "ok", value: null });
  expect(fetchFn.mock.calls[0][1]).toMatchObject({ method: "DELETE" });
});

test("«Take this piece» puts, «Leave» deletes, both answered with the shape", async () => {
  for (const [hold, method] of [
    [true, "PUT"],
    [false, "DELETE"],
  ] as const) {
    const fetchFn = answers({ status: 200, body: shape });
    const outcome = await holdPiece(URL, TOKEN, shape.id, 2, hold, options(fetchFn));
    expect(outcome).toEqual({ kind: "ok", value: shape });
    expect(fetchFn.mock.calls[0][0]).toBe(`${URL}/group-shapes/${shape.id}/pieces/2`);
    expect(fetchFn.mock.calls[0][1]).toMatchObject({ method });
  }
});

test("an activity is sent by its key against a piece", async () => {
  const fetchFn = answers({ status: 200, body: run });
  const outcome = await drawPiece(
    URL,
    TOKEN,
    shape.id,
    2,
    runRequest.key,
    options(fetchFn),
  );
  expect(outcome).toEqual({ kind: "ok", value: run });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`${URL}/group-shapes/${shape.id}/pieces/2/run`);
  expect(init).toMatchObject({ method: "POST" });
  expect(JSON.parse(String(init?.body))).toEqual(runRequest);
});

test("for who is not a member, or an API of before, it is not there", async () => {
  const fetchFn = answers({ status: 404, body: apiError("http_error", "Not Found") });
  const outcome = await fetchGroupShapes(URL, TOKEN, shape.group_id, options(fetchFn));
  expect(outcome).toMatchObject({ kind: "api_error", code: "http_error" });
});
