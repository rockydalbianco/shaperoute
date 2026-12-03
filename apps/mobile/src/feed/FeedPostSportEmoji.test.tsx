import feed from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { FeedPost as Post, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { AccountState } from "../account/useAccount";
import { forgetBlocked } from "../social/blockedNow";
import { FollowsContext } from "../social/followsDoor";
import { SPORT_PROFILES } from "../sports";
import { FeedPost, postSport } from "./FeedPost";
import { forgetFeedMaps } from "./FeedMaps";
import { shownPost } from "./feedPosts";
import type { SamplePost } from "./sampleFeed";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// The sport's emoji beside the author's name in «Feed» (TASK-550): what was
// done is seen at a glance, before the facts are read.

const URL = "http://api";
const signedIn: AccountState = { status: "signedIn", session: session as Session };
const RUN = feed.posts[0] as Post;
const RIDE = feed.posts[1] as Post;
const EXAMPLE: SamplePost = {
  id: "firenze-dog_head-10000-4",
  user: "fede_km",
  title: "Dog walk, without the dog",
  city: "firenze",
  shape: "dog_head",
  route_m: 10514,
  minutes: 64,
  score: 92,
  line: [
    [43.77, 11.25],
    [43.77, 11.26],
  ],
};

async function show(post: SamplePost) {
  const openProfile = jest.fn();
  await render(
    <FollowsContext.Provider
      value={{
        apiUrl: URL,
        account: { state: signedIn, sessionEnded: jest.fn() },
        openProfile,
      }}
    >
      <FeedPost post={post} width={358} onOpen={jest.fn()} />
    </FollowsContext.Provider>,
  );
  return { openProfile };
}

const emoji = () => screen.queryByTestId("feed-author-sport");

beforeEach(() => {
  forgetFeedMaps();
  forgetBlocked();
});

test("a run has the runner beside its author's name", async () => {
  await show(shownPost(RUN));
  expect(emoji()).toHaveTextContent("🏃‍♂️");
  expect(emoji()).toHaveProp("accessibilityLabel", "Run");
  // The name is still its own words.
  expect(screen.getByText(RUN.author.username)).toBeOnTheScreen();
});

test("a ride has the cyclist", async () => {
  await show(shownPost(RIDE));
  expect(emoji()).toHaveTextContent("🚴");
});

test("every sport of the app has its own emoji", () => {
  for (const profile of SPORT_PROFILES) {
    expect(postSport({ ...EXAMPLE, activity: profile.activity })).toEqual({
      emoji: profile.emoji,
      name: profile.name,
    });
  }
});

test("an example without a sport is a run", async () => {
  await show(EXAMPLE);
  expect(emoji()).toHaveTextContent("🏃‍♂️");
});

test("a sport newer than the app has no emoji", async () => {
  const post = shownPost({ ...RUN, activity: "curling" } as unknown as Post);
  expect(postSport(post)).toBeNull();
  await show(post);
  expect(emoji()).toBeNull();
  expect(screen.getByText(RUN.author.username)).toBeOnTheScreen();
});

test("a tap on the emoji opens the author's profile, as the name does", async () => {
  const { openProfile } = await show(shownPost(RIDE));
  await fireEvent.press(screen.getByTestId("feed-author-sport"));
  expect(openProfile).toHaveBeenCalledWith({
    public_id: RIDE.author.public_id,
    username: RIDE.author.username,
    photo: null,
  });
});
