/**
 * «Feed» scrolled (TASK-557 part C): a post newly on the screen tells the
 * ads where the user is, and that alone draws none of the cards already
 * built again.
 */
import page from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { FeedPost as FeedPostBody, Session } from "@shaperoute/shared-types";
import { act, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import type { NativeAd } from "react-native-google-mobile-ads";

import type { FeedAds } from "../ads/feedAds";
import { FAKE_AD_VIEWS } from "../ads/testing";
import { FeedScreen } from "../screens/FeedScreen";
import { FollowsContext } from "../social/followsDoor";
import type { FeedItem } from "./feedWithAds";
import { forgetFeed } from "./useFeed";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// Every time a drawing's card is drawn.
const mockCards = { drawn: 0 };
jest.mock("./FeedPost", () => {
  const actual = jest.requireActual("./FeedPost");
  const { createElement } = jest.requireActual("react");
  return {
    ...actual,
    FeedPost: (props: Record<string, unknown>) => {
      mockCards.drawn += 1;
      return createElement(actual.FeedPost, props);
    },
  };
});

const API = "http://api";
const [FIRST] = page.posts as FeedPostBody[];
const POSTS: FeedPostBody[] = Array.from({ length: 15 }, (_, index) => ({
  ...FIRST,
  id: `post-${index}`,
  title: `Drawing ${index}`,
  rotation_deg: 0,
}));

let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  forgetFeed();
  mockCards.drawn = 0;
  fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.startsWith(`${API}/feed`)) {
      return Response.json({ posts: POSTS, next: null, filter: "all" });
    }
    return Response.json(
      { error: { code: "http_error", message: url } },
      { status: 404 },
    );
  });
});

afterEach(() => {
  fetchSpy.mockRestore();
});

function SignedIn({ children }: { children: ReactNode }) {
  return (
    <FollowsContext.Provider
      value={{
        apiUrl: API,
        account: {
          state: { status: "signedIn", session: session as Session },
          sessionEnded: () => {},
        },
        openProfile: () => {},
      }}
    >
      {children}
    </FollowsContext.Provider>
  );
}

/** Tells the list that the post at `index` is on the screen. */
async function scrollTo(index: number) {
  const list = screen.getByTestId("feed-list");
  const item = (list.props.data as FeedItem<unknown, NativeAd>[]).find(
    (each) => each.kind === "post" && each.index === index,
  );
  await act(async () => {
    list.props.onViewableItemsChanged({ viewableItems: [{ item }], changed: [] });
  });
}

test("with an ad network, a post newly seen draws no card again", async () => {
  // The first ad is on its way and never comes: the rows stay the same.
  const ads: FeedAds = {
    views: FAKE_AD_VIEWS,
    load: () => new Promise<NativeAd | null>(() => {}),
  };
  await render(
    <SignedIn>
      <FeedScreen onOpen={() => {}} ads={ads} />
    </SignedIn>,
  );
  await screen.findByText("Drawing 0");
  const before = mockCards.drawn;
  expect(before).toBeGreaterThan(0);
  await scrollTo(1);
  await scrollTo(2);
  await scrollTo(3);
  expect(mockCards.drawn).toBe(before);
});

test("without an ad network, a post newly seen draws nothing again either", async () => {
  const ads: FeedAds = { views: null, load: () => Promise.resolve(null) };
  await render(
    <SignedIn>
      <FeedScreen onOpen={() => {}} ads={ads} />
    </SignedIn>,
  );
  await screen.findByText("Drawing 0");
  const before = mockCards.drawn;
  await scrollTo(1);
  await scrollTo(4);
  expect(mockCards.drawn).toBe(before);
});
