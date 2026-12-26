/**
 * «Feed» up to date by itself (TASK-679): a run published from anywhere is in
 * it without a pull, and the app back from the background after 15 minutes
 * reads it again, with nobody's reading moved.
 */
import page from "@shaperoute/shared-types/fixtures/feed.json";
import planPost from "@shaperoute/shared-types/fixtures/my-plan-post.json";
import routinePost from "@shaperoute/shared-types/fixtures/my-routine-post.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  FeedPost,
  GymPlanPosted,
  Session,
  StretchRoutinePosted,
} from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { AppState, type AppStateStatus, Text } from "react-native";

import { PhotoViewer } from "../feed/PhotoViewer";
import { PlanPostDetail } from "../feed/PlanPostDetail";
import { PostReactions } from "../feed/PostReactions";
import { PostViewer } from "../feed/PostViewer";
import { RoutinePostDetail } from "../feed/RoutinePostDetail";
import { FEED_OLD_MS, forgetFeed } from "../feed/useFeed";
import { tellDrawingsPublished } from "../social/drawingOutbox";
import { FollowsContext } from "../social/followsDoor";
import { useDrawingReactions } from "../social/useDrawingReactions";
import { SheetModal } from "../ui/SheetModal";
import { FeedScreen } from "./FeedScreen";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
// The tab chosen, kept in memory instead of a file.
jest.mock("../feed/feedTabChoice", () => ({
  loadFeedTab: jest.fn(() => "all"),
  saveFeedTab: jest.fn(),
}));

const API = "http://api";
const ALL = "/feed?filter=all";
const FOLLOWING = "/feed?filter=following";
const [FIRST] = page.posts as FeedPost[];
/** Published while the Feed was open. */
const NEW_RUN: FeedPost = { ...FIRST, id: "new-run", title: "Evening star" };
const FOLLOWED: FeedPost = { ...FIRST, id: "followed", title: "Followed heart" };

let clock = 0;
const now = () => clock;
/** What the API has for «All». */
let posts: FeedPost[] = [];
let fetchSpy: jest.SpiedFunction<typeof fetch>;
let appSpy: jest.SpiedFunction<typeof AppState.addEventListener>;
/** Who listens to the app going and coming back. */
const listening = new Set<(next: AppStateStatus) => void>();

beforeEach(() => {
  forgetFeed();
  listening.clear();
  clock = Date.parse("2026-12-24T22:00:00Z");
  posts = [FIRST];
  fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url === `${API}${ALL}`) {
      return Response.json({ posts, next: null, filter: "all" });
    }
    if (url === `${API}${FOLLOWING}`) {
      return Response.json({
        posts: [FOLLOWED],
        next: null,
        filter: "following",
        follows_anyone: true,
      });
    }
    return Response.json(
      { error: { code: "http_error", message: url } },
      { status: 404 },
    );
  });
  appSpy = jest
    .spyOn(AppState, "addEventListener")
    .mockImplementation((type, listener) => {
      const heard = listener as (next: AppStateStatus) => void;
      if (type === "change") {
        listening.add(heard);
      }
      return { remove: () => listening.delete(heard) } as never;
    });
});

afterEach(() => {
  jest.useRealTimers();
  fetchSpy.mockRestore();
  appSpy.mockRestore();
});

/** The first pages asked, in order. */
function asked(): string[] {
  return fetchSpy.mock.calls
    .map(([url]) => String(url).replace(API, ""))
    .filter((path) => path === ALL || path === FOLLOWING);
}

const nothing = () => {};

/** The bar of the six reactions, up over a post while `open`. */
function ReactionsBar({ open }: { open: boolean }) {
  const reactions = useDrawingReactions(FIRST.id);
  return (
    <PostReactions
      reactions={reactions}
      open={open}
      row={null}
      onClose={nothing}
      onSuperLiked={nothing}
    />
  );
}

/** What a card opens over the Feed, open and closed, as its card draws it. */
const OPEN_OVER: [string, (open: boolean) => ReactNode][] = [
  [
    "a sheet",
    (open) =>
      open && (
        <SheetModal visible onRequestClose={nothing}>
          <Text>A comment half written</Text>
        </SheetModal>
      ),
  ],
  [
    "a post on the whole screen",
    (open) =>
      open && (
        <PostViewer
          pages={[{ kind: "activity", node: <Text>Its streets</Text> }]}
          start={0}
          drawingId={FIRST.id}
          onClose={nothing}
        />
      ),
  ],
  [
    "a photo on the whole screen",
    (open) =>
      open && (
        <PhotoViewer
          source={{ uri: `${API}/photo`, headers: {} }}
          drawingId={FIRST.id}
          n={1}
          onClose={nothing}
        />
      ),
  ],
  [
    "a plan",
    (open) => (
      <PlanPostDetail
        page={open ? "plan" : null}
        plan={planPost.plan as GymPlanPosted}
        mine={false}
        drawingId={FIRST.id}
        onCopied={nothing}
        onClose={nothing}
      />
    ),
  ],
  [
    "a routine",
    (open) => (
      <RoutinePostDetail
        open={open}
        routine={routinePost.routine as StretchRoutinePosted}
        mine={false}
        drawingId={FIRST.id}
        onClose={nothing}
      />
    ),
  ],
  ["the reactions", (open) => <ReactionsBar open={open} />],
];

