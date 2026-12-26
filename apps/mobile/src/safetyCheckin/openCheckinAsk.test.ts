import open from "@shaperoute/shared-types/fixtures/safety-checkin-open.json";

import { liveShareStatus, resetLiveShare } from "../liveShare/liveShareStore";
import { resetCheckin } from "./checkinStore";
import { startLiveAsking, startPlannedAsking } from "./openCheckinAsk";
import { alerts, type Answer, API, sent, server, settle, SHARE } from "./testing";

// A new live while a check-in is still open (TASK-597 part C2; the user's
// choice of 2026-12-23): the app asks first.

const NEW = "7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d";
const QUESTION =
  "A safety check-in is still open. If you're OK, we close it and share your new activity.";
const MADE = {
  status: 201,
  body: { id: NEW, url: null, expires_at: "2026-12-10T07:00:00Z" },
};
const REFUSED = { status: 409, body: open };
const CLOSE = `DELETE /me/live-shares/${SHARE}/checkin`;
const START = "POST /me/live-shares";

function world(routes: Record<string, Answer | Answer[]>) {
  const fetchFn = server({
    [START]: [REFUSED, MADE],
    [CLOSE]: { status: 204 },
    [`POST /me/live-shares/${NEW}/updates`]: {
      status: 200,
      body: { id: NEW, status: "live", expires_at: "2026-12-10T07:00:00Z" },
    },
    ...routes,
  });
  const api = {
    baseUrl: API,
    token: "tok",
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
  return { api, fetchFn };
}

const going = () => true;
const start = (api: ReturnType<typeof world>["api"], still = going) =>
  startLiveAsking(api, "running", null, { link: false }, still);

beforeEach(() => {
  resetLiveShare();
  resetCheckin();
});

afterEach(() => {
  resetLiveShare();
  jest.restoreAllMocks();
});

test("no check-in open: nothing is asked", async () => {
  const said = alerts();
  const { api } = world({ [START]: MADE });
  expect((await start(api)).kind).toBe("started_without_link");
  expect(said.said()).toEqual([]);
});

test("«I'm OK» closes the old check-in, then shares the new activity", async () => {
  const said = alerts();
  const { api, fetchFn } = world({});
  const outcome = start(api);
  await settle();
  expect(said.said()).toEqual([QUESTION]);
  expect(liveShareStatus().kind).toBe("off");
  await said.press("I'm OK");
  expect(await outcome).toEqual({ kind: "started_without_link" });
  expect(sent(fetchFn).slice(0, 3)).toEqual([START, CLOSE, START]);
});

test("«Not now» leaves the old check-in as it is, and shares nothing", async () => {
  const said = alerts();
  const { api, fetchFn } = world({});
  const outcome = start(api);
  await settle();
  await said.press("Not now");
  expect(await outcome).toEqual({ kind: "checkin_open", shareId: SHARE });
  expect(sent(fetchFn)).toEqual([START]);
});

test("the API not told, the question comes back: never believed closed", async () => {
  const said = alerts();
  const { api } = world({ [CLOSE]: ["offline", { status: 204 }] });
  const outcome = start(api);
  await settle();
  await said.press("I'm OK");
  expect(said.said()).toEqual([QUESTION, QUESTION]);
  await said.press("I'm OK");
  expect((await outcome).kind).toBe("started_without_link");
});

test("the activity over while it was asked: closed, and nothing is shared", async () => {
  const said = alerts();
  const { api, fetchFn } = world({});
  const outcome = start(api, () => false);
  await settle();
  await said.press("I'm OK");
  expect((await outcome).kind).toBe("failed");
  expect(sent(fetchFn)).toEqual([START, CLOSE]);
});

test("two lives starting together ask once", async () => {
  const said = alerts();
  const { api } = world({ [START]: [REFUSED, REFUSED, MADE] });
  const first = start(api);
  await settle();
  const second = start(api);
  await settle();
  expect(said.said()).toHaveLength(1);
  await said.press("I'm OK");
  expect((await first).kind).toBe("started_without_link");
  expect((await second).kind).toBe("busy");
});

test("a planned live asks too", async () => {
  const said = alerts();
  const planned = "POST /me/planned-lives/p1/start";
  const { api } = world({ [planned]: [REFUSED, MADE] });
  const outcome = startPlannedAsking(api, "p1", null, undefined, going);
  await settle();
  expect(said.said()).toEqual([QUESTION]);
  await said.press("I'm OK");
  expect((await outcome).kind).toBe("started_without_link");
});

test("any other refusal is not a question", async () => {
  const said = alerts();
  const { api } = world({ [START]: { status: 409, body: { error: { code: "x" } } } });
  expect(await start(api)).toEqual({ kind: "failed" });
  expect(said.said()).toEqual([]);
});
