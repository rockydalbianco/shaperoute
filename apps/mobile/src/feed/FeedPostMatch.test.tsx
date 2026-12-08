/**
 * The post of a football or five-a-side match (TASK-552 part G1, part 0
 * choice 11): in the Feed its tile with the score, the teams, the result,
 * the player's goals with their minute, the kilometres and, outdoors, the
 * pitch with where the player was, asked once of the API; a match indoors
 * without its match yet shows the sport's tile, never an empty map.
 */
import type {
  FeedPost as ApiFeedPost,
  MatchPost,
  Session,
} from "@shaperoute/shared-types";
import matchPost from "@shaperoute/shared-types/fixtures/match-post.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, render, screen } from "@testing-library/react-native";

import { answers as answering, apiError } from "../account/testing";
import { goalsLine, matchPostLabel, resultWord } from "../match/MatchPostTile";
import { forgetMatchPosts } from "../match/useMatchPost";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { FeedPost } from "./FeedPost";
import { shownPost } from "./feedPosts";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system");

const fetchSpy = jest.spyOn(globalThis, "fetch");
/** The fake answers, as the global fetch takes them. */
const answers = (...list: Parameters<typeof answering>) =>
  answering(...list) as unknown as typeof fetch;
const hidden = { includeHiddenElements: true };
const OUTDOORS = matchPost as MatchPost;
const INDOORS: MatchPost = {
  ...OUTDOORS,
  indoor: true,
  format: null,
  pitch: null,
  heat: null,
};

function post(id: string, activity: string, lined: boolean): ApiFeedPost {
  return {
    id,
    title: "Thursday match",
    started_at: "2026-12-04T19:00:00Z",
    published_at: "2026-12-04T21:00:00Z",
    place: null,
    shape: null,
    word: null,
    style: null,
    route_title: null,
    distance_m: 5_400,
    duration_s: 4_200,
    score: null,
    fidelity: null,
    activity,
    track_preview: lined
      ? [
          [46.067, 11.121],
          [46.0675, 11.1215],
        ]
      : [],
    author: { public_id: "ada", username: "ada_plays" },
  } as ApiFeedPost;
}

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

async function inDoor(children: React.ReactNode) {
  await render(
    <FollowsContext.Provider value={follows()}>{children}</FollowsContext.Provider>,
  );
  await act(async () => {});
}

beforeEach(() => {
  forgetMatchPosts();
  fetchSpy.mockReset();
});

afterAll(() => {
  fetchSpy.mockRestore();
});

test("the words of the tile", () => {
  expect(resultWord({ score_us: 4, score_them: 2 })).toBe("Won");
  expect(resultWord({ score_us: 1, score_them: 3 })).toBe("Lost");
  expect(resultWord({ score_us: 2, score_them: 2 })).toBe("Tied");
  expect(goalsLine([24, null])).toBe("⚽ 24'  ⚽");
  expect(goalsLine([])).toBe("");
  expect(matchPostLabel({ ...INDOORS, goals: [24, null] })).toBe(
    "Bar Sport 4, Real Stazione 2, Won. Goal 24', Goal.",
  );
  expect(matchPostLabel({ ...INDOORS, team: null, opponent: null, goals: [] })).toBe(
    "Us 4, Them 2, Won.",
  );
});

test("a match outdoors shows its score, teams, goals and pitch in place of its line", async () => {
  fetchSpy.mockImplementation(answers({ status: 200, body: matchPost }));
  await inDoor(
    <FeedPost
      post={shownPost(post("m1", "football", true))}
      width={360}
      onOpen={jest.fn()}
    />,
  );
  expect(String(fetchSpy.mock.calls[0][0])).toBe("http://api/drawings/m1/match");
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
  expect(screen.getByTestId("match-post-pitch", hidden)).toBeTruthy();
  expect(
    screen.getByLabelText("Bar Sport 4, Real Stazione 2, Won. Goal 24', Goal."),
  ).toBeTruthy();
});

test("a match indoors shows its estimate and no pitch", async () => {
  fetchSpy.mockImplementation(answers({ status: 200, body: INDOORS }));
  await inDoor(
    <FeedPost
      post={shownPost(post("i1", "football", false))}
      width={360}
      onOpen={jest.fn()}
    />,
  );
  expect(screen.getByTestId("match-post-tile", hidden)).toHaveTextContent(/Indoors/);
  expect(screen.getByTestId("match-post-facts", hidden)).toHaveTextContent(
    /\(estimate\) · 1:10:00/,
  );
  expect(screen.queryByTestId("match-post-pitch", hidden)).toBeNull();
  // No figure in the corner: there is no line.
  expect(screen.queryByTestId("feed-photo-thumb", hidden)).toBeNull();
});

test("a match indoors without its match shows the sport's tile", async () => {
  fetchSpy.mockImplementation(answers({ status: 404, body: apiError("not_found") }));
  await inDoor(
    <FeedPost
      post={shownPost(post("i2", "futsal", false))}
      width={360}
      onOpen={jest.fn()}
    />,
  );
  expect(screen.getByTestId("indoor-tile", hidden)).toBeTruthy();
  expect(screen.queryByTestId("match-post-tile", hidden)).toBeNull();
});

test.each([
  ["a 404", () => answers({ status: 404, body: apiError("not_found") })],
  ["a server error", () => answers({ status: 500, body: apiError("internal_error") })],
  [
    "no network",
    () =>
      (() => Promise.reject(new TypeError("Network request failed"))) as typeof fetch,
  ],
])(
  "with %s from the new endpoint a match outdoors keeps its map, as before",
  async (_name, answer) => {
    fetchSpy.mockImplementation(answer());
    await inDoor(
      <FeedPost
        post={shownPost(post("o1", "football", true))}
        width={360}
        onOpen={jest.fn()}
      />,
    );
    expect(String(fetchSpy.mock.calls[0][0])).toBe("http://api/drawings/o1/match");
    expect(screen.getByTestId("feed-drawing", hidden)).toBeTruthy();
    expect(screen.queryByTestId("match-post-tile", hidden)).toBeNull();
    // The card's words and boxes stay as they were.
    expect(screen.getByText("Thursday match")).toBeTruthy();
  },
);

test("a run of another sport asks for no match", async () => {
  await inDoor(
    <FeedPost
      post={shownPost(post("r1", "running", true))}
      width={360}
      onOpen={jest.fn()}
    />,
  );
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(screen.queryByTestId("match-post-tile", hidden)).toBeNull();
});
