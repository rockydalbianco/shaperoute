import { answers, apiError } from "../account/testing";
import { removeMyTag } from "./myTag";

const URL = "http://api";
const TOKEN = "the-token";
const DRAWING = "3b9d2e10-7c4a-4f8e-a1d6-5e2f9c0b7a44";

test("the tag goes with the session, and nothing comes back", async () => {
  const fetchFn: jest.Mock = answers({ status: 204 });
  const gone = await removeMyTag(URL, TOKEN, DRAWING, { fetchFn, key: null });
  expect(gone).toEqual({ kind: "ok", value: null });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`http://api/drawings/${DRAWING}/tags/me`);
  expect(init).toMatchObject({
    method: "DELETE",
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
});

test("a post not seen, a session ended or no network come back as such", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 404, body: apiError("http_error", "No drawing with this id.") },
    { status: 401, body: apiError("session_expired") },
    new Error("Network request failed"),
  );
  const ask = () => removeMyTag(URL, TOKEN, DRAWING, { fetchFn, key: null });
  expect(await ask()).toMatchObject({ kind: "api_error", code: "http_error" });
  expect(await ask()).toMatchObject({ kind: "api_error", code: "session_expired" });
  expect(await ask()).toMatchObject({ kind: "unreachable" });
});
