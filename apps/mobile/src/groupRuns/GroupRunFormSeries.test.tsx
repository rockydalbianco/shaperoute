/**
 * «Repeats» in the form of a group's outing (TASK-610 part B2, the user's
 * choices D1, D2 and D6): for the admin and the co-admins only; «Never»
 * publishes as before, a rhythm sends the first date and the phone's time
 * zone to the series; «This and the next dates» changes the series; the
 * limits in the app's words. With the switch off, no «Repeats».
 */
import group from "@shaperoute/shared-types/fixtures/group.json";
import outing from "@shaperoute/shared-types/fixtures/group-outing.json";
import favorite from "@shaperoute/shared-types/fixtures/favorite-request.json";
import series from "@shaperoute/shared-types/fixtures/group-run-series.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { GroupDetail, GroupOutingDetail, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { AccountState } from "../account/useAccount";
import type { Keepable } from "../favorites/favoriteRoute";
import { FollowsContext } from "../social/followsDoor";
import { firstStart, withOffset } from "./dayTime";
import { GroupRunForm } from "./GroupRunForm";
import { phoneTimeZone } from "./groupSeries";

const mockOn = { value: true };
jest.mock("./groupSeriesOn", () => ({
  get GROUP_SERIES_ON() {
    return mockOn.value;
  },
}));
jest.mock("react-native-webview");
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return {
    ...actual,
    initialWindowMetrics: {
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 0, left: 0, right: 0, bottom: 0 },
    },
  };
});

afterEach(() => {
  mockOn.value = true;
});

const NOW = new Date(2026, 10, 21, 18, 7);
const ROUTE: Keepable = { id: "route-1", request: favorite as Keepable["request"] };
const GROUP = group as unknown as GroupDetail;
const DATE = {
  ...outing,
  series_id: series.id,
  series_n: 1,
  series_every_weeks: 1,
} as unknown as GroupOutingDetail;

/** «/me/groups» with none of mine, everything else with `body`. */
function answering(status: number, body: unknown) {
  return jest.fn(async (url: string, _init?: RequestInit) =>
    url.endsWith("/me/groups")
      ? Response.json({ groups: [] }, { status: 200 })
      : Response.json(body, { status }),
  );
}

function sent(fetchFn: jest.Mock): [string, RequestInit | undefined] {
  return fetchFn.mock.calls.find(
    ([, init]: [string, RequestInit | undefined]) =>
      init?.method === "POST" || init?.method === "PUT",
  ) as [string, RequestInit | undefined];
}

async function shown(
  mode: Parameters<typeof GroupRunForm>[0]["mode"],
  fetchFn: jest.Mock,
  onDone = jest.fn(),
) {
  const state: AccountState = { status: "signedIn", session: session as Session };
  await render(
    <FollowsContext.Provider
      value={{
        apiUrl: "http://api",
        account: { state, sessionEnded: () => {} },
        openProfile: () => {},
      }}
    >
      <GroupRunForm
        mode={mode}
        onClose={() => {}}
        onDone={onDone}
        now={() => NOW}
        fetchFn={fetchFn as unknown as typeof fetch}
        apiKey={null}
      />
    </FollowsContext.Provider>,
  );
  return onDone;
}

test("an admin's outing with a rhythm goes to the series, with the phone's zone", async () => {
  const fetchFn = answering(201, { series, group_run: outing });
  const onDone = await shown({ kind: "new", route: ROUTE, group: GROUP }, fetchFn);
  await fireEvent.press(screen.getByTestId("group-run-repeat-1"));
  await fireEvent.press(screen.getByTestId("group-run-publish"));
  const [url, init] = sent(fetchFn);
  expect(url).toBe("http://api/group-run-series");
  expect(init?.method).toBe("POST");
  const body = JSON.parse(String(init?.body));
  expect(body.every_weeks).toBe(1);
  expect(body.time_zone).toBe(phoneTimeZone());
  expect(body.outing).toMatchObject({
    group_id: GROUP.id,
    visibility: "group",
    starts_at: withOffset(firstStart(NOW)),
  });
  // The first date, as the API keeps it, is what the page opens.
  expect(onDone).toHaveBeenCalledWith(outing);
});

test("«Never» publishes the outing alone, as before", async () => {
  const fetchFn = answering(201, outing);
  await shown({ kind: "new", route: ROUTE, group: GROUP }, fetchFn);
  expect(screen.getByTestId("group-run-repeat-0").props.accessibilityState).toEqual(
    expect.objectContaining({ checked: true }),
  );
  await fireEvent.press(screen.getByTestId("group-run-publish"));
  expect(sent(fetchFn)[0]).toBe("http://api/group-runs");
});

test("a member of the group has no «Repeats»", async () => {
  const member = { ...GROUP, me: "member" } as GroupDetail;
  await shown({ kind: "new", route: ROUTE, group: member }, answering(201, outing));
  expect(screen.getByTestId("group-run-publish")).toBeTruthy();
  expect(screen.queryByText("Repeats")).toBeNull();
});

test("a group run of nobody's group has no «Repeats»", async () => {
  await shown({ kind: "new", route: ROUTE }, answering(201, outing));
  expect(screen.queryByText("Repeats")).toBeNull();
});

test("changing a date never shows «Repeats»", async () => {
  await shown({ kind: "change", run: DATE }, answering(200, DATE));
  expect(screen.queryByText("Repeats")).toBeNull();
});

test("with the switch off an admin has no «Repeats» either", async () => {
  mockOn.value = false;
  await shown({ kind: "new", route: ROUTE, group: GROUP }, answering(201, outing));
  expect(screen.queryByText("Repeats")).toBeNull();
});

test("«This and the next dates» changes the series from this date", async () => {
  const fetchFn = answering(200, series);
  const onDone = await shown({ kind: "change", run: DATE, series }, fetchFn);
  await fireEvent.changeText(screen.getByTestId("group-run-title"), "Lake loop, later");
  await fireEvent.press(screen.getByTestId("group-run-publish"));
  const [url, init] = sent(fetchFn);
  expect(url).toBe(`http://api/group-run-series/${series.id}`);
  expect(init?.method).toBe("PUT");
  expect(JSON.parse(String(init?.body))).toEqual({
    from_group_run_id: DATE.id,
    title: "Lake loop, later",
    starts_at: withOffset(new Date(DATE.starts_at)),
    meeting_note: DATE.meeting_note,
    description: DATE.description,
    destination: DATE.destination,
    time_zone: phoneTimeZone(),
  });
  expect(onDone).toHaveBeenCalledWith(
    expect.objectContaining({ id: DATE.id, title: "Lake loop, later" }),
  );
});

test("«Only this date» changes the date alone, as before", async () => {
  const fetchFn = answering(200, DATE);
  await shown({ kind: "change", run: DATE }, fetchFn);
  await fireEvent.press(screen.getByTestId("group-run-publish"));
  expect(sent(fetchFn)[0]).toBe(`http://api/group-runs/${DATE.id}`);
});

test("past the limit the form says so in the app's words and stays", async () => {
  const fetchFn = answering(422, {
    error: {
      code: "invalid_request",
      message: "You can have 3 repeating outings at most.",
      suggested_distance_m: null,
      reason: null,
    },
  });
  const onDone = await shown({ kind: "new", route: ROUTE, group: GROUP }, fetchFn);
  await fireEvent.press(screen.getByTestId("group-run-repeat-2"));
  await fireEvent.press(screen.getByTestId("group-run-publish"));
  expect(
    await screen.findByText("You can have 3 repeating outings at most."),
  ).toBeTruthy();
  expect(onDone).not.toHaveBeenCalled();
});
