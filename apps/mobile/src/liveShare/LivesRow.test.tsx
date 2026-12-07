/**
 * The «Live» row of the Feed (TASK-468 part B2a): the cards' lines, the live
 * opened from a card going on, «Remind me» on a planned one of somebody
 * else, nothing without lives.
 */
import page from "@shaperoute/shared-types/fixtures/lives-page.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { LiveItem, LivesPage, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AccountState } from "../account/useAccount";
import { FollowsContext } from "../social/followsDoor";
import { color, radius } from "../theme/tokens";
import { distanceLabel } from "../units/format";
import { isGoing, liveLine, LivesRow } from "./LivesRow";

jest.mock("./LiveViewScreen", () => ({
  LiveViewScreen: ({ shareId, name }: { shareId: string; name: string }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`watching ${name} ${shareId}`}</Text>;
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

async function show(fetchFn: ReturnType<typeof server>): Promise<void> {
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <FollowsContext.Provider
        value={{
          apiUrl: API,
          account: { state: SIGNED_IN, sessionEnded: () => {} },
          openProfile: () => {},
        }}
      >
        <LivesRow fetchFn={fetchFn as unknown as typeof fetch} apiKey={null} />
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
  await show(server([mine]));
  expect(screen.queryByTestId(`lives-start-${mine.id}`)).toBeNull();
  expect(screen.queryByTestId(`lives-remind-${mine.id}`)).toBeNull();
});
