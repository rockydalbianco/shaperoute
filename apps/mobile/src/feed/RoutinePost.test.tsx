/**
 * A stretching routine posted, in the Feed (TASK-466 part EB, ADR-0378, the
 * user's «Sì, così» of 2026-11-26): the tile with «Stretching routine», the
 * name, «10 min · 8 exercises» and the first figures; the routine whole when
 * tapped, «Quad stretch · 60 s each side»; «Do this routine» starts it as a
 * stretching session; «Save to my routines», but not on one's own post,
 * keeps a copy; with 20 routines already, the message.
 */
import feed from "@shaperoute/shared-types/fixtures/feed.json";
import myPost from "@shaperoute/shared-types/fixtures/my-routine-post.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  FeedPost as Post,
  Session,
  StretchRoutinePosted,
} from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { Alert, Platform } from "react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { isFeedPost } from "../api/feed";
import { keepRoutinePost, sendWaitingRoutinePosts } from "../api/routinePosts";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { MY_ROUTINE_KEY } from "../stretch/MyRoutines";
import { forgetRoutines, keepRoutine, routinesOf } from "../stretch/routineStore";
import { startCategorySession } from "../stretchSport/StretchSessionHost";
import { FeedPost } from "./FeedPost";
import { forgetFeedMaps } from "./FeedMaps";
import { shownPost } from "./feedPosts";
import { routineItemText } from "./RoutinePostDetail";
import { routineLine } from "./RoutinePostTile";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
// What the sheet was told to call when it has gone: the test says when.
const mockGone: { current: (() => void) | undefined } = { current: undefined };
jest.mock("react-native/Libraries/Modal/Modal", () => ({
  __esModule: true,
  default: ({
    visible,
    onDismiss,
    children,
  }: {
    visible?: boolean;
    onDismiss?: () => void;
    children?: unknown;
  }) => {
    if (onDismiss !== undefined) {
      mockGone.current = onDismiss;
    }
    return visible === true ? children : null;
  },
}));
jest.mock("../stretchSport/StretchSessionHost", () => ({
  startCategorySession: jest.fn(),
}));
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const OWNER = (session as Session).user.id;
const ROUTINE = myPost.routine as StretchRoutinePosted;
const OWN = feed.posts[0] as Post;
const ADAM = {
  public_id: "3b9d2e10-7c4a-4f8e-a1d6-5e2f9c0b7a44",
  username: "adam.trento",
};
/** A routine posted, as GET /feed gives it to an app that says `routines`. */
function routinePost(author = ADAM, routine: StretchRoutinePosted = ROUTINE): Post {
  return {
    ...OWN,
    id: myPost.id,
    author,
    title: null,
    place: null,
    shape: null,
    distance_m: 0,
    duration_s: 0,
    score: null,
    fidelity: null,
    activity: undefined,
    photos: [],
    track_preview: [],
    description: myPost.description,
    source: "routine",
    plan: null,
    routine,
  } as unknown as Post;
}

/** The API: what is asked and kept, nothing else. */
const sent: { url: string; init?: RequestInit }[] = [];
function api(url: string, init?: RequestInit): Promise<Response> {
  sent.push({ url: String(url), init });
  if (init?.method === "PUT") {
    const key = String(url).split("/").at(-1);
    return Promise.resolve(
      Response.json(
        { ...JSON.parse(String(init.body)), key, position: 0 },
        { status: 201 },
      ),
    );
  }
  if (String(url).endsWith("/me/stretch-routines")) {
    return Promise.resolve(Response.json({ routines: [] }));
  }
  return Promise.resolve(Response.json({}, { status: 404 }));
}

async function show(post: Post) {
  await render(
    <FollowsContext.Provider
      value={
        {
          apiUrl: "http://api",
          account: {
            state: { status: "signedIn", session: session as Session },
            sessionEnded: jest.fn(),
          },
          openProfile: jest.fn(),
        } as unknown as FollowsDoor
      }
    >
      <ActivitiesContext.Provider
        value={{ owner: OWNER, total: 0, list: [] } as unknown as ActivitiesDoor}
      >
        <FeedPost post={shownPost(post)} width={358} onOpen={jest.fn()} />
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>,
  );
  await act(async () => {});
}

