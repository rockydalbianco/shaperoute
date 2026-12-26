/**
 * «Share» on a football or five-a-side match (TASK-552 part G2, part 0
 * choice 11): the picture for the Story is the card of its post in the
 * Feed, alone, as a swim in a pool shares its tile: no results, emoji,
 * video nor Strava. Without the match, the poster as before.
 */
import type { MatchPost, Session } from "@shaperoute/shared-types";
import matchPostFixture from "@shaperoute/shared-types/fixtures/match-post.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Sharing from "expo-sharing";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { answers as answering } from "../account/testing";
import { ActivitiesContext, useActivitiesDoor } from "../activities/activitiesDoor";
import { forgetMatchPosts } from "../match/useMatchPost";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import type { PostRun } from "./postRun";
import { SharePost } from "./SharePost";

jest.mock("expo-file-system");
jest.mock("react-native-view-shot");
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));

const share = jest.mocked(Sharing.shareAsync);
const fetchSpy = jest.spyOn(globalThis, "fetch");
const answers = (...list: Parameters<typeof answering>) =>
  answering(...list) as unknown as typeof fetch;

const MATCH = matchPostFixture as MatchPost;
const hidden = { includeHiddenElements: true };

const RUN: PostRun = {
  key: "matchkey1234",
  title: null,
  track: [
    [46.0672, 11.121],
    [46.0675, 11.1215],
    [46.0677, 11.1212],
  ],
  distanceM: 5_400,
  durationMs: 4_200_000,
  activity: "football",
};

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const keepPost = jest.fn();

function follows(): FollowsDoor {
  return {
    apiUrl: "http://api",
    account: {
      state: { status: "signedIn", session: session as Session },
      sessionEnded: () => {},
    },
    openProfile: () => {},
  } as unknown as FollowsDoor;
}

function WithDoor({ children }: { children: ReactNode }) {
  const nothing = useActivitiesDoor();
  return (
    <ActivitiesContext.Provider value={{ ...nothing, keepPost }}>
      {children}
    </ActivitiesContext.Provider>
  );
}

async function show(run: PostRun, from: { owner?: string; first?: "photo" } = {}) {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <FollowsContext.Provider value={follows()}>
        <WithDoor>
          <SharePost run={run} onClose={jest.fn()} {...from} />
        </WithDoor>
      </FollowsContext.Provider>
    </SafeAreaProvider>,
  );
  await act(async () => {});
}

beforeEach(() => {
  forgetMatchPosts();
  share.mockClear();
  keepPost.mockClear();
  fetchSpy.mockReset();
  fetchSpy.mockImplementation(answers({ status: 200, body: MATCH }));
});

afterAll(() => {
  fetchSpy.mockRestore();
});

test("the picture is the card of the match's post, nothing asked", async () => {
  await show({ ...RUN, match: MATCH });
  expect(screen.getByTestId("match-share-picture")).toBeTruthy();
  expect(screen.queryByTestId("post-image")).toBeNull();
  expect(screen.getByTestId("match-post-score", hidden)).toHaveTextContent("4 – 2");
  expect(screen.getByTestId("match-post-teams", hidden)).toHaveTextContent(
    "Bar Sport – Real Stazione",
  );
  expect(screen.getByTestId("match-post-goals", hidden)).toHaveTextContent(
    "⚽ 24'  ⚽",
  );
  expect(screen.getByTestId("match-post-facts", hidden)).toHaveTextContent(
    "5.40 km · 1:10:00",
  );
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("none of a run's: results, emoji, video, Strava; nothing of a run's kept", async () => {
  await show({ ...RUN, match: MATCH });
  for (const words of ["Poster", "Video", "Colour", "Numbers", "Emoji", "Music"]) {
    expect(screen.queryByText(words)).toBeNull();
  }
  expect(screen.queryByText(/Strava/)).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Share" }));
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  expect(keepPost).not.toHaveBeenCalled();
});

test("from the Feed the match comes by the post", async () => {
  await show({ ...RUN, key: null, drawingId: "d1" });
  expect(String(fetchSpy.mock.calls[0][0])).toBe("http://api/drawings/d1/match");
  expect(screen.getByTestId("match-share-picture")).toBeTruthy();
  expect(screen.getByTestId("match-post-score", hidden)).toHaveTextContent("4 – 2");
});

test("from the Feed without its match, the poster as before", async () => {
  fetchSpy.mockImplementation(
    answers({ status: 404, body: { detail: { code: "NO_MATCH_POST" } } }),
  );
  await show({ ...RUN, key: null, drawingId: "d1" });
  expect(screen.queryByTestId("match-share-picture")).toBeNull();
  expect(screen.getByTestId("post-image")).toBeTruthy();
});

test("another member's match is a photo with its line, never its card", async () => {
  const from = { owner: "ada", first: "photo" } as const;
  await show({ ...RUN, key: null, drawingId: "d1" }, from);
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(screen.queryByTestId("match-share-picture")).toBeNull();
  expect(screen.getByTestId("share-format-photo")).toBeSelected();
  expect(screen.getByTestId("track-photo-empty")).toBeTruthy();
});

test("nor when its match came with it", async () => {
  await show({ ...RUN, match: MATCH }, { owner: "ada", first: "photo" });
  expect(screen.queryByTestId("match-share-picture")).toBeNull();
  expect(screen.getByTestId("track-photo-empty")).toBeTruthy();
});

test("another sport's post asks for no match", async () => {
  await show({ ...RUN, key: null, drawingId: "d1", activity: "running" });
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(screen.queryByTestId("match-share-picture")).toBeNull();
});
