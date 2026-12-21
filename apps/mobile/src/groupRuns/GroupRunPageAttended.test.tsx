/**
 * «Who was there» on the page of an outing of a group (TASK-612 part B,
 * ADR-0476): with the switch on, «Was this the outing?» at the top for who
 * went and the section under who goes; a face opens the profile and the
 * post its page, over the outing's. With the switch off the page asks
 * nothing new (GroupRunPage.test.tsx stays as it was).
 */
import asking from "@shaperoute/shared-types/fixtures/group-run-attended-asking.json";
import attended from "@shaperoute/shared-types/fixtures/group-run-attended.json";
import outing from "@shaperoute/shared-types/fixtures/group-outing.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { GroupOutingDetail, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AccountState } from "../account/useAccount";
import { DrawingsContext, type DrawingsDoor } from "../social/drawingsDoor";
import { FollowsContext } from "../social/followsDoor";
import { closeGroupRunPage } from "./groupRunDoor";
import { GroupRunPage } from "./GroupRunPage";

const mockOn = { value: true };
jest.mock("./attended/attendedOn", () => ({
  get WHO_WAS_THERE_ON() {
    return mockOn.value;
  },
}));

jest.mock("../map/MapView", () => {
  const { View } = jest.requireActual("react-native");
  return { MapView: () => <View testID="map" /> };
});

const OVER = { ...outing, status: "over" } as unknown as GroupOutingDetail;

/** The outing at its address, «Who was there» at its own. */
function api(run: GroupOutingDetail, who: unknown) {
  const fetchFn = jest.fn(async (url: string, _init?: RequestInit) =>
    url.endsWith("/attended")
      ? Response.json(who, { status: 200 })
      : Response.json(run, { status: 200 }),
  );
  return fetchFn;
}

async function shown(
  fetchFn: jest.Mock,
  { openProfile = jest.fn(), openPost = jest.fn(), onBack = jest.fn() } = {},
) {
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
          openProfile,
        }}
      >
        <DrawingsContext.Provider value={{ open: openPost } as unknown as DrawingsDoor}>
          <GroupRunPage
            groupRunId={OVER.id}
            onBack={onBack}
            fetchFn={fetchFn as unknown as typeof fetch}
            apiKey={null}
          />
        </DrawingsContext.Provider>
      </FollowsContext.Provider>
    </SafeAreaProvider>,
  );
  return { openProfile, openPost, onBack };
}

beforeEach(() => {
  mockOn.value = true;
});
afterEach(closeGroupRunPage);

test("off, the page does not ask who was there", async () => {
  mockOn.value = false;
  const fetchFn = api(OVER, attended);
  await shown(fetchFn);
  expect(await screen.findByText(OVER.title)).toBeTruthy();
  expect(screen.queryByText("Who was there")).toBeNull();
  expect(fetchFn.mock.calls.some(([url]) => url.endsWith("/attended"))).toBe(false);
});

test("on, a member sees who was there; a face opens the profile, a post its page", async () => {
  const fetchFn = api(OVER, attended);
  const { openProfile, openPost, onBack } = await shown(fetchFn);
  expect(await screen.findByText("2 were there")).toBeTruthy();
  expect(screen.getByText("Who was there")).toBeTruthy();
  expect(screen.getByTestId("map")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("anna's profile"));
  expect(onBack).toHaveBeenCalled();
  expect(openProfile).toHaveBeenCalledWith(attended.people[0].person);
  await fireEvent.press(
    screen.getByTestId(`who-was-there-${attended.people[0].person.public_id}`),
  );
  expect(openPost).toHaveBeenCalledWith({ id: attended.people[0].post_id });
});

test("who went is asked «Was this the outing?» at the top of the page", async () => {
  // The fixture's member says «I'm going».
  const fetchFn = api(OVER, asking);
  await shown(fetchFn);
  expect(await screen.findByText("Was this the outing?")).toBeTruthy();
  const page = JSON.stringify(screen.toJSON());
  expect(page.indexOf("Was this the outing?")).toBeLessThan(
    page.indexOf("Who was there"),
  );
  // Above who goes, too: at the top of the page.
  expect(page.indexOf("Was this the outing?")).toBeLessThan(page.indexOf("Organiser"));
  expect(screen.queryByTestId("i-was-there")).toBeNull();
});
