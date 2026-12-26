import contactsPage from "@shaperoute/shared-types/fixtures/safety-contacts.json";
import open from "@shaperoute/shared-types/fixtures/safety-checkin-open.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Platform, Share } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { checkinShown, resetCheckin } from "../safetyCheckin/checkinStore";
import { SAFETY_CHECKIN_ON } from "../safetyCheckin/safetyCheckinOn";
import {
  alerts,
  type Answer,
  API,
  ARMED,
  bodyOf,
  sent,
  server,
  settle,
  SHARE,
} from "../safetyCheckin/testing";
import { FollowsContext } from "../social/followsDoor";
import { LiveShareButton, type Trackless } from "./LiveShareButton";
import { liveShareStatus, resetLiveShare, startLiveShare } from "./liveShareStore";

// The safety check-in in the sheet of «Share live» (TASK-597 part C2).

jest.mock("expo-notifications", () =>
  jest.requireActual("../../__mocks__/expo-notifications"),
);
type Phone = typeof import("../../__mocks__/expo-notifications");
const { phone, resetPhone } = jest.requireMock<Phone>("expo-notifications");

const START = "POST /me/live-shares";
const ARM = `PUT /me/live-shares/${SHARE}/checkin`;
const MADE = {
  status: 201,
  body: {
    id: SHARE,
    url: "https://getmuw.app/live/#x",
    expires_at: "2026-12-09T07:00:00Z",
  },
};
const [MEMBER] = contactsPage.contacts;

async function show(
  routes: Record<string, Answer | Answer[]> = {},
  safetyOn = true,
  trackless?: Trackless,
) {
  const fetchFn = server({
    [START]: MADE,
    [ARM]: { status: 200, body: ARMED },
    [`POST /me/live-shares/${SHARE}/updates`]: {
      status: 200,
      body: { id: SHARE, status: "live", expires_at: "2026-12-09T07:00:00Z" },
    },
    "GET /me/safety-contacts": { status: 200, body: { contacts: [MEMBER] } },
    ...routes,
  });
  const signedIn = session as Session;
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <FollowsContext.Provider
        value={{
          apiUrl: API,
          account: {
            state: {
              status: "signedIn",
              session: {
                ...signedIn,
                user: { ...signedIn.user, notifications: { email: false, push: true } },
              },
            },
            sessionEnded: jest.fn(),
          },
          openProfile: jest.fn(),
        }}
      >
        <LiveShareButton
          canStart
          trackless={trackless}
          safetyOn={safetyOn}
          fetchFn={fetchFn as unknown as typeof fetch}
          apiKey={null}
        />
      </FollowsContext.Provider>
    </SafeAreaProvider>,
  );
  await fireEvent.press(screen.getByTestId("live-share"));
  return fetchFn;
}

/** The switch of the check-in on, its contacts read. */
async function turnOn() {
  await fireEvent(screen.getByTestId("checkin-switch"), "valueChange", true);
  await settle();
}

const realOS = Platform.OS;

beforeEach(() => {
  resetPhone();
  phone.permission = "granted";
  // There the phone's share sheet opens as ours is down.
  Platform.OS = "android";
  resetLiveShare();
  resetCheckin();
});

afterEach(() => {
  resetCheckin();
  resetLiveShare();
  Platform.OS = realOS;
  jest.restoreAllMocks();
});

test("switched off in the app, the sheet has no check-in", async () => {
  await show({}, SAFETY_CHECKIN_ON);
  expect(screen.queryByTestId("checkin-section")).toBeNull();
});

test("a workout without a map has none either", async () => {
  await show({}, true, { activity: "gym" });
  expect(screen.queryByTestId("checkin-section")).toBeNull();
});

test("off until turned on: the live starts without one", async () => {
  const fetchFn = await show();
  await fireEvent.press(screen.getByTestId("live-share-confirm"));
  await settle();
  expect(liveShareStatus().kind).toBe("sharing");
  expect(sent(fetchFn)).not.toContain(ARM);
});