/** «Feed», with `over` drawn as a card draws what it opens. */
function Feed({ over = null }: { over?: ReactNode }) {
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
      <FeedScreen onOpen={() => {}} now={now} />
      {over}
    </FollowsContext.Provider>
  );
}

/** «All» read and on the screen; then `NEW_RUN` is published. */
async function openFeed() {
  const shown = await render(<Feed />);
  await screen.findByText("Sunday heart by the river");
  expect(asked()).toEqual([ALL]);
  fetchSpy.mockClear();
  posts = [NEW_RUN, FIRST];
  return shown;
}

/** The app goes through `states`, one after the other. */
async function goes(...states: AppStateStatus[]) {
  await act(async () => {
    for (const state of states) {
      for (const heard of [...listening]) {
        heard(state);
      }
    }
  });
}

/** The app closed for `ms`, then opened again. */
async function away(ms: number) {
  await goes("inactive", "background");
  clock += ms;
  await goes("inactive", "active");
}

/** `ms` go by, on the fake timers. */
async function passes(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

async function scrollTo(y: number) {
  await fireEvent.scroll(screen.getByTestId("feed-list"), {
    nativeEvent: { contentOffset: { x: 0, y } },
  });
}

test("a run published comes without a pull; two told together are read once", async () => {
  await openFeed();
  jest.useFakeTimers();
  await act(async () => {
    tellDrawingsPublished();
    tellDrawingsPublished();
  });
  await passes(1000);
  expect(asked()).toEqual([ALL, FOLLOWING]);
  jest.useRealTimers();
  expect(await screen.findByText("Evening star")).toBeOnTheScreen();
  expect(asked()).toHaveLength(2);
});

test("a run published while a comment is being written waits for its sheet to go", async () => {
  const [[, sheet]] = OPEN_OVER;
  const { rerender } = await openFeed();
  await rerender(<Feed over={sheet(true)} />);
  jest.useFakeTimers();
  await act(async () => tellDrawingsPublished());
  await passes(5000);
  expect(asked()).toEqual([]);
  await rerender(<Feed over={sheet(false)} />);
  await passes(1000);
  expect(asked()).toEqual([ALL, FOLLOWING]);
});

test("a run published while something else has the screen is there when the Feed is back", async () => {
  const { unmount } = await openFeed();
  await unmount();
  tellDrawingsPublished();
  const again = await render(<Feed />);
  expect(await screen.findByText("Evening star")).toBeOnTheScreen();
  expect(asked()).toEqual([ALL]);
  // With nothing published since, it shows what it had.
  await again.unmount();
  await render(<Feed />);
  expect(screen.getByText("Evening star")).toBeOnTheScreen();
  expect(asked()).toEqual([ALL]);
});

test("back after 15 minutes the Feed is read again; sooner, or from behind a panel, it is not", async () => {
  await openFeed();
  await away(FEED_OLD_MS - 1);
  expect(asked()).toEqual([]);
  clock += 1;
  await goes("inactive", "active");
  expect(asked()).toEqual([]);
  await away(0);
  expect(asked()).toEqual([ALL]);
  expect(await screen.findByText("Evening star")).toBeOnTheScreen();
});

test("further down somebody is reading: nothing moves until the app is back at the top", async () => {
  await openFeed();
  await scrollTo(300);
  await away(FEED_OLD_MS);
  await scrollTo(0);
  expect(asked()).toEqual([]);
  await away(0);
  expect(asked()).toEqual([ALL]);
});

test.each(OPEN_OVER)(
  "under %s the Feed waits for it to leave, then is read again",
  async (_what, over) => {
    const { rerender } = await openFeed();
    await rerender(<Feed over={over(true)} />);
    await away(FEED_OLD_MS);
    // Its card could go, and take it away from who is looking at it.
    expect(asked()).toEqual([]);
    jest.useFakeTimers();
    await rerender(<Feed over={over(false)} />);
    await passes(999);
    expect(asked()).toEqual([]);
    await passes(1);
    expect(asked()).toEqual([ALL]);
    jest.useRealTimers();
    expect(await screen.findByText("Evening star")).toBeOnTheScreen();
  },
);

test("what a closing starts from its card comes first: the sheet after the heart", async () => {
  const [[, sheet]] = OPEN_OVER;
  const { rerender } = await openFeed();
  await rerender(<Feed over={<ReactionsBar open />} />);
  await away(FEED_OLD_MS);
  jest.useFakeTimers();
  // On iOS the sheet of the super like comes up once the bar is down.
  await rerender(<Feed over={<ReactionsBar open={false} />} />);
  await passes(500);
  await rerender(<Feed over={sheet(true)} />);
  await passes(5000);
  expect(asked()).toEqual([]);
  await rerender(<Feed over={sheet(false)} />);
  await passes(1000);
  expect(asked()).toEqual([ALL]);
});

test("the tab not on the screen waits until it is, and is read once", async () => {
  await openFeed();
  await fireEvent.press(screen.getByText("Following"));
  await screen.findByText("Followed heart");
  await fireEvent.press(screen.getByText("All"));
  fetchSpy.mockClear();
  await away(FEED_OLD_MS);
  expect(asked()).toEqual([ALL]);
  await fireEvent.press(screen.getByText("Following"));
  expect(asked()).toEqual([ALL, FOLLOWING]);
  await screen.findByText("Followed heart");
  await fireEvent.press(screen.getByText("All"));
  await fireEvent.press(screen.getByText("Following"));
  expect(asked()).toEqual([ALL, FOLLOWING]);
});