const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
const start = startCategorySession as jest.Mock;
const realOS = Platform.OS;

afterEach(() => {
  Platform.OS = realOS;
});

beforeEach(() => {
  files.clear();
  forgetRoutines();
  forgetFeedMaps();
  alert.mockClear();
  start.mockClear();
  sent.length = 0;
  global.fetch = jest.fn(api) as unknown as typeof fetch;
});

test("the Feed reads a routine posted as the API sends it: no activity, no line", () => {
  // GET /feed gives `activity: null` to a drawing without a run.
  const sent = { ...routinePost(), activity: null } as unknown as Post;
  expect(isFeedPost(sent)).toBe(true);
  expect(sent.activity).toBeUndefined();
  // Any other drawing without an activity is still refused.
  expect(isFeedPost({ ...OWN, activity: null })).toBe(false);
});

test("the tile says the routine: its name, minutes and exercises, the figures", async () => {
  await show(routinePost());
  const tile = screen.getByTestId("routine-tile");
  expect(within(tile).getByText("STRETCHING ROUTINE")).toBeOnTheScreen();
  expect(within(tile).getByText("After the long run")).toBeOnTheScreen();
  expect(within(tile).getByText(routineLine(ROUTINE))).toBeOnTheScreen();
  expect(routineLine(ROUTINE)).toMatch(/^\d+ min · 8 exercises$/);
  // The author's line, above.
  expect(within(tile).getByText(myPost.description)).toBeOnTheScreen();
  expect(
    screen.getAllByTestId("routine-tile-figure", { includeHiddenElements: true }),
  ).toHaveLength(5);
  // Never run: no map, no numbers.
  expect(screen.queryByTestId("feed-post")).toBeNull();
});

test("tapped, the routine opens whole, each exercise with its hold", async () => {
  await show(routinePost());
  await fireEvent.press(screen.getByTestId("routine-tile-open"));
  const page = screen.getByTestId("routine-detail");
  expect(within(page).getAllByTestId("routine-detail-item")).toHaveLength(8);
  expect(within(page).getByText("Quad stretch · 60 s each side")).toBeOnTheScreen();
  expect(within(page).getByText("Forward fold · 20 s")).toBeOnTheScreen();
  expect(within(page).getByTestId("routine-detail-start")).toHaveTextContent(
    "Do this routine",
  );
  expect(within(page).getByTestId("routine-detail-save")).toHaveTextContent(
    "Save to my routines",
  );
});

test("«Do this routine» on iOS waits for the sheet to go, then starts the session", async () => {
  Platform.OS = "ios";
  await show(routinePost());
  await fireEvent.press(screen.getByTestId("routine-tile-open"));
  await fireEvent.press(screen.getByTestId("routine-detail-start"));
  expect(screen.queryByTestId("routine-detail")).toBeNull();
  expect(start).not.toHaveBeenCalled();
  await act(async () => {
    mockGone.current?.();
  });
  expect(start).toHaveBeenCalledTimes(1);
  const [key, minutes, exercises] = start.mock.calls[0];
  expect(key).toBe(MY_ROUTINE_KEY);
  expect(minutes).toBeGreaterThan(0);
  expect(exercises.map((one: { key: string }) => one.key)).toEqual(
    ROUTINE.items.map((item) => item.exercise),
  );
  expect(exercises[0].seconds).toBe(60);
  // Gone again later: nothing more starts.
  await act(async () => {
    mockGone.current?.();
  });
  expect(start).toHaveBeenCalledTimes(1);
});

