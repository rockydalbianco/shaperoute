/**
 * The post of a basketball, tennis or padel match (TASK-552 part L, the
 * user's «Sì, così» of 2026-12-17): in the Feed and on the post's page its
 * tile with the score, the result, the teams, the sets of tennis and padel
 * or the player's own points of basketball and the kilometres, asked once
 * of its own endpoint; a match indoors without its match yet shows the
 * sport's tile, never an empty map. Outdoors, basketball and tennis draw
 * the half court with its heat map beside the score (part J2).
 */
import type {
  FeedPost as ApiFeedPost,
  CourtMatchPost,
  Session,
} from "@shaperoute/shared-types";
import courtPost from "@shaperoute/shared-types/fixtures/court-match-post.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, render, screen } from "@testing-library/react-native";

import { answers as answering, apiError } from "../account/testing";
import {
  courtHeatOf,
  courtMatchPostLabel,
  courtSetsLine,
} from "../match/CourtMatchPostTile";
import { forgetCourtMatchPosts } from "../match/useCourtMatchPost";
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
const TENNIS = courtPost as CourtMatchPost;
// Without the court and heat map of part J1, which padel never has.
const { court: _court, heat: _heat, ...PLAIN } = TENNIS;
const BASKETBALL: CourtMatchPost = {
  ...PLAIN,
  activity: "basketball",
  indoor: true,
  format: null,
  team: "Bar Sport",
  opponent: "Real Stazione",
  score_us: 58,
  score_them: 52,
  sets: null,
  points: 8,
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
  forgetCourtMatchPosts();
  forgetMatchPosts();
  fetchSpy.mockReset();
});

afterAll(() => {
  fetchSpy.mockRestore();
});

test("the words of the tile", () => {
  expect(courtSetsLine(TENNIS)).toBe("6-4 3-6 7-6");
  expect(courtSetsLine(BASKETBALL)).toBeNull();
  expect(courtSetsLine({ sets: [] })).toBeNull();
  expect(courtMatchPostLabel(TENNIS)).toBe(
    "Luca / Marta 2, Circolo Lago 1, Won. 6-4 3-6 7-6.",
  );
  expect(courtMatchPostLabel(BASKETBALL)).toBe(
    "Bar Sport 58, Real Stazione 52, Won. Points scored 8.",
  );
  expect(
    courtMatchPostLabel({ ...BASKETBALL, team: null, opponent: null, score_us: 40 }),
  ).toBe("Us 40, Them 52, Lost. Points scored 8.");
});

test.each(["tennis", "padel"])(
  "a match of %s shows its sets won, result, teams and sets in place of its line",
  async (sport) => {
    fetchSpy.mockImplementation(
      answers({ status: 200, body: { ...PLAIN, activity: sport } }),
    );
    await inDoor(
      <FeedPost
        post={shownPost(post("t1", sport, true))}
        width={360}
        onOpen={jest.fn()}
      />,
    );
    expect(String(fetchSpy.mock.calls[0][0])).toBe(
      "http://api/drawings/t1/court-match",
    );
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("court-match-post-score", hidden)).toHaveTextContent(
      "2 – 1",
    );
    expect(screen.getByTestId("court-match-post-tile", hidden)).toHaveTextContent(
      /Won/,
    );
    expect(screen.getByTestId("court-match-post-teams", hidden)).toHaveTextContent(
      "Luca / Marta – Circolo Lago",
    );
    expect(screen.getByTestId("court-match-post-sets", hidden)).toHaveTextContent(
      "6-4 3-6 7-6",
    );
    expect(screen.queryByTestId("court-match-post-points", hidden)).toBeNull();
    expect(screen.getByTestId("court-match-post-facts", hidden)).toHaveTextContent(
      "5.40 km · 1:10:00",
    );
    expect(screen.queryByTestId("feed-drawing", hidden)).toBeNull();
  },
);

test("a tennis match with its court draws its heat map beside the score", async () => {
  fetchSpy.mockImplementation(answers({ status: 200, body: TENNIS }));
  await inDoor(
    <FeedPost
      post={shownPost(post("t2", "tennis", true))}
      width={360}
      onOpen={jest.fn()}
    />,
  );
  expect(screen.getByTestId("court-match-post-score", hidden)).toHaveTextContent(
    "2 – 1",
  );
  expect(screen.getByTestId("court-match-post-court", hidden)).toBeTruthy();
  for (let i = 0; i < 6; i += 1) {
    expect(screen.getByTestId(`court-heat-zone-${i}`, hidden)).toBeTruthy();
  }
  expect(screen.queryByTestId("court-heat-zone-6", hidden)).toBeNull();
});

