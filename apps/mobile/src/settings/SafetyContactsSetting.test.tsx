import contacts from "@shaperoute/shared-types/fixtures/safety-contacts.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import {
  closeSafetyContacts,
  openSafetyContacts,
  safetyContactsAsked,
} from "../safetyCheckin/safetyDoor";
import { FollowsContext } from "../social/followsDoor";
import { SafetyContactsSetting } from "./SafetyContactsSetting";

// «Safety contacts» in «Settings» (TASK-597 part C1): not there while
// SAFETY_CHECKIN_ON is off, and a request touched opens its page.

// The page's own edges: the window's, which jest does not have.
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  initialWindowMetrics: {
    frame: { x: 0, y: 0, width: 390, height: 844 },
    insets: { top: 0, left: 0, right: 0, bottom: 0 },
  },
}));

afterEach(async () => {
  await act(async () => closeSafetyContacts());
});

function server() {
  return jest.fn(async (url: string, _init?: RequestInit) =>
    Response.json(
      url.endsWith("/me/safety-contacts") ? contacts : { requests: [], accepted: [] },
    ),
  );
}

async function show(fetchFn: jest.Mock, enabled?: boolean, signedIn = true) {
  await render(
    <FollowsContext.Provider
      value={{
        apiUrl: "http://api",
        account: {
          state: signedIn
            ? { status: "signedIn", session: session as Session }
            : { status: "signedOut", notice: null },
          sessionEnded: jest.fn(),
        },
        openProfile: jest.fn(),
      }}
    >
      <SafetyContactsSetting
        enabled={enabled}
        fetchFn={fetchFn as unknown as typeof fetch}
        apiKey={null}
      />
    </FollowsContext.Provider>,
  );
}

test("switched off, as now, there is no row and nothing is asked", async () => {
  const fetchFn = server();
  await show(fetchFn);
  await act(async () => openSafetyContacts());
  expect(screen.queryByText("Safety contacts")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("without an account there is no row", async () => {
  await show(server(), true, false);
  expect(screen.queryByText("Safety contacts")).toBeNull();
});

test("the row opens the page, which asks the API only then", async () => {
  const fetchFn = server();
  await show(fetchFn, true);
  expect(fetchFn).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId("safety-contacts-setting"));
  expect(await screen.findByText("marco_runs")).toBeOnTheScreen();
});

test("a request touched opens the page; closed, it is no longer asked", async () => {
  await show(server(), true);
  await act(async () => openSafetyContacts());
  expect(await screen.findByText("marco_runs")).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText("Back"));
  await waitFor(() => expect(screen.queryByText("marco_runs")).toBeNull());
  expect(safetyContactsAsked()).toBe(false);
});
