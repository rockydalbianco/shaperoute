/**
 * Car rides on the page of an outing of a group (TASK-626 part B,
 * ADR-0478): with the switch on, «Rides» under «I'm going» for who goes;
 * «Open group chat» opens the group's chat in place of the page. With the
 * switch off the page asks nothing new (GroupRunPage.test.tsx stays as it
 * was).
 */
import outing from "@shaperoute/shared-types/fixtures/group-outing.json";
import rides from "@shaperoute/shared-types/fixtures/group-run-rides.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { GroupOutingDetail, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AccountState } from "../account/useAccount";
import { openGroupChat } from "../groups/groupDoor";
import { FollowsContext } from "../social/followsDoor";
import { closeGroupRunPage, openGroupRunPage, useAskedGroupRun } from "./groupRunDoor";
import { GroupRunPage } from "./GroupRunPage";

const mockOn = { value: true };
jest.mock("./rides/ridesOn", () => ({
  get GROUP_RIDES_ON() {
    return mockOn.value;
  },
}));

jest.mock("../groups/groupDoor", () => ({
  ...jest.requireActual("../groups/groupDoor"),
  openGroupChat: jest.fn(),
}));

const RUN = outing as unknown as GroupOutingDetail;

/** The outing at its address, its rides at their own. */
function api() {
  return jest.fn(async (url: string, _init?: RequestInit) =>
    url.endsWith("/rides")
      ? Response.json(rides, { status: 200 })
      : Response.json(RUN, { status: 200 }),
  );
}

/** Which outing the app asks for, shown for the test to read. */
function Asked() {
  const asked = useAskedGroupRun();
  return <Text testID="asked">{asked === null ? "none" : asked.id}</Text>;
}

async function shown(fetchFn: jest.Mock) {
  // The fixture's session is the outing's organiser: it goes.
  const state: AccountState = { status: "signedIn", session: session as Session };
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <FollowsContext.Provider
        value={{
          apiUrl: "http://api",
          account: { state, sessionEnded: () => {} },
          openProfile: jest.fn(),
        }}
      >
        <Asked />
        <GroupRunPage
          groupRunId={RUN.id}
          onBack={closeGroupRunPage}
          fetchFn={fetchFn as unknown as typeof fetch}
          apiKey={null}
        />
      </FollowsContext.Provider>
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  mockOn.value = true;
  jest.mocked(openGroupChat).mockClear();
});
afterEach(closeGroupRunPage);

test("off, the page does not ask for the rides", async () => {
  mockOn.value = false;
  const fetchFn = api();
  await shown(fetchFn);
  expect(await screen.findByText(RUN.title)).toBeTruthy();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(screen.queryByTestId("group-run-rides")).toBeNull();
  expect(fetchFn.mock.calls.some(([url]) => url.endsWith("/rides"))).toBe(false);
});

test("on, who goes sees the rides under the outing's buttons", async () => {
  const fetchFn = api();
  await shown(fetchFn);
  expect(
    await screen.findByText("2 drivers · 3 seats · 1 looking for a ride"),
  ).toBeTruthy();
  const page = JSON.stringify(screen.toJSON());
  expect(page.indexOf("Start")).toBeLessThan(page.indexOf("Rides"));
  expect(
    fetchFn.mock.calls.filter(([url]) => url.endsWith(`/group-runs/${RUN.id}/rides`)),
  ).toHaveLength(1);
});

test("«Open group chat» opens the group's chat in place of the outing", async () => {
  openGroupRunPage(RUN.id);
  const fetchFn = api();
  await shown(fetchFn);
  expect(screen.getByTestId("asked").props.children).toBe(RUN.id);
  await fireEvent.press(await screen.findByTestId("rides-open-chat"));
  expect(openGroupChat).toHaveBeenCalledWith(RUN.group_id);
  expect(screen.getByTestId("asked").props.children).toBe("none");
});