test("the heat map only outdoors, of basketball or tennis, with its court", () => {
  expect(courtHeatOf(TENNIS)).toEqual(TENNIS.heat);
  expect(courtHeatOf(PLAIN)).toBeNull();
  expect(courtHeatOf({ ...TENNIS, indoor: true })).toBeNull();
  expect(courtHeatOf({ ...TENNIS, activity: "padel" })).toBeNull();
  expect(courtHeatOf({ ...TENNIS, court: undefined })).toBeNull();
  expect(
    courtHeatOf({ ...BASKETBALL, indoor: false, court: TENNIS.court, heat: [1, 2, 3] }),
  ).toEqual([1, 2, 3]);
});

test("a basketball match indoors shows its points and its estimate", async () => {
  fetchSpy.mockImplementation(answers({ status: 200, body: BASKETBALL }));
  await inDoor(
    <FeedPost
      post={shownPost(post("b1", "basketball", false))}
      width={360}
      onOpen={jest.fn()}
    />,
  );
  expect(screen.getByTestId("court-match-post-score", hidden)).toHaveTextContent(
    "58 – 52",
  );
  expect(screen.getByTestId("court-match-post-tile", hidden)).toHaveTextContent(
    /Indoors/,
  );
  expect(screen.getByTestId("court-match-post-points", hidden)).toHaveTextContent(
    "Points scored8",
  );
  expect(screen.queryByTestId("court-match-post-sets", hidden)).toBeNull();
  expect(screen.getByTestId("court-match-post-facts", hidden)).toHaveTextContent(
    /\(estimate\) · 1:10:00/,
  );
  expect(
    screen.getByLabelText("Bar Sport 58, Real Stazione 52, Won. Points scored 8."),
  ).toBeTruthy();
  // No figure in the corner: there is no line.
  expect(screen.queryByTestId("feed-photo-thumb", hidden)).toBeNull();
});

test("a match indoors without its match shows the sport's tile", async () => {
  fetchSpy.mockImplementation(answers({ status: 404, body: apiError("not_found") }));
  await inDoor(
    <FeedPost
      post={shownPost(post("p2", "padel", false))}
      width={360}
      onOpen={jest.fn()}
    />,
  );
  expect(screen.getByTestId("indoor-tile", hidden)).toBeTruthy();
  expect(screen.queryByTestId("court-match-post-tile", hidden)).toBeNull();
});

test.each([
  ["a 404", () => answers({ status: 404, body: apiError("not_found") })],
  ["a server error", () => answers({ status: 500, body: apiError("internal_error") })],
  [
    "no network",
    () =>
      (() => Promise.reject(new TypeError("Network request failed"))) as typeof fetch,
  ],
])("with %s a match outdoors keeps its map, as before", async (_name, answer) => {
  fetchSpy.mockImplementation(answer());
  await inDoor(
    <FeedPost
      post={shownPost(post("o1", "tennis", true))}
      width={360}
      onOpen={jest.fn()}
    />,
  );
  expect(screen.getByTestId("feed-drawing", hidden)).toBeTruthy();
  expect(screen.queryByTestId("court-match-post-tile", hidden)).toBeNull();
  expect(screen.getByText("Thursday match")).toBeTruthy();
});

test("football asks only its own endpoint, and a run neither", async () => {
  fetchSpy.mockImplementation(answers({ status: 404, body: apiError("not_found") }));
  await inDoor(
    <FeedPost
      post={shownPost(post("f1", "football", true))}
      width={360}
      onOpen={jest.fn()}
    />,
  );
  expect(fetchSpy.mock.calls.map(([url]) => String(url))).toEqual([
    "http://api/drawings/f1/match",
  ]);
  fetchSpy.mockReset();
  await inDoor(
    <FeedPost
      post={shownPost(post("r1", "running", true))}
      width={360}
      onOpen={jest.fn()}
    />,
  );
  expect(fetchSpy).not.toHaveBeenCalled();
});
