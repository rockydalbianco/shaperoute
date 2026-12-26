import contactsPage from "@shaperoute/shared-types/fixtures/safety-contacts.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AccountState } from "../account/useAccount";
import { resetLiveShare, startLiveShare } from "../liveShare/liveShareStore";
import { FollowsContext } from "../social/followsDoor";
import { timeOfDay } from "../units/timeOfDay";
import { CheckinDuringPlay, CheckinLine } from "./CheckinLine";
import {
  firstBackBy,
  firstDraft,
  isIncomplete,
  latestBackBy,
  movedBackBy,
} from "./CheckinSection";
import { checkinShown, resetCheckin, watchCheckin } from "./checkinStore";
import {
  alerts,
  ALERTED,
  type Answer,
  API,
  ARMED,
  ASKING,
  bodyOf,
  sent,
  server,
  settle,
  SHARE,
} from "./testing";

// The safety check-in under «Sharing live» (TASK-597 part C2): its choices,
// and what can be said once it is on.

jest.mock("expo-notifications", () =>
  jest.requireActual("../../__mocks__/expo-notifications"),
);
type Phone = typeof import("../../__mocks__/expo-notifications");
const { phone, resetPhone } = jest.requireMock<Phone>("expo-notifications");

const CHECKIN = `/me/live-shares/${SHARE}/checkin`;
const [MEMBER, ADDRESS, STOPPED, WAITING] = contactsPage.contacts;
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function world(routes: Record<string, Answer | Answer[]>) {
  const fetchFn = server({
    "GET /me/safety-contacts": { status: 200, body: contactsPage },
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

function signedIn(push: boolean): AccountState {
  const one = session as Session;
  return {
    status: "signedIn",
    session: {
      ...one,
      user: { ...one.user, notifications: { email: false, push } },
    },
  };
}

async function show(
  { api }: ReturnType<typeof world>,
  shareId: string | null = SHARE,
  push = true,
) {
  const changeNotifications = jest.fn(async () => null);
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <FollowsContext.Provider
        value={{
          apiUrl: API,
          account: {
            state: signedIn(push),
            sessionEnded: jest.fn(),
            changeNotifications,
          },
          openProfile: jest.fn(),
        }}
      >
        <CheckinLine api={api} shareId={shareId} />
      </FollowsContext.Provider>
    </SafeAreaProvider>,
  );
  await settle();
  return { changeNotifications };
}

beforeEach(() => {
  resetPhone();
  phone.permission = "granted";
  resetCheckin();
});

afterEach(() => {
  resetCheckin();
  resetLiveShare();
  jest.restoreAllMocks();
});

test("«Back by» is two hours away on a quarter, and stays within the live", () => {
  const now = Date.parse("2026-12-08T15:07:00Z");
  const first = firstBackBy(now);
  expect(new Date(first).toISOString()).toBe("2026-12-08T17:15:00.000Z");
  expect(movedBackBy(first, 1, now) - first).toBe(15 * 60_000);
  const soon = now + 20 * 60_000;
  expect(movedBackBy(soon, -1, now)).toBe(soon);
  const late = now + 24 * 3_600_000 - 20 * 60_000;
  expect(movedBackBy(late, 1, now)).toBe(late);
});

test("no live and no check-in: nothing", async () => {
  await show(world({}), null);
  expect(screen.queryByTestId("checkin-line")).toBeNull();
});

test("on a live already on, a contact chosen turns it on", async () => {
  const live = { id: SHARE, url: null, expires_at: "2026-12-09T15:00:00Z" };
  const made = world({
    "POST /me/live-shares": { status: 201, body: live },
    [`POST /me/live-shares/${SHARE}/updates`]: {
      status: 200,
      body: { ...live, status: "live" },
    },
    [`PUT ${CHECKIN}`]: { status: 200, body: ARMED },
  });
  await startLiveShare(made.api, "running", null, { link: false });
  await show(made);
  await fireEvent.press(screen.getByText("Safety check-in"));
  await settle();
  // Two said yes: which one is the person's choice, and nothing goes before.
  await fireEvent.press(screen.getByTestId("checkin-arm"));
  expect(sent(made.fetchFn)).not.toContain(`PUT ${CHECKIN}`);
  await fireEvent.press(screen.getByTestId(`checkin-contact-${ADDRESS.id}`));
  // Not one who has not said yes, nor one who stopped the emails.
  await fireEvent.press(screen.getByTestId(`checkin-contact-${WAITING.id}`));
  await fireEvent.press(screen.getByTestId(`checkin-contact-${STOPPED.id}`));
  await fireEvent.press(screen.getByTestId("checkin-arm"));
  await settle();
  expect(bodyOf(made.fetchFn, `PUT ${CHECKIN}`)).toMatchObject({
    contacts: [ADDRESS.id],
  });
  expect(checkinShown()?.checkin).toEqual(ARMED);
  expect(
    screen.getByText(`Check-in on · back by ${timeOfDay(Date.parse(ARMED.back_by))}`),
  ).toBeOnTheScreen();
});

test("the only contact who said yes is chosen; not turned on, it says so", async () => {
  await show(
    world({
      "GET /me/safety-contacts": { status: 200, body: { contacts: [MEMBER, WAITING] } },
      [`PUT ${CHECKIN}`]: { status: 503 },
    }),
  );
  await fireEvent.press(screen.getByText("Safety check-in"));
  await settle();
  await fireEvent.press(screen.getByTestId("checkin-arm"));
  await settle();
  expect(
    screen.getByText("Couldn't turn on the check-in. Try again."),
  ).toBeOnTheScreen();
  expect(checkinShown()).toBeNull();
});

test("nobody said yes yet: it says when they can be chosen", async () => {
  await show(
    world({
      "GET /me/safety-contacts": { status: 200, body: { contacts: [WAITING] } },
    }),
  );
  await fireEvent.press(screen.getByText("Safety check-in"));
  await settle();
  expect(
    screen.getByText("You can choose a contact once they say yes."),
  ).toBeOnTheScreen();
});

test("without notifications it says why, and turns them on", async () => {
  const { changeNotifications } = await show(world({}), SHARE, false);
  await fireEvent.press(screen.getByText("Safety check-in"));
  await settle();
  expect(
    screen.getByText(
      "Turn on notifications: we ask «Are you OK?» before we warn your contacts.",
    ),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("checkin-push-on"));
  await settle();
  expect(changeNotifications).toHaveBeenCalledWith({ push: true });
});

test("a check-in is ready with a contact and the notifications", () => {
  const draft = { on: true, backByMs: 0, contacts: ["a"], pushOn: true };
  expect(isIncomplete(draft)).toBe(false);
  expect(isIncomplete({ ...draft, contacts: [] })).toBe(true);
  expect(isIncomplete({ ...draft, pushOn: null })).toBe(true);
  expect(isIncomplete({ ...draft, on: false, contacts: [] })).toBe(false);
});

test("on: a touch opens «I've arrived» and «+30 min»", async () => {
  const made = world({
    [`GET ${CHECKIN}`]: { status: 200, body: ARMED },
    [`POST ${CHECKIN}/ok`]: { status: 200, body: ARMED },
    [`DELETE ${CHECKIN}`]: { status: 204 },
  });
  await watchCheckin(made.api, SHARE);
  await show(made);
  expect(screen.queryByTestId("checkin-line-ok")).toBeNull();
  await fireEvent.press(screen.getByTestId("checkin-line"));
  await fireEvent.press(screen.getByTestId("checkin-more"));
  await settle();
  expect(bodyOf(made.fetchFn, `POST ${CHECKIN}/ok`)).toEqual({ extend_min: 30 });
  await fireEvent.press(screen.getByTestId("checkin-line"));
  await fireEvent.press(screen.getByTestId("checkin-arrived"));
  await settle();
  expect(sent(made.fetchFn).at(-1)).toBe(`DELETE ${CHECKIN}`);
  expect(screen.getByTestId("checkin-line")).toHaveTextContent("Safety check-in");
});

test("asked «Are you OK?», «I'm OK» is right there", async () => {
  const made = world({
    [`GET ${CHECKIN}`]: { status: 200, body: ASKING },
    [`POST ${CHECKIN}/ok`]: { status: 200, body: ARMED },
  });
  await watchCheckin(made.api, SHARE);
  await show(made);
  await fireEvent.press(screen.getByTestId("checkin-line-ok"));
  await settle();
  expect(bodyOf(made.fetchFn, `POST ${CHECKIN}/ok`)).toEqual({});
  expect(screen.queryByTestId("checkin-line-ok")).toBeNull();
});

test("warned: who was reached and who not yet, also once the live is over", async () => {
  const [first, second] = ALERTED.contacts;
  const made = world({
    [`GET ${CHECKIN}`]: {
      status: 200,
      body: { ...ALERTED, contacts: [{ ...first, told: true }, second] },
    },
  });
  await watchCheckin(made.api, SHARE);
  await show(made, null);
  await fireEvent.press(screen.getByTestId("checkin-line"));
  expect(screen.getAllByText("Warning sent")).toHaveLength(1);
  expect(screen.getAllByText("Warning not sent yet: we keep trying")).toHaveLength(1);
});

test("«I'm OK» that does not go is not taken for said", async () => {
  const said = alerts();
  const made = world({
    [`GET ${CHECKIN}`]: { status: 200, body: ALERTED },
    [`POST ${CHECKIN}/ok`]: "offline",
  });
  await watchCheckin(made.api, SHARE);
  await show(made);
  await fireEvent.press(screen.getByTestId("checkin-line-ok"));
  await settle();
  expect(said.said()[0]).toMatch(/^No connection/);
  expect(checkinShown()?.checkin.state).toBe("alerted");
});

test("on, another contact is chosen: those it has stay, and so does the time", async () => {
  // marco is no longer a contact; anna still is, and carla said yes.
  const carla = { ...ADDRESS, id: "c", email: "carla@example.com" };
  const left = { ...ARMED.contacts[0], state: "left" as const };
  const made = world({
    "GET /me/safety-contacts": {
      status: 200,
      body: { contacts: [{ ...MEMBER, state: "left" }, ADDRESS, carla] },
    },
    [`GET ${CHECKIN}`]: {
      status: 200,
      body: { ...ARMED, contacts: [left, ARMED.contacts[1]] },
    },
    [`PUT ${CHECKIN}`]: { status: 200, body: ARMED },
  });
  await watchCheckin(made.api, SHARE);
  await show(made);
  await fireEvent.press(screen.getByTestId("checkin-line"));
  expect(screen.getByText("No longer your contact")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("checkin-change"));
  await settle();
  await fireEvent.press(screen.getByTestId("checkin-contact-c"));
  await fireEvent.press(screen.getByTestId("checkin-arm"));
  await settle();
  expect(bodyOf(made.fetchFn, `PUT ${CHECKIN}`)).toMatchObject({
    back_by: new Date(ARMED.back_by).toISOString(),
    contacts: [ADDRESS.id, "c"],
  });
});

test("asked «Are you OK?», the answer comes before any change", async () => {
  const made = world({ [`GET ${CHECKIN}`]: { status: 200, body: ASKING } });
  await watchCheckin(made.api, SHARE);
  await show(made);
  await fireEvent.press(screen.getByTestId("checkin-line"));
  expect(screen.getByTestId("checkin-ok")).toBeOnTheScreen();
  expect(screen.queryByTestId("checkin-change")).toBeNull();
});

test("«Back by» stops before a live already on ends", () => {
  const now = Date.parse("2026-12-08T15:00:00Z");
  const ends = now + 3 * 3_600_000;
  const last = ends - 10 * 60_000;
  expect(latestBackBy(now, ends)).toBe(last);
  expect(movedBackBy(last - 5 * 60_000, 1, now, ends)).toBe(last - 5 * 60_000);
  expect(firstDraft(true, now, now + 3_600_000).backByMs).toBe(now + 50 * 60_000);
});

test("in a match on its own screen, the line is there while it is played", async () => {
  const made = world({ [`GET ${CHECKIN}`]: { status: 200, body: ASKING } });
  const door = (safetyOn: boolean) => (
    <SafeAreaProvider initialMetrics={metrics}>
      <FollowsContext.Provider
        value={{
          apiUrl: API,
          account: { state: signedIn(true), sessionEnded: jest.fn() },
          openProfile: jest.fn(),
        }}
      >
        <CheckinDuringPlay safetyOn={safetyOn} />
      </FollowsContext.Provider>
    </SafeAreaProvider>
  );
  const { rerender } = await render(door(true));
  expect(screen.queryByTestId("checkin-line")).toBeNull();
  await act(async () => void (await watchCheckin(made.api, SHARE)));
  expect(screen.getByTestId("checkin-line-ok")).toBeOnTheScreen();
  await rerender(door(false));
  expect(screen.queryByTestId("checkin-line")).toBeNull();
});
