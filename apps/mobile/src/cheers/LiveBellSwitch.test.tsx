import bell from "@shaperoute/shared-types/fixtures/live-bell.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { answers, apiError } from "../account/testing";
import { isLiveBell, readLiveBell, turnLiveBell } from "./liveBellApi";
import { LIVE_BELL, LiveBellSwitch } from "./LiveBellSwitch";

// «Notify me when they go live» (TASK-592 part E3, ADR-0456; the user's
// choice 9): on the profile of somebody followed, off at first, person by
// person; not there while the Live map is off.

const URL = "http://api";
const TOKEN = (session as Session).token;
const ID = "3b9d2e10-7c4a-4f8e-a1d6-5e2f9c0b7a44";

function api(fetchFn: jest.Mock) {
  return {
    baseUrl: URL,
    token: TOKEN,
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
}

async function show(fetchFn: jest.Mock, enabled = true) {
  const sessionEnded = jest.fn();
  await render(
    <LiveBellSwitch
      apiUrl={URL}
      token={TOKEN}
      publicId={ID}
      onSessionEnded={sessionEnded}
      enabled={enabled}
      fetchFn={fetchFn as unknown as typeof fetch}
      apiKey={null}
    />,
  );
  return sessionEnded;
}

function checked(): boolean {
  return screen.getByRole("switch", { name: "Notify me when they go live" }).props
    .accessibilityState.checked;
}

test("the approved words and the API's example", async () => {
  expect(LIVE_BELL).toBe("Notify me when they go live");
  expect(isLiveBell(bell)).toBe(true);
  expect(isLiveBell({ on: "yes" })).toBe(false);
  const fetchFn = answers(
    { status: 200, body: bell },
    { status: 204 },
    { status: 204 },
  );
  expect(await readLiveBell(api(fetchFn), ID)).toEqual({ kind: "ok", value: bell });
  expect(await turnLiveBell(api(fetchFn), ID, true)).toEqual({
    kind: "ok",
    value: null,
  });
  expect(await turnLiveBell(api(fetchFn), ID, false)).toEqual({
    kind: "ok",
    value: null,
  });
  expect(fetchFn.mock.calls.map(([url, init]) => `${init?.method} ${url}`)).toEqual([
    `GET ${URL}/users/${ID}/live-bell`,
    `PUT ${URL}/users/${ID}/live-bell`,
    `DELETE ${URL}/users/${ID}/live-bell`,
  ]);
  expect(fetchFn.mock.calls[0][1]).toMatchObject({
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
});

test("off at first; a tap turns it on, another off", async () => {
  const fetchFn = answers(
    { status: 200, body: { on: false } },
    { status: 204 },
    { status: 204 },
  );
  await show(fetchFn);
  await screen.findByRole("switch", { name: "Notify me when they go live" });
  expect(checked()).toBe(false);
  await act(async () => {
    fireEvent.press(screen.getByTestId("live-bell"));
  });
  await waitFor(() => expect(checked()).toBe(true));
  expect(fetchFn.mock.calls[1][1]?.method).toBe("PUT");
  await act(async () => {
    fireEvent.press(screen.getByTestId("live-bell"));
  });
  await waitFor(() => expect(checked()).toBe(false));
  expect(fetchFn.mock.calls[2][1]?.method).toBe("DELETE");
});

test("a bell the API did not keep stays as it was, and says why", async () => {
  const fetchFn = answers(
    { status: 200, body: { on: false } },
    { status: 422, body: apiError("validation_error", "Follow them first.") },
  );
  await show(fetchFn);
  await act(async () => {
    fireEvent.press(await screen.findByTestId("live-bell"));
  });
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(2));
  expect(checked()).toBe(false);
});

test("not there while the Live map is off, nor before the API answers", async () => {
  const off = answers();
  await show(off, false);
  expect(off).not.toHaveBeenCalled();
  expect(screen.queryByTestId("live-bell")).toBeNull();
  const old = answers({ status: 404, body: apiError("http_error", "Not Found") });
  await show(old);
  await waitFor(() => expect(old).toHaveBeenCalledTimes(1));
  expect(screen.queryByTestId("live-bell")).toBeNull();
});

test("a session that ended is told", async () => {
  const fetchFn = answers({
    status: 401,
    body: apiError("not_signed_in", "Sign in again."),
  });
  const sessionEnded = await show(fetchFn);
  await waitFor(() => expect(sessionEnded).toHaveBeenCalledWith(TOKEN));
});
