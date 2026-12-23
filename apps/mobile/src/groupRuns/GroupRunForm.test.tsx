/**
 * «New group run» (TASK-309 part B): the route with a title, the day and
 * the time with the phone's offset, «Where exactly», notes and who can see
 * it; the API's words when it refuses; the same form changes one published.
 * An outing of a group (TASK-495 part C2): «Group» among mine, the members
 * only; without a route its sport, the meeting point and «Destination».
 */
import detail from "@shaperoute/shared-types/fixtures/group-run.json";
import group from "@shaperoute/shared-types/fixtures/group.json";
import myGroups from "@shaperoute/shared-types/fixtures/my-groups.json";
import outing from "@shaperoute/shared-types/fixtures/group-outing.json";
import favorite from "@shaperoute/shared-types/fixtures/favorite-request.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { GroupDetail, GroupOutingDetail, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import type { AccountState } from "../account/useAccount";
import type { Keepable } from "../favorites/favoriteRoute";
import { FollowsContext } from "../social/followsDoor";
import { firstStart, withOffset } from "./dayTime";
import { destinationHint, GroupRunForm, SAFETY } from "./GroupRunForm";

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

const NOW = new Date(2026, 10, 21, 18, 7);
const ROUTE: Keepable = {
  id: "route-1",
  request: favorite as Keepable["request"],
};
const RUN = detail as unknown as GroupOutingDetail;
const GROUP = group as unknown as GroupDetail;

function fetchAnswering(status: number, body: unknown) {
  return jest.fn(async (_url: string, _init?: RequestInit) =>
    Response.json(body, { status }),
  );
}

/** «/me/groups» answered with mine, everything else with `body`. */
function fetchWithGroups(status: number, body: unknown) {
  return jest.fn(async (url: string, _init?: RequestInit) =>
    url.endsWith("/me/groups")
      ? Response.json(myGroups, { status: 200 })
      : Response.json(body, { status }),
  );
}