test("turned on, it is armed on the live just made, before the sheet goes", async () => {
  const fetchFn = await show();
  await turnOn();
  await fireEvent.press(screen.getByTestId("live-share-confirm"));
  await settle();
  const all = sent(fetchFn);
  expect(all.indexOf(ARM)).toBeGreaterThan(all.indexOf(START));
  expect(checkinShown()?.shareId).toBe(SHARE);
  expect(screen.getByTestId("checkin-line")).toHaveTextContent(
    /^Check-in on · back by/,
  );
});

test("turned on without a contact, nothing starts", async () => {
  const fetchFn = await show({
    "GET /me/safety-contacts": { status: 200, body: { contacts: [] } },
  });
  await turnOn();
  await fireEvent.press(screen.getByTestId("live-share-confirm"));
  await settle();
  expect(sent(fetchFn)).not.toContain(START);
});

test("not armed: said before the phone's share sheet, and tried again", async () => {
  const said = alerts();
  const share = jest
    .spyOn(Share, "share")
    .mockResolvedValue({ action: "sharedAction" });
  await show({ [ARM]: [{ status: 503 }, { status: 200, body: ARMED }] });
  await turnOn();
  await fireEvent.press(screen.getByTestId("live-share-confirm"));
  await settle();
  // The sheet's spring has played to its end.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
  });
  await settle();
  expect(said.said()).toEqual(["Couldn't turn on the check-in. Try again."]);
  expect(share).not.toHaveBeenCalled();
  await said.press("Try again");
  expect(checkinShown()?.shareId).toBe(SHARE);
  expect(share).toHaveBeenCalledTimes(1);
});

test("an old check-in still open is asked about first, with the sheet up", async () => {
  const said = alerts();
  const fetchFn = await show({ [START]: { status: 409, body: open } });
  await fireEvent.press(screen.getByTestId("live-share-confirm"));
  await settle();
  expect(said.said()[0]).toMatch(/^A safety check-in is still open/);
  await said.press("Not now");
  expect(sent(fetchFn).filter((one) => one === START)).toHaveLength(1);
  expect(screen.getByText("Share this activity live")).toBeOnTheScreen();
  expect(screen.queryByText("Couldn't create the link. Try again.")).toBeNull();
});

test("a live of one's own started with the sheet up is the one shared, check-in and all", async () => {
  const share = jest
    .spyOn(Share, "share")
    .mockResolvedValue({ action: "sharedAction" });
  const on = { id: SHARE, url: null, expires_at: "2026-12-09T07:00:00Z" };
  const fetchFn = await show({
    [START]: { status: 201, body: on },
    [`PATCH /me/live-shares/${SHARE}`]: {
      status: 200,
      body: { ...on, status: "live" },
    },
    [`POST /me/live-shares/${SHARE}/link`]: MADE,
  });
  await turnOn();
  await act(async () => {
    await startLiveShare(
      {
        baseUrl: API,
        token: "tok",
        fetchFn: fetchFn as unknown as typeof fetch,
        key: null,
      },
      "running",
      null,
      { link: false },
    );
  });
  await fireEvent.press(screen.getByTestId("live-share-confirm"));
  await settle();
  // No second live: this one, with the heart rate as the sheet says.
  expect(sent(fetchFn).filter((one) => one === START)).toHaveLength(1);
  expect(bodyOf(fetchFn, `PATCH /me/live-shares/${SHARE}`)).toEqual({
    heart_visible: false,
  });
  expect(checkinShown()?.shareId).toBe(SHARE);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
  });
  expect(share).toHaveBeenCalledTimes(1);
});

test("switched off, a live that started with the sheet up is left as it is", async () => {
  const on = { id: SHARE, url: null, expires_at: "2026-12-09T07:00:00Z" };
  const fetchFn = await show({ [START]: { status: 201, body: on } }, SAFETY_CHECKIN_ON);
  await act(async () => {
    await startLiveShare(
      {
        baseUrl: API,
        token: "tok",
        fetchFn: fetchFn as unknown as typeof fetch,
        key: null,
      },
      "running",
      null,
      { link: false },
    );
  });
  const before = sent(fetchFn).length;
  await fireEvent.press(screen.getByTestId("live-share-confirm"));
  await settle();
  expect(sent(fetchFn)).toHaveLength(before);
});
