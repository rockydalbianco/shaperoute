/**
 * The «Live» row of the Feed (TASK-468 part B2a): the cards' lines, the live
 * opened from a card going on, «Remind me» on a planned one of somebody
 * else, nothing without lives.
 */
import page from "@shaperoute/shared-types/fixtures/lives-page.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { LiveItem, LivesPage, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Alert, type AlertButton, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AccountState } from "../account/useAccount";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
import { FollowsContext } from "../social/followsDoor";
import { color, radius } from "../theme/tokens";
import { distanceLabel } from "../units/format";
import { isGoing, liveLine, LivesRow } from "./LivesRow";
import { resetLiveShare, startLiveShare } from "./liveShareStore";

// Whether a recording goes on, said by the test.
let mockPhase = "idle";
jest.mock("../navigation/runControl", () => ({
  runControl: () => ({ phase: mockPhase }),
  subscribeRunControl: () => () => {},
}));
jest.mock("./LiveViewScreen", () => ({
  LiveViewScreen: ({ shareId, name }: { shareId: string; name: string }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`watching ${name} ${shareId}`}</Text>;
  },
}));

jest.mock("../liveMap/LiveMapScreen", () => ({
  LiveMapScreen: (props: {
    apiUrl: string;
    token: string;
    onClose: () => void;
    onProfile: (person: unknown) => void;
    onMessage?: (person: unknown) => void;
  }) => {
    const { Text } = jest.requireActual("react-native");
    const who = { public_id: "p", username: "ada", photo: null };
    return (
      <>
        <Text>{`the map of ${props.apiUrl} ${props.token}`}</Text>
        <Text onPress={props.onClose}>close the map</Text>
        <Text onPress={() => props.onProfile(who)}>a profile</Text>
        {props.onMessage !== undefined && (
          <Text onPress={() => props.onMessage?.(who)}>a message</Text>
        )}
      </>
    );
  },
}));

const API = "http://api";
const SIGNED_IN: AccountState = { status: "signedIn", session: session as Session };
const [going, planned] = (page as LivesPage).lives as LiveItem[];
const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function server(lives: LiveItem[]) {
  return jest.fn(async (url: string, _init?: RequestInit) => {
    if (url.startsWith(`${API}/lives`)) {
      return Response.json({ lives, next: null });
    }
    return new Response(null, { status: 204 });
  });
}

async function show(
  fetchFn: ReturnType<typeof server>,
  liveMap?: boolean,
  doors: { openProfile?: () => void; messages?: Partial<MessagesDoor> } = {},
): Promise<void> {
  const row = (
    <LivesRow
      fetchFn={fetchFn as unknown as typeof fetch}
      apiKey={null}
      liveMap={liveMap}
    />
  );
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <FollowsContext.Provider
        value={{
          apiUrl: API,
          account: { state: SIGNED_IN, sessionEnded: () => {} },
          openProfile: doors.openProfile ?? (() => {}),
        }}
      >
        {doors.messages === undefined ? (
          row
        ) : (
          <MessagesContext.Provider value={doors.messages as MessagesDoor}>
            {row}
          </MessagesContext.Provider>
        )}
      </FollowsContext.Provider>
    </SafeAreaProvider>,
  );
  await act(async () => {});
}

test("the lines: LIVE with its distance; planned with its day, time and title", () => {
  expect(isGoing(going)).toBe(true);
  expect(liveLine(going)).toBe(`LIVE · Bike · ${distanceLabel(3200)}`);
  expect(isGoing(planned)).toBe(false);
  expect(liveLine(planned, "en")).toMatch(
    /^Live · Sun \d{1,2}:\d\d [AP]M · Milano Marathon$/,
  );
  // In Italian the day and the hour are Italian ones (TASK-576, choice 2).
  expect(liveLine(planned, "it")).toMatch(/^Live · dom \d\d:\d\d · Milano Marathon$/);
  const finished = { ...going, state: "finished" as const, duration_s: 600 };
  expect(liveLine(finished)).toBe(`Finished · ${distanceLabel(3200)} · 10:00`);
});

test("a card going on opens the live; a planned one offers «Remind me»", async () => {
  const fetchFn = server([going, planned]);
  await show(fetchFn);
  expect(screen.getByTestId("lives-row")).toBeTruthy();
  await fireEvent.press(screen.getByTestId(`lives-card-${going.id}`));
  expect(screen.getByText(`watching bob ${going.share_id}`)).toBeTruthy();
  const remind = screen.getByTestId(`lives-remind-${planned.id}`);
  expect(remind.props.accessibilityState.selected).toBe(true);
  await fireEvent.press(remind);
  const asked = fetchFn.mock.calls.find(([, init]) => init?.method === "DELETE");
  expect(asked?.[0]).toBe(`${API}/planned-lives/${planned.planned_live_id}/reminder`);
  expect(
    screen.getByTestId(`lives-remind-${planned.id}`).props.accessibilityState.selected,
  ).toBe(false);
});

