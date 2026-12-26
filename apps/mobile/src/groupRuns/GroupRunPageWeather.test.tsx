/**
 * The weather at the meeting point on the page of an outing (TASK-616 part
 * B, ADR-0477): with the switch on, the card under the time and the meeting
 * point, in the 48 hours before the start. With the switch off the page
 * asks nothing new (GroupRunPage.test.tsx stays as it was).
 */
import outing from "@shaperoute/shared-types/fixtures/group-outing.json";
import answer from "@shaperoute/shared-types/fixtures/outing-weather.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { GroupOutingDetail, Session } from "@shaperoute/shared-types";
import { act, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AccountState } from "../account/useAccount";
import { FollowsContext } from "../social/followsDoor";
import { closeGroupRunPage } from "./groupRunDoor";
import { GroupRunPage } from "./GroupRunPage";

const mockOn = { value: true };
jest.mock("./weather/outingWeatherOn", () => ({
  get OUTING_WEATHER_ON() {
    return mockOn.value;
  },
}));

const HOUR = 60 * 60 * 1000;

/** The fixture's outing, starting `hours` from now. */
function outingIn(hours: number): GroupOutingDetail {
  return {
    ...(outing as unknown as GroupOutingDetail),
    starts_at: new Date(Date.now() + hours * HOUR).toISOString(),
  };
}

/** The outing at its address, its weather at its own. */
function api(run: GroupOutingDetail) {
  return jest.fn(async (url: string, _init?: RequestInit) =>
    url.endsWith("/weather")
      ? Response.json(answer, { status: 200 })
      : Response.json(run, { status: 200 }),
  );
}

const weatherCalls = (fetchFn: jest.Mock) =>
  fetchFn.mock.calls.filter(([url]) => String(url).endsWith("/weather"));

async function shown(run: GroupOutingDetail, fetchFn: jest.Mock) {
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
        <GroupRunPage
          groupRunId={run.id}
          onBack={closeGroupRunPage}
          fetchFn={fetchFn as unknown as typeof fetch}
          apiKey={null}
        />
      </FollowsContext.Provider>
    </SafeAreaProvider>,
  );
  expect(await screen.findByText(run.title)).toBeTruthy();
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(() => {
  mockOn.value = true;
});
afterEach(closeGroupRunPage);

test("off, the page does not ask for the weather", async () => {
  mockOn.value = false;
  const run = outingIn(3);
  const fetchFn = api(run);
  await shown(run, fetchFn);
  expect(screen.queryByTestId("outing-weather")).toBeNull();
  expect(screen.queryByTestId("outing-weather-early")).toBeNull();
  expect(weatherCalls(fetchFn)).toHaveLength(0);
});

test("on, in the 48 hours, the card is under the time, before the organiser", async () => {
  const run = outingIn(3);
  const fetchFn = api(run);
  await shown(run, fetchFn);
  expect(await screen.findByTestId("outing-weather")).toBeTruthy();
  const page = JSON.stringify(screen.toJSON());
  expect(page.indexOf(run.title)).toBeLessThan(
    page.indexOf("Weather at the meeting point"),
  );
  expect(page.indexOf("Weather at the meeting point")).toBeLessThan(
    page.indexOf("Organiser"),
  );
  expect(weatherCalls(fetchFn)).toHaveLength(1);
  expect(weatherCalls(fetchFn)[0][0]).toBe(`http://api/group-runs/${run.id}/weather`);
});

test("on, more than 48 hours before, the line says it comes", async () => {
  const run = outingIn(72);
  const fetchFn = api(run);
  await shown(run, fetchFn);
  expect(screen.getByText("The forecast shows from 48 hours before.")).toBeTruthy();
  expect(weatherCalls(fetchFn)).toHaveLength(0);
});
