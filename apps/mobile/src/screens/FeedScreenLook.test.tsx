/**
 * «Feed» in the black-and-yellow look (TASK-666 part C2, ADR-0485): the
 * yellow glow at the top of the page, under everything, and the tabs as
 * names with a line. Off, the page is as it was: no glow, the tabs in
 * their track.
 */
import page from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { FeedPost, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { StyleSheet } from "react-native";

import type { AccountState } from "../account/useAccount";
import { saveFeedTab } from "../feed/feedTabChoice";
import { forgetFeed } from "../feed/useFeed";
import { FollowsContext } from "../social/followsDoor";
import { PeopleContext } from "../social/peopleDoor";
import { color } from "../theme/tokens";
import { glowRings } from "../ui/Glow";
import { FeedScreen } from "./FeedScreen";

// The look on when the file is read, so the tokens are the look's; a test
// turns it off for what asks the switch while it draws.
jest.mock("../theme/blackYellow", () => {
  const look = { on: true };
  return {
    get BLACK_YELLOW_ON() {
      return look.on;
    },
    turnLook(on: boolean) {
      look.on = on;
    },
  };
});

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../feed/feedTabChoice", () => {
  let kept = "all";
  return {
    loadFeedTab: jest.fn(() => kept),
    saveFeedTab: jest.fn((tab: string) => {
      kept = tab;
    }),
  };
});

const { turnLook } = jest.requireMock<{ turnLook: (on: boolean) => void }>(
  "../theme/blackYellow",
);

const API = "http://api";
const SIGNED_IN: AccountState = { status: "signedIn", session: session as Session };
const SIGNED_OUT: AccountState = { status: "signedOut", notice: null };
const [STAR, WORD] = page.posts as FeedPost[];
const HIDDEN = { includeHiddenElements: true };

let fetchSpy: jest.SpiedFunction<typeof fetch>;

function Around({
  children,
  state = SIGNED_IN,
}: {
  children: ReactNode;
  state?: AccountState;
}) {
  return (
    <FollowsContext.Provider
      value={{
        apiUrl: API,
        account: { state, sessionEnded: () => {} },
        openProfile: () => {},
      }}
    >
      <PeopleContext.Provider value={{ open: () => {} }}>
        {children}
      </PeopleContext.Provider>
    </FollowsContext.Provider>
  );
}

async function feed(state: AccountState = SIGNED_IN) {
  await render(
    <Around state={state}>
      <FeedScreen onOpen={() => {}} />
    </Around>,
  );
  // The page built: its first post, or the invitation to log in.
  if (state.status === "signedIn") {
    await screen.findByText("Sunday heart by the river");
  } else {
    await screen.findByTestId("feed-log-in");
  }
}

beforeEach(() => {
  turnLook(true);
  forgetFeed();
  saveFeedTab("all");
  fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes("filter=following")) {
      return Response.json({
        posts: [WORD],
        next: null,
        filter: "following",
        follows_anyone: true,
      });
    }
    if (url.startsWith(`${API}/feed`)) {
      return Response.json({ posts: [STAR], next: null, filter: "all" });
    }
    return Response.json(
      { error: { code: "http_error", message: url } },
      { status: 404 },
    );
  });
});

afterEach(() => fetchSpy.mockRestore());

test("the top of «Feed» has the yellow glow, in the Feed's colour", async () => {
  await feed();
  const glow = screen.getByTestId("feed-glow", HIDDEN);
  expect(glow).toBeOnTheScreen();
  const rings = glowRings(color.section.feed, color.background);
  rings.forEach((ring, at) => {
    expect(screen.getByTestId(`feed-glow-ring-${at}`, HIDDEN)).toHaveStyle({
      backgroundColor: ring.colour,
    });
  });
  // With the look on the Feed's colour is the yellow.
  expect(color.section.feed).toBe(color.section.profile);
});

test("the glow is under everything: it takes no touch and moves nothing", async () => {
  await feed();
  const glow = screen.getByTestId("feed-glow", HIDDEN);
  expect(glow.props.pointerEvents).toBe("none");
  // Out of the page's flow: the bar and the list stand where they stood.
  expect(StyleSheet.flatten(glow.props.style)).toMatchObject({
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  });
  // Laid first, so the bar and the cards are drawn over it.
  expect(glow.parent?.children[0]).toBe(glow);
  // A screen reader passes it by.
  expect(screen.queryByTestId("feed-glow")).toBeNull();
});

test("the tabs are names with a line, and still go from one list to the other", async () => {
  await feed();
  expect(screen.getByTestId("feed-tabs-line")).toBeOnTheScreen();
  expect(screen.queryByTestId("segmented")).toBeNull();
  expect(screen.getByRole("button", { name: "All", selected: true })).toBeOnTheScreen();
  await fireEvent.press(screen.getByText("Following"));
  expect(await screen.findByText("adam.trento")).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: "Following", selected: true }),
  ).toBeOnTheScreen();
  expect(saveFeedTab).toHaveBeenLastCalledWith("following");
});

test("the glow is there without an account too, where the page has no tabs", async () => {
  await feed(SIGNED_OUT);
  expect(screen.queryByTestId("feed-tabs-line")).toBeNull();
  expect(screen.getByTestId("feed-glow", HIDDEN)).toBeOnTheScreen();
});

test("with the look off there is no glow and the tabs are in their track", async () => {
  turnLook(false);
  await feed();
  expect(screen.queryByTestId("feed-glow", HIDDEN)).toBeNull();
  expect(screen.queryByTestId("feed-tabs-line")).toBeNull();
  expect(screen.getByTestId("segmented")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "All", selected: true })).toBeOnTheScreen();
});
