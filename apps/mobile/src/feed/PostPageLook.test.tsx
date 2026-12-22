/**
 * The page of a post in the black-and-yellow look (TASK-666 part C3,
 * ADR-0485): the yellow glow at its top, under everything; its title and
 * its numbers bold; «Edit & run» as the look's pill at its foot. Off, the
 * page is as it was: `PostPage.test.tsx` holds, and there is no glow.
 */
import drawingDetails from "@shaperoute/shared-types/fixtures/drawing-details.json";
import feed from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { FeedPost as Post, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import type { AccountState } from "../account/useAccount";
import { FollowsContext } from "../social/followsDoor";
import { ReactionsContext, type ReactionsDoor } from "../social/reactionsDoor";
import { color, font, fontWeight, paletteIn, tone } from "../theme/tokens";
import { glowRings } from "../ui/Glow";
import { pillColours } from "../ui/PillButton";
import { EditRunContext } from "./editRunDoor";
import { forgetFeedMaps } from "./FeedMaps";
import { shownPost } from "./feedPosts";
import { PostPage } from "./PostPage";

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

jest.mock("expo-file-system");
// The figures of the post only: its gear line (TASK-486) is gear/PostGear's.
jest.mock("../gear/PostGear", () => ({
  ...jest.requireActual("../gear/PostGear"),
  PostGear: () => null,
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const { turnLook } = jest.requireMock<{ turnLook: (on: boolean) => void }>(
  "../theme/blackYellow",
);

const URL = "http://api";
const signedIn: AccountState = { status: "signedIn", session: session as Session };
const MINE = feed.posts[0] as Post;
const OTHERS = {
  ...MINE,
  author: {
    public_id: "3b9d2e10-7c4a-4f8e-a1d6-5e2f9c0b7a44",
    username: "adam.trento",
  },
} as Post;
const HIDDEN = { includeHiddenElements: true };

/** No reactions to read, as on a page shown alone. */
const NO_REACTIONS: ReactionsDoor = {
  of: async () => null,
  leave: async () => null,
  remove: async () => null,
};

async function show(post: Post) {
  const onClose = jest.fn();
  const edit = jest.fn();
  await render(
    <FollowsContext.Provider
      value={{
        apiUrl: URL,
        account: { state: signedIn, sessionEnded: jest.fn() },
        openProfile: jest.fn(),
      }}
    >
      <ReactionsContext.Provider value={NO_REACTIONS}>
        <EditRunContext.Provider
          value={(line) => (line.length >= 2 ? edit : undefined)}
        >
          <PostPage post={shownPost(post)} onClose={onClose} />
        </EditRunContext.Provider>
      </ReactionsContext.Provider>
    </FollowsContext.Provider>,
  );
  await screen.findByText("Sunday heart by the river");
  return { onClose, edit };
}

let fetchSpy: jest.SpyInstance;

beforeEach(() => {
  turnLook(true);
  forgetFeedMaps();
  // GET /drawings/{id} answers the post whole, without the run's figures.
  fetchSpy = jest
    .spyOn(global, "fetch")
    .mockImplementation(async () => Response.json({ ...drawingDetails, stats: null }));
});

afterEach(() => {
  fetchSpy.mockRestore();
});

test("the top of a post's page has the yellow glow, in the Feed's colour", async () => {
  await show(OTHERS);
  expect(screen.getByTestId("post-glow", HIDDEN)).toBeOnTheScreen();
  const rings = glowRings(color.section.feed, color.background);
  rings.forEach((ring, at) => {
    expect(screen.getByTestId(`post-glow-ring-${at}`, HIDDEN)).toHaveStyle({
      backgroundColor: ring.colour,
    });
  });
});

test("the glow is under everything: it takes no touch and moves nothing", async () => {
  await show(OTHERS);
  const glow = screen.getByTestId("post-glow", HIDDEN);
  expect(glow.props.pointerEvents).toBe("none");
  // Out of the page's flow: the bar and what scrolls stand where they stood.
  expect(StyleSheet.flatten(glow.props.style)).toMatchObject({
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  });
  // Laid first, so «‹», the author and the drawing are drawn over it.
  expect(glow.parent?.children[0]).toBe(glow);
  // A screen reader passes it by.
  expect(screen.queryByTestId("post-glow")).toBeNull();
  // And the page still closes from «‹».
  expect(screen.getByTestId("post-back")).toBeOnTheScreen();
});

test("the title and the numbers of the summary are bold, each under its name", async () => {
  await show(OTHERS);
  expect(screen.getByText("Sunday heart by the river")).toHaveStyle({
    fontSize: font.heading.fontSize,
    fontWeight: fontWeight.bold,
  });
  const summary = within(screen.getByTestId("post-summary"));
  for (const value of ["4.00 km", "19:00", "4:45 /km"]) {
    expect(summary.getByText(value)).toHaveStyle({
      fontSize: font.heading.fontSize,
      fontWeight: fontWeight.bold,
      color: color.text,
    });
  }
  // One thing for a screen reader, as before: «Distance: 4.00 km».
  expect(summary.getByLabelText(/: 4\.00 km$/)).toBeOnTheScreen();
});

test("at the foot «Edit & run» is the look's pill, and still opens the editor", async () => {
  const { onClose, edit } = await show(OTHERS);
  const colours = pillColours("secondary", paletteIn(tone, true));
  expect(
    StyleSheet.flatten(screen.getByTestId("post-edit-run").props.style),
  ).toMatchObject({ borderColor: colours.edge });
  await fireEvent.press(screen.getByTestId("post-edit-run"));
  // The page goes first, then the editor (TASK-410).
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(edit).toHaveBeenCalledTimes(1);
});

test("with the look off there is no glow", async () => {
  turnLook(false);
  await show(OTHERS);
  expect(screen.queryByTestId("post-glow", HIDDEN)).toBeNull();
  expect(screen.getByTestId("post-summary")).toBeOnTheScreen();
  expect(screen.getByTestId("post-edit-run")).toBeOnTheScreen();
});
