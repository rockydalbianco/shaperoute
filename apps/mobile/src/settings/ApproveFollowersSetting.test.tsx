import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { answers, apiError } from "../account/testing";
import { isApproveFollowersSwitch } from "../api/approveFollowers";
import {
  APPROVE_FOLLOWERS,
  APPROVE_FOLLOWERS_NOTE,
  ApproveFollowersSetting,
} from "./ApproveFollowersSetting";

// «Approve followers» in «Settings» (TASK-459 part B, ADR-0370): off from
// the start, kept by the API, with what it does written under it.

const URL = "http://api";
const TOKEN = (session as Session).token;
const NAME = "Approve followers";
const NOTE =
  "Off: anyone can follow you at once and see your «Followers» posts. On: you accept each request.";

async function show(fetchFn: jest.Mock, baseUrl: string | null = URL) {
  const sessionEnded = jest.fn();
  await render(
    <ApproveFollowersSetting
      account={{
        state: { status: "signedIn", session: session as Session },
        sessionEnded,
      }}
      api={{ baseUrl, fetchFn, key: null }}
    />,
  );
  return sessionEnded;
}

function calls(fetchFn: jest.Mock) {
  return fetchFn.mock.calls.map(([url, init]) => [url, init.method]);
}

function checked() {
  return screen.getByRole("switch").props.accessibilityState.checked;
}

test("the switch with its approved words, off as the API keeps it", async () => {
  const fetchFn: jest.Mock = answers({
    status: 200,
    body: { approve_followers: false },
  });
  await show(fetchFn);
  const row = await screen.findByRole("switch", { name: NAME });
  expect(row.props.accessibilityState).toMatchObject({ checked: false });
  expect(row.props.accessibilityHint).toBe(NOTE);
  expect(screen.getByText(NAME)).toBeOnTheScreen();
  expect(screen.getByText(NOTE)).toBeOnTheScreen();
  expect([APPROVE_FOLLOWERS, APPROVE_FOLLOWERS_NOTE]).toEqual([NAME, NOTE]);
  expect(calls(fetchFn)).toEqual([[`${URL}/me/approve-followers`, "GET"]]);
  expect(fetchFn.mock.calls[0][1]).toMatchObject({
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
});

test("a touch turns it on, then off again, with the API's answer", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { approve_followers: false } },
    { status: 200, body: { approve_followers: true } },
    { status: 200, body: { approve_followers: false } },
  );
  await show(fetchFn);
  await fireEvent.press(await screen.findByRole("switch"));
  await waitFor(() => expect(checked()).toBe(true));
  await fireEvent.press(screen.getByRole("switch"));
  await waitFor(() => expect(checked()).toBe(false));
  expect(calls(fetchFn)).toEqual([
    [`${URL}/me/approve-followers`, "GET"],
    [`${URL}/me/approve-followers`, "PUT"],
    [`${URL}/me/approve-followers`, "PUT"],
  ]);
  expect(fetchFn.mock.calls.slice(1).map(([, init]) => JSON.parse(init.body))).toEqual([
    { approve_followers: true },
    { approve_followers: false },
  ]);
});

test("a change that does not arrive says why and keeps the switch as it was", async () => {
  await show(
    answers(
      { status: 200, body: { approve_followers: true } },
      new TypeError("offline"),
    ),
  );
  await fireEvent.press(await screen.findByRole("switch"));
  expect(await screen.findByText(/^No connection\./)).toBeOnTheScreen();
  expect(checked()).toBe(true);
});

test("an API older than the switch, or none, has no row and no note", async () => {
  const fetchFn: jest.Mock = answers({ status: 404, body: { detail: "Not Found" } });
  await show(fetchFn);
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole("switch")).toBeNull();
  expect(screen.queryByText(NOTE)).toBeNull();
  const none = answers();
  await show(none, null);
  expect(none).not.toHaveBeenCalled();
  expect(screen.queryByRole("switch")).toBeNull();
});

test("an ended session is said to the account", async () => {
  const sessionEnded = await show(
    answers({ status: 401, body: apiError("session_expired") }),
  );
  await waitFor(() => expect(sessionEnded).toHaveBeenCalledWith(TOKEN));
  expect(screen.queryByRole("switch")).toBeNull();
});

test("an answer that is not the switch is not taken for one", () => {
  expect(isApproveFollowersSwitch({ approve_followers: false })).toBe(true);
  expect(isApproveFollowersSwitch({ approve_followers: "yes" })).toBe(false);
  expect(isApproveFollowersSwitch({ post_links: true })).toBe(false);
  expect(isApproveFollowersSwitch(null)).toBe(false);
});