test("«Do this routine» on Android starts the session at once", async () => {
  Platform.OS = "android";
  await show(routinePost());
  await fireEvent.press(screen.getByTestId("routine-tile-open"));
  await fireEvent.press(screen.getByTestId("routine-detail-start"));
  expect(screen.queryByTestId("routine-detail")).toBeNull();
  expect(start).toHaveBeenCalledTimes(1);
});

test("«Save to my routines» keeps a copy among one's own and says so", async () => {
  await show(routinePost());
  await fireEvent.press(screen.getByTestId("routine-tile-open"));
  await fireEvent.press(screen.getByTestId("routine-detail-save"));
  await act(async () => {});
  const [kept] = routinesOf(OWNER);
  expect(kept.name).toBe(ROUTINE.name);
  expect(kept.items).toEqual(ROUTINE.items);
  expect(screen.queryByTestId("routine-detail")).toBeNull();
  expect(screen.getByTestId("routine-added")).toHaveTextContent(
    "Added to your routines",
  );
  expect(
    sent.some(
      (one) => one.url.includes("/me/stretch-routines/") && one.init?.method === "PUT",
    ),
  ).toBe(true);
});

test("with 20 routines already, the message and no copy", async () => {
  for (let i = 0; i < 20; i += 1) {
    keepRoutine(OWNER, null, { name: `R${i}`, items: ROUTINE.items }, 1000 + i);
  }
  await show(routinePost());
  await fireEvent.press(screen.getByTestId("routine-tile-open"));
  await fireEvent.press(screen.getByTestId("routine-detail-save"));
  expect(alert).toHaveBeenCalledWith(
    "You already have 20 routines: delete one to add this.",
  );
  expect(routinesOf(OWNER)).toHaveLength(20);
  expect(screen.queryByTestId("routine-added")).toBeNull();
});

test("on one's own post there is no «Save to my routines»", async () => {
  await show(routinePost(OWN.author));
  await fireEvent.press(screen.getByTestId("routine-tile-open"));
  expect(screen.queryByTestId("routine-detail-save")).toBeNull();
  expect(screen.getByTestId("routine-detail-start")).toBeOnTheScreen();
  // Not posted from this phone: nothing to delete it with here.
  expect(screen.queryByTestId("routine-detail-delete")).toBeNull();
});

test("one's own post, posted from this phone, can be deleted", async () => {
  keepRoutinePost(OWNER, myPost.key, { routine: ROUTINE, visibility: "everyone" }, 1);
  await sendWaitingRoutinePosts("http://api", "token", OWNER, {
    fetchFn: jest.fn(async () => Response.json(myPost)) as unknown as typeof fetch,
  });
  await show(routinePost(OWN.author));
  await fireEvent.press(screen.getByTestId("routine-tile-open"));
  await fireEvent.press(screen.getByTestId("routine-detail-delete"));
  expect(alert).toHaveBeenCalledWith(
    "Delete this post?",
    "Copies already made stay with whoever made them.",
    expect.anything(),
  );
});

test("an exercise from a newer app is left out, with the line to update", async () => {
  const newer: StretchRoutinePosted = {
    name: "Newer",
    items: [
      { exercise: "quad", seconds: 30 },
      { exercise: "someFuturePose", seconds: 45 },
    ],
  };
  expect(routineItemText(newer.items[1])).toBeNull();
  expect(routineLine(newer)).toBe("1 min · 1 exercises");
  await show(routinePost(ADAM, newer));
  await fireEvent.press(screen.getByTestId("routine-tile-open"));
  expect(screen.getAllByTestId("routine-detail-item")).toHaveLength(1);
  expect(screen.getByTestId("routine-detail-newer")).toBeOnTheScreen();
});

test("a routine none of whose exercises this app knows cannot be started", async () => {
  await show(
    routinePost(ADAM, { name: "Future", items: [{ exercise: "future", seconds: 30 }] }),
  );
  await fireEvent.press(screen.getByTestId("routine-tile-open"));
  expect(screen.queryByTestId("routine-detail-start")).toBeNull();
});