/** The request that publishes or changes: not the reading of my groups. */
function sent(fetchFn: jest.Mock): [string, RequestInit | undefined] {
  const call = fetchFn.mock.calls.find(
    ([, init]: [string, RequestInit | undefined]) =>
      init?.method === "POST" || init?.method === "PUT",
  );
  return call as [string, RequestInit | undefined];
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

test("«Publish» sends the route whole with when, where and who sees it", async () => {
  const fetchFn = fetchAnswering(201, detail);
  const onDone = await shown({ kind: "new", route: ROUTE }, fetchFn);
  expect(screen.getByText(SAFETY)).toBeTruthy();
  await fireEvent.changeText(
    screen.getByTestId("group-run-title"),
    "  Star at the MUSE ",
  );
  await fireEvent.changeText(
    screen.getByTestId("group-run-meeting"),
    " MUSE entrance ",
  );
  await fireEvent.press(screen.getByTestId("group-run-followers"));
  await fireEvent.press(
    screen.getByTestId("group-run-time-more", { includeHiddenElements: true }),
  );
  await fireEvent.press(screen.getByTestId("group-run-publish"));
  const [url, init] = sent(fetchFn);
  expect(url).toBe("http://api/group-runs");
  expect(init?.method).toBe("POST");
  const at = new Date(firstStart(NOW).getTime() + 15 * 60_000);
  expect(JSON.parse(String(init?.body))).toEqual({
    ...favorite,
    title: "Star at the MUSE",
    starts_at: withOffset(at),
    meeting_note: "MUSE entrance",
    description: null,
    visibility: "followers",
  });
  expect(onDone).toHaveBeenCalledWith(detail);
});

test("a refusal shows the API's own words and keeps the form", async () => {
  const fetchFn = fetchAnswering(422, {
    error: {
      code: "invalid_request",
      message: "You can have 10 upcoming group runs at most.",
      suggested_distance_m: null,
      reason: null,
    },
  });
  const onDone = await shown({ kind: "new", route: ROUTE }, fetchFn);
  await fireEvent.press(screen.getByTestId("group-run-publish"));
  expect(
    await screen.findByText("You can have 10 upcoming group runs at most."),
  ).toBeTruthy();
  expect(onDone).not.toHaveBeenCalled();
});

test("without a title nothing goes", async () => {
  const fetchFn = fetchAnswering(201, detail);
  await shown({ kind: "new", route: ROUTE }, fetchFn);
  await fireEvent.changeText(screen.getByTestId("group-run-title"), "   ");
  const publish = screen.getByTestId("group-run-publish");
  expect(publish.props.accessibilityState.disabled).toBe(true);
  // The line under it says what is missing (TASK-537, U4).
  expect(screen.getByTestId("group-run-missing")).toHaveTextContent(
    "Still missing: Title",
  );
});

test("the day is chosen on the month calendar, the time kept (TASK-537, U4)", async () => {
  const fetchFn = fetchAnswering(201, detail);
  await shown({ kind: "new", route: ROUTE }, fetchFn);
  expect(screen.queryByTestId("group-run-calendar")).toBeNull();
  await fireEvent.press(screen.getByTestId("group-run-day"));
  // The days gone are closed.
  expect(
    screen.getByTestId("group-run-calendar-day-20").props.accessibilityState.disabled,
  ).toBe(true);
  await fireEvent.press(screen.getByTestId("group-run-calendar-day-28"));
  expect(screen.queryByTestId("group-run-calendar")).toBeNull();
  await fireEvent.press(screen.getByTestId("group-run-publish"));
  const [, init] = sent(fetchFn);
  expect(JSON.parse(String(init?.body)).starts_at).toBe(
    withOffset(new Date(2026, 10, 28, 8, 0)),
  );
});

test("a screen reader hears «Start time» and moves it a step up or down (TASK-541)", async () => {
  const fetchFn = fetchAnswering(201, detail);
  await shown({ kind: "new", route: ROUTE }, fetchFn);
  const time = screen.getByTestId("group-run-time");
  expect(time.props.accessibilityRole).toBe("adjustable");
  expect(time.props.accessibilityLabel).toBe("Start time");
  const first = time.props.accessibilityValue.text;
  // The hour as the app's language writes it (TASK-576, choice 2).
  expect(first).toMatch(/^\d{1,2}:\d\d [AP]M$/);
  // «−» and «+» are not read one by one: the swipe takes their place.
  expect(
    screen.getByTestId("group-run-time-more", { includeHiddenElements: true }).props
      .accessible,
  ).toBe(false);
  await fireEvent(time, "accessibilityAction", {
    nativeEvent: { actionName: "increment" },
  });
  await fireEvent(time, "accessibilityAction", {
    nativeEvent: { actionName: "increment" },
  });
  await fireEvent(time, "accessibilityAction", {
    nativeEvent: { actionName: "decrement" },
  });
  expect(screen.getByTestId("group-run-time").props.accessibilityValue.text).not.toBe(
    first,
  );
  await fireEvent.press(screen.getByTestId("group-run-publish"));
  const [, init] = sent(fetchFn);
  expect(JSON.parse(String(init?.body)).starts_at).toBe(
    withOffset(new Date(firstStart(NOW).getTime() + 15 * 60_000)),
  );
});

test("the group and who sees it are radios, «checked» when chosen (TASK-541)", async () => {
  const fetchFn = fetchWithGroups(201, detail);
  await shown({ kind: "new", route: ROUTE }, fetchFn);
  const mine = myGroups.groups[0];
  await fireEvent.press(await screen.findByTestId(`group-run-group-${mine.id}`));
  expect(
    screen.getByTestId(`group-run-group-${mine.id}`).props.accessibilityState,
  ).toEqual({ checked: true });
});

test("the «Destination» hint goes with the sport (TASK-537, U4)", () => {
  expect(destinationHint("alpinism")).toBe("e.g. Cima Tosa, normal route");
  expect(destinationHint("running")).toBe("e.g. Riverside loop, 10 km");
  expect(destinationHint("gravel_biking")).toBe("e.g. Lake loop, 60 km");
  expect(destinationHint("paddling")).toBe("e.g. Across the lake to the beach");
  expect(destinationHint("xc_skiing")).toBe("e.g. Ski area, slopes or trails");
  expect(destinationHint("hiking")).toBe("e.g. A hut, a summit, a lake");
  expect(destinationHint(null)).toBe("e.g. A hut, a summit, a lake");
});

test("changing one sends the four fields, and who sees it stays", async () => {
  const fetchFn = fetchAnswering(200, detail);
  await shown({ kind: "change", run: RUN }, fetchFn);
  expect(screen.queryByTestId("group-run-followers")).toBeNull();
  expect(screen.getByTestId("group-run-title").props.value).toBe(RUN.title);
  await fireEvent.changeText(screen.getByTestId("group-run-notes"), "");
  await fireEvent.press(screen.getByTestId("group-run-publish"));
  const [url, init] = sent(fetchFn);
  expect(url).toBe(`http://api/group-runs/${RUN.id}`);
  expect(init?.method).toBe("PUT");
  expect(JSON.parse(String(init?.body))).toEqual({
    title: RUN.title,
    starts_at: withOffset(new Date(RUN.starts_at)),
    meeting_note: RUN.meeting_note,
    description: null,
  });
});

test("a group of mine makes it an outing, for its members only (TASK-495 C2)", async () => {
  const fetchFn = fetchWithGroups(201, detail);
  await shown({ kind: "new", route: ROUTE }, fetchFn);
  const mine = myGroups.groups[0];
  await fireEvent.press(await screen.findByTestId(`group-run-group-${mine.id}`));
  expect(screen.queryByTestId("group-run-followers")).toBeNull();
  await fireEvent.press(screen.getByTestId("group-run-publish"));
  const [, init] = sent(fetchFn);
  expect(JSON.parse(String(init?.body))).toMatchObject({
    group_id: mine.id,
    visibility: "group",
  });
});

test("without a route: sport, meeting point on the map, «Destination»", async () => {
  const fetchFn = fetchAnswering(201, outing);
  const onDone = await shown({ kind: "outing", group: GROUP }, fetchFn);
  const publish = () => screen.getByTestId("group-run-publish");
  // The sports with their line signs, not emoji (TASK-537, U4).
  expect(
    screen.getByTestId(`sport-icon-${GROUP.sports[0]}`, {
      includeHiddenElements: true,
    }),
  ).toBeTruthy();
  expect(screen.getByTestId("group-run-destination").props.placeholder).toBe(
    destinationHint(GROUP.sports[0]),
  );
  expect(screen.getByTestId("group-run-missing")).toHaveTextContent(
    "Still missing: Title, Destination, Meeting point",
  );
  await fireEvent.changeText(screen.getByTestId("group-run-title"), "Cima Tosa");
  await fireEvent.changeText(
    screen.getByTestId("group-run-destination"),
    " Cima Tosa, normal route ",
  );
  // No meeting point yet: nothing goes, and the words say so.
  expect(publish().props.accessibilityState.disabled).toBe(true);
  // The button dims, the words with it and not once more (TASK-675).
  expect(StyleSheet.flatten(publish().props.style).opacity).toBeCloseTo(0.5, 5);
  expect(
    StyleSheet.flatten(screen.getByText("Publish").props.style).opacity,
  ).toBeUndefined();
  await fireEvent.press(screen.getByTestId("group-run-meeting-point"));
  expect(screen.getByTestId("meeting-point-map")).toBeTruthy();
  await fireEvent(screen.getByTestId("map"), "message", {
    nativeEvent: { data: '{"type":"centre","lngLat":[10.87,46.17]}' },
  });
  await fireEvent.press(screen.getByTestId("meeting-point-done"));
  expect(screen.queryByTestId("meeting-point-map")).toBeNull();
  expect(screen.queryByTestId("group-run-missing")).toBeNull();
  await fireEvent.press(publish());
  const [url, init] = sent(fetchFn);
  expect(url).toBe("http://api/group-runs");
  expect(JSON.parse(String(init?.body))).toMatchObject({
    group_id: GROUP.id,
    activity: GROUP.sports[0],
    meeting_point: [46.17, 10.87],
    destination: "Cima Tosa, normal route",
    title: "Cima Tosa",
    visibility: "group",
  });
  expect(onDone).toHaveBeenCalledWith(outing);
});

test("a day of mountaineering has its notice; changing it keeps «Destination»", async () => {
  const fetchFn = fetchAnswering(200, outing);
  await shown({ kind: "change", run: outing as unknown as GroupOutingDetail }, fetchFn);
  expect(screen.getByText(/Mountaineering is dangerous/)).toBeTruthy();
  expect(screen.getByTestId("group-run-destination").props.value).toBe(
    outing.destination,
  );
  await fireEvent.press(screen.getByTestId("group-run-publish"));
  const [, init] = sent(fetchFn);
  expect(JSON.parse(String(init?.body))).toMatchObject({
    destination: outing.destination,
  });
});

test("the outing of an invitation may have no «Destination»; a group's may not (TASK-592 E4b)", async () => {
  const fetchFn = fetchAnswering(200, outing);
  const run = outing as unknown as GroupOutingDetail;
  const invite = { ...run, group_id: null, group_name: null, destination: "" };
  await shown({ kind: "change", run: invite as GroupOutingDetail }, fetchFn);
  expect(screen.queryByTestId("group-run-missing")).toBeNull();
  expect(screen.getByText(SAFETY)).toBeTruthy();
  await fireEvent.press(screen.getByTestId("group-run-publish"));
  expect(JSON.parse(String(sent(fetchFn)[1]?.body)).destination).toBeNull();
  await screen.unmount();
  await shown({ kind: "change", run }, fetchFn);
  await fireEvent.changeText(screen.getByTestId("group-run-destination"), " ");
  expect(screen.getByTestId("group-run-missing")).toHaveTextContent(
    "Still missing: Destination",
  );
  expect(
    screen.getByTestId("group-run-publish").props.accessibilityState.disabled,
  ).toBe(true);
});