test("without lives, «Plan a live» alone (the user's choice 9)", async () => {
  await show(server([]));
  expect(screen.getByTestId("lives-plan")).toBeTruthy();
  expect(screen.queryByTestId(/^lives-card-/)).toBeNull();
});

test("«Plan a live» is a row in a card, with the Feed's sand square (TASK-523 F2)", async () => {
  await show(server([]));
  const card = StyleSheet.flatten(screen.getByTestId("lives-plan-card").props.style);
  expect(card.backgroundColor).toBe(color.surface);
  expect(card.borderRadius).toBe(radius.group);
  const square = screen.getByTestId("lives-plan-square", {
    includeHiddenElements: true,
  });
  expect(StyleSheet.flatten(square.props.style).backgroundColor).toBe(
    color.section.feed,
  );
  expect(square.props.accessibilityElementsHidden).toBe(true);
  expect(screen.getByRole("button", { name: "Plan a live" })).toBeOnTheScreen();
});

test("«Start live» on one's own planned live only while a recording goes on", async () => {
  const mine = {
    ...planned,
    owner: { ...planned.owner, public_id: (session as Session).user.public_id ?? "" },
    can_start: true,
    reminded: false,
  };
  const fetchFn = server([mine]);
  await show(fetchFn);
  expect(screen.queryByTestId(`lives-start-${mine.id}`)).toBeNull();
  expect(screen.queryByTestId(`lives-remind-${mine.id}`)).toBeNull();

  mockPhase = "running";
  await show(fetchFn);
  const asked = () => fetchFn.mock.calls.map(([url]) => url.replace(API, ""));
  const start = `/me/planned-lives/${mine.planned_live_id}/start`;
  const reads = asked().length;
  // Over a live that is on it asks, never does nothing (TASK-592).
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const made = async () => Response.json({ id: "s1", url: null, expires_at: "" });
  const api = { baseUrl: API, token: "t", fetchFn: made as unknown as typeof fetch };
  await act(
    async () => void (await startLiveShare(api, "running", null, { link: false })),
  );
  await fireEvent.press(screen.getByTestId(`lives-start-${mine.id}`));
  expect(alert.mock.calls.map(([title]) => title)).toEqual([
    'Start live "Milano Marathon"?',
  ]);
  expect(asked()).not.toContain(start);
  // A yes starts it, and the row is read again.
  await act(async () => (alert.mock.calls[0][2] as AlertButton[])[1].onPress?.());
  await act(async () => {});
  expect(asked().slice(reads)).toEqual([start, "/lives"]);
  mockPhase = "idle";
  resetLiveShare();
  alert.mockRestore();
});

test("no «Map» while the Live map is off (LIVE_MAP_ON)", async () => {
  await show(server([going]));
  expect(screen.queryByTestId("lives-map")).toBeNull();
  await show(server([going]), false);
  expect(screen.queryByTestId("lives-map")).toBeNull();
});

test("on, «Map» is the first row, with the map's square, and opens the Live map", async () => {
  await show(server([going]), true);
  const row = screen.getByTestId("lives-row");
  expect(row.props.children[0]).toBeTruthy();
  expect(screen.getByRole("button", { name: "Live map" })).toBeOnTheScreen();
  expect(screen.getByText("Map")).toBeOnTheScreen();
  const card = StyleSheet.flatten(screen.getByTestId("lives-map-card").props.style);
  expect(card.borderRadius).toBe(radius.group);
  const square = screen.getByTestId("lives-map-square", {
    includeHiddenElements: true,
  });
  expect(StyleSheet.flatten(square.props.style).backgroundColor).toBe(
    color.liveMap.water,
  );
  expect(screen.queryByText(/^the map of/)).toBeNull();
  await fireEvent.press(screen.getByTestId("lives-map"));
  expect(
    screen.getByText(`the map of ${API} ${(session as Session).token}`),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByText("close the map"));
  expect(screen.queryByText(/^the map of/)).toBeNull();
});

test("a profile or a conversation from the map closes the map first", async () => {
  const openProfile = jest.fn();
  const openConversation = jest.fn();
  await show(server([]), true, {
    openProfile,
    messages: { unread: { unread: 0, requests: 0 } as never, openConversation },
  });
  await fireEvent.press(screen.getByTestId("lives-map"));
  await fireEvent.press(screen.getByText("a profile"));
  expect(openProfile).toHaveBeenCalledWith(
    expect.objectContaining({ username: "ada" }),
  );
  expect(screen.queryByText(/^the map of/)).toBeNull();
  await fireEvent.press(screen.getByTestId("lives-map"));
  await fireEvent.press(screen.getByText("a message"));
  expect(openConversation).toHaveBeenCalledWith(
    expect.objectContaining({ username: "ada" }),
  );
  expect(screen.queryByText(/^the map of/)).toBeNull();
});

test("where there are no messages the map has no «Message»", async () => {
  await show(server([]), true);
  await fireEvent.press(screen.getByTestId("lives-map"));
  expect(screen.queryByText("a message")).toBeNull();
});
