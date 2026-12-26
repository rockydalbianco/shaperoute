import {
  finishLiveShare,
  resetLiveShare,
  startLiveShare,
  stopLiveShare,
} from "../liveShare/liveShareStore";
import {
  armCheckin,
  canArm,
  CHECKIN_EVERY_MS,
  checkinShown,
  refreshCheckin,
  resetCheckin,
  sayArrived,
  sayOk,
  watchCheckin,
} from "./checkinStore";
import {
  alerts,
  ALERTED,
  type Answer,
  API,
  ARMED,
  ASKING,
  bodyOf,
  ENDED,
  sent,
  server,
  settle,
  SHARE,
} from "./testing";

// The safety check-in of the live under way (TASK-597 part C2, ADR-0463):
// what the server says of it, and what happens to it when the live ends.

const LIVE = { id: SHARE, status: "live", expires_at: "2026-12-09T15:00:00Z" };
const CHECKIN = `/me/live-shares/${SHARE}/checkin`;
const CLOSED =
  "Your live link has ended, so the check-in is closed too. Your contacts won't be warned.";
const TELL = "Tell your contacts you're OK?";

function world(routes: Record<string, Answer | Answer[]> = {}) {
  const fetchFn = server({
    "POST /me/live-shares": {
      status: 201,
      body: { id: SHARE, url: null, expires_at: LIVE.expires_at },
    },
    [`POST /me/live-shares/${SHARE}/updates`]: { status: 200, body: LIVE },
    [`DELETE /me/live-shares/${SHARE}`]: { status: 204 },
    [`PUT ${CHECKIN}`]: { status: 200, body: ARMED },
    [`GET ${CHECKIN}`]: { status: 200, body: ARMED },
    [`POST ${CHECKIN}/ok`]: { status: 200, body: ARMED },
    [`DELETE ${CHECKIN}`]: { status: 204 },
    ...routes,
  });
  const api = {
    baseUrl: API,
    token: "tok",
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
  return { fetchFn, api };
}

/** A live on, with its check-in. */
async function out(routes: Record<string, Answer | Answer[]> = {}) {
  const made = world(routes);
  await startLiveShare(made.api, "running", null, { link: false });
  await settle();
  await armCheckin(made.api, SHARE, {
    backByMs: Date.parse("2026-12-08T17:30:00Z"),
    contacts: ["a", "b"],
  });
  return made;
}

/** The clock in hand; the answers still come by themselves. */
function fakeClock(): void {
  jest.useFakeTimers({ doNotFake: ["setImmediate", "nextTick", "queueMicrotask"] });
}

beforeEach(() => {
  resetLiveShare();
  resetCheckin();
});

afterEach(() => {
  resetCheckin();
  resetLiveShare();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("on: the time, the contacts, the phone's hours and the app's language go", async () => {
  const { fetchFn } = await out();
  expect(bodyOf(fetchFn, `PUT ${CHECKIN}`)).toEqual({
    back_by: "2026-12-08T17:30:00.000Z",
    // Never «-0», as in the hours of UTC.
    utc_offset_min: 0 - new Date().getTimezoneOffset(),
    language: "en",
    contacts: ["a", "b"],
  });
  expect(checkinShown()).toEqual({ shareId: SHARE, checkin: ARMED });
});

test("refused, nothing is on", async () => {
  await out({ [`PUT ${CHECKIN}`]: { status: 422 } });
  expect(checkinShown()).toBeNull();
});

test("the question asked by the server shows by itself, without the push", async () => {
  fakeClock();
  await out({ [`GET ${CHECKIN}`]: { status: 200, body: ASKING } });
  expect(checkinShown()?.checkin.state).toBe("armed");
  jest.advanceTimersByTime(CHECKIN_EVERY_MS);
  await settle();
  expect(checkinShown()?.checkin.state).toBe("asking");
});

test("«I've arrived» closes it, and nothing more is asked of the API", async () => {
  fakeClock();
  const { api, fetchFn } = await out();
  await sayArrived(api, SHARE);
  expect(checkinShown()).toBeNull();
  expect(canArm(SHARE)).toBe(true);
  jest.advanceTimersByTime(CHECKIN_EVERY_MS * 3);
  await settle();
  expect(sent(fetchFn)).not.toContain(`GET ${CHECKIN}`);
});

test("«+30 min» sends its minutes, «I'm OK» none", async () => {
  const { api, fetchFn } = await out();
  await sayOk(api, SHARE, 30);
  expect(bodyOf(fetchFn, `POST ${CHECKIN}/ok`)).toEqual({ extend_min: 30 });
  await sayOk(api, SHARE);
  expect(bodyOf(fetchFn, `POST ${CHECKIN}/ok`)).toEqual({});
});

test("«+30 min» of a live already expired says the check-in is closed", async () => {
  const said = alerts();
  const { api } = await out({ [`POST ${CHECKIN}/ok`]: { status: 200, body: ENDED } });
  await sayOk(api, SHARE, 30);
  expect(checkinShown()).toBeNull();
  expect(said.said()).toEqual([CLOSED]);
});

test("warned once, no other check-in on that live", async () => {
  const { api } = await out({
    [`GET ${CHECKIN}`]: { status: 200, body: ALERTED },
    [`POST ${CHECKIN}/ok`]: { status: 200, body: { ...ALERTED, state: "ok" } },
  });
  await refreshCheckin();
  expect(checkinShown()?.checkin.state).toBe("alerted");
  await sayOk(api, SHARE);
  expect(checkinShown()).toBeNull();
  expect(canArm(SHARE)).toBe(false);
});

test("the activity ends: the check-in is closed without a word", async () => {
  const said = alerts();
  const { fetchFn } = await out();
  finishLiveShare();
  await settle();
  expect(sent(fetchFn)).toContain(`DELETE ${CHECKIN}`);
  expect(checkinShown()).toBeNull();
  expect(said.said()).toEqual([]);
});

test("the activity ends without network: closed as soon as it is back", async () => {
  fakeClock();
  const { fetchFn } = await out({
    [`GET ${CHECKIN}`]: ["offline", { status: 200, body: ARMED }],
  });
  finishLiveShare();
  await settle();
  expect(sent(fetchFn)).not.toContain(`DELETE ${CHECKIN}`);
  // Not shown: the activity is over.
  expect(checkinShown()).toBeNull();
  jest.advanceTimersByTime(CHECKIN_EVERY_MS);
  await settle();
  expect(sent(fetchFn)).toContain(`DELETE ${CHECKIN}`);
});

test("the activity ends after the warning: «Tell your contacts you're OK?»", async () => {
  const said = alerts();
  const { fetchFn } = await out({
    // Ended by the server with the live: the contacts can still be told.
    [`GET ${CHECKIN}`]: { status: 200, body: { ...ALERTED, state: "ended" } },
  });
  finishLiveShare();
  await settle();
  expect(said.said()).toEqual([TELL]);
  expect(sent(fetchFn)).not.toContain(`POST ${CHECKIN}/ok`);
  // Never «I've arrived» in the person's place.
  expect(sent(fetchFn)).not.toContain(`DELETE ${CHECKIN}`);
  await said.press("I'm OK");
  expect(sent(fetchFn)).toContain(`POST ${CHECKIN}/ok`);
});

test("sharing stopped: said closed, once the server has stopped the live", async () => {
  fakeClock();
  const said = alerts();
  await out({
    [`DELETE /me/live-shares/${SHARE}`]: [
      "offline",
      "offline",
      "offline",
      { status: 204 },
    ],
  });
  await stopLiveShare();
  await settle();
  expect(checkinShown()).toBeNull();
  // The server may still warn: nothing is promised.
  expect(said.said()).toEqual([]);
  jest.advanceTimersByTime(CHECKIN_EVERY_MS);
  await settle();
  expect(said.said()).toEqual([CLOSED]);
});

test("sharing stopped after the warning asks to tell the contacts", async () => {
  const said = alerts();
  await out({ [`GET ${CHECKIN}`]: { status: 200, body: ALERTED } });
  await stopLiveShare();
  await settle();
  expect(said.said()).toEqual([TELL]);
});

test("the live gone while the check-in was being turned on: said closed", async () => {
  const said = alerts();
  const { api } = world();
  await startLiveShare(api, "running", null, { link: false });
  await settle();
  const arming = armCheckin(api, SHARE, { backByMs: 0, contacts: ["a"] });
  // The Live map refused it, and the app took it back (useLiveMapAtStart).
  await stopLiveShare();
  await arming;
  await settle();
  expect(checkinShown()).toBeNull();
  expect(said.said()).toEqual([CLOSED]);
});

test("over on the server while the live goes on: closed elsewhere, nothing said", async () => {
  const said = alerts();
  await out({ [`GET ${CHECKIN}`]: { status: 200, body: ENDED } });
  await refreshCheckin();
  expect(checkinShown()).toBeNull();
  expect(said.said()).toEqual([]);
});

test("a check-in no longer there is watched no more", async () => {
  const { api } = await out({ [`GET ${CHECKIN}`]: { status: 404 } });
  await refreshCheckin();
  expect(checkinShown()).toBeNull();
  expect((await watchCheckin(api, SHARE)).kind).toBe("bad_answer");
});
