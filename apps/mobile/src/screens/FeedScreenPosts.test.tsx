/**
 * «Feed» with the drawings the members publish (TASK-118, ADR-0227): the
 * page reads them with the account, opens one whole on a tap, and says
 * so when there are none: the made-up examples are no longer shown
 * (2026-11-22). The ads and the maps are in FeedScreen.test.tsx.
 */
import page from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Drawing, FeedPost, Session } from "@shaperoute/shared-types";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import type { ReactNode } from "react";

import type { AccountState } from "../account/useAccount";
import { apiError } from "../account/testing";
import { SAMPLE_FEED } from "../feed/sampleFeed";
import { forgetOwnGallery } from "../feed/OwnPostMenu";
import { forgetFeed } from "../feed/useFeed";
import { DrawingsContext, useDrawingsDoor } from "../social/drawingsDoor";
import { FollowsContext } from "../social/followsDoor";
import { FeedScreen } from "./FeedScreen";

/**
 * A post with photos opens on the whole screen first (TASK-671): a tap on
 * its activity there closes the viewer and opens the page of the post.
 */
async function fromTheViewerToThePage() {
  const viewer = await screen.findByTestId("post-viewer");
  const activity = within(viewer).getByTestId("post-viewer-activity-tap");
  await fireEvent(activity, "pressIn", { nativeEvent: { pageX: 200, pageY: 400 } });
  await fireEvent.press(activity, { nativeEvent: { pageX: 203, pageY: 402 } });
}

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const API = "http://api";
const SESSION = session as Session;
const SIGNED_IN: AccountState = { status: "signedIn", session: SESSION };
const [STAR, WORD] = page.posts as FeedPost[];

let fetchSpy: jest.SpiedFunction<typeof fetch>;
/** What the API answers to GET /feed. */
let feedAnswer: () => Response | Promise<Response>;

/** What the page asked the API, but for the contest, which it asks as it
 * opens to know whether to show its card (TASK-299). */
function asked(): string[] {
  return (
    fetchSpy.mock.calls
      .map(([url]) => String(url).replace(API, ""))
      // The contest's card, MuW Style (TASK-384), the «Live» row
      // (TASK-468), the «Group runs» row (TASK-309 B2) and, for the «…» of
      // one's own posts, whether «Public gallery» is on (TASK-596) are read
      // beside the feed.
      .filter(
        (path) =>
          path !== "/contests/current" &&
          !path.startsWith("/style") &&
          !path.startsWith("/muw-routes") &&
          !path.startsWith("/lives") &&
          !path.startsWith("/group-runs") &&
          path !== "/me/gallery",
      )
  );
}

/** How many times the page asked whether «Public gallery» is on (TASK-596):
 * once while the app is open, and only with an account. */
function galleryAsked(): number {
  return fetchSpy.mock.calls.filter(([url]) => String(url) === `${API}/me/gallery`)
    .length;
}

function Around({
  children,
  open = () => {},
  openProblem = null,
}: {
  children: ReactNode;
  open?: (drawing: Pick<Drawing, "id">) => void;
  openProblem?: string | null;
}) {
  const doors = useDrawingsDoor();
  return (
    <FollowsContext.Provider
      value={{
        apiUrl: API,
        account: { state: SIGNED_IN, sessionEnded: () => {} },
        openProfile: () => {},
      }}
    >
      <DrawingsContext.Provider value={{ ...doors, open, openProblem }}>
        {children}
      </DrawingsContext.Provider>
    </FollowsContext.Provider>
  );
}

beforeEach(() => {
  forgetFeed();
  forgetOwnGallery();
  feedAnswer = () => Response.json(page);
  fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.startsWith(`${API}/feed`)) {
      return feedAnswer();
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

test("signed in, the page shows the drawings the members published", async () => {
  await render(
    <Around>
      <FeedScreen onOpen={() => {}} />
    </Around>,
  );
  expect(await screen.findByText("Ada_runs")).toBeOnTheScreen();
  expect(screen.getByText("Sunday heart by the river")).toBeOnTheScreen();
  expect(screen.getByText("Trento")).toBeOnTheScreen();
  // Its numbers in boxes, as on its page (TASK-410 part F).
  expect(screen.getAllByTestId("feed-summary")[0]).toHaveTextContent(
    /4\.00 km.*19:00.*4:45 \/km.*280 kcal/,
  );
  // The second, a word on a bike without a title, named by its day.
  expect(screen.getByText("adam.trento")).toBeOnTheScreen();
  // On a bike, its speed in place of the pace (TASK-410 part F).
  expect(screen.getAllByTestId("feed-summary")[1]).toHaveTextContent(
    /6\.\d\d km.*km\/h.*125 kcal/,
  );
  expect(screen.queryByTestId("feed-loading")).toBeNull();
  expect(screen.queryByText(SAMPLE_FEED[0].user)).toBeNull();
  // Asked once, with the token, never with the phone's position.
  expect(asked()).toEqual(["/feed?filter=all"]);
  // Beside it, for the «…» of one's own posts: once, with the account.
  expect(galleryAsked()).toBe(1);
  const feedCall = fetchSpy.mock.calls.find(([url]) => String(url).includes("/feed"));
  expect(feedCall?.[1]).toMatchObject({
    headers: { Authorization: `Bearer ${SESSION.token}` },
  });
});

test("while the first page comes, no example takes its place", async () => {
  let release: (answer: Response) => void = () => {};
  feedAnswer = () =>
    new Promise<Response>((resolve) => {
      release = resolve;
    });
  await render(
    <Around>
      <FeedScreen onOpen={() => {}} />
    </Around>,
  );
  expect(
    screen.getByTestId("feed-loading", { includeHiddenElements: true }),
  ).toBeOnTheScreen();
  expect(screen.queryByText(SAMPLE_FEED[0].user)).toBeNull();
  expect(screen.queryByTestId("feed-post")).toBeNull();
  await act(async () => release(Response.json(page)));
  expect(screen.queryByTestId("feed-loading")).toBeNull();
  expect(screen.getByText("Ada_runs")).toBeOnTheScreen();
});

test("a tap on a member's drawing opens its page, not a route of «Explore»", async () => {
  const open = jest.fn();
  const onOpen = jest.fn();
  await render(
    <Around open={open}>
      <FeedScreen onOpen={onOpen} />
    </Around>,
  );
  await fireEvent.press(await screen.findByText("Sunday heart by the river"));
  // The tap waits to know it is alone (TASK-454 part B); the post has a
  // photo, so the viewer comes first. Then the page of the post
  // (TASK-410), over the feed; not the map.
  await fromTheViewerToThePage();
  expect(await screen.findByTestId("post-page")).toBeOnTheScreen();
  expect(open).not.toHaveBeenCalled();
  expect(onOpen).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(screen.queryByTestId("post-page")).toBeNull();
  // The second card; its author's name opens the profile (TASK-399).
  await fireEvent.press(screen.getAllByTestId("feed-post")[1]!);
  expect(await screen.findByTestId("post-page")).toBeOnTheScreen();
  expect(open).not.toHaveBeenCalled();
});

test("a drawing that did not open says why, above the list", async () => {
  await render(
    <Around openProblem="This drawing is no longer public.">
      <FeedScreen onOpen={() => {}} />
    </Around>,
  );
  expect(
    await screen.findByText("This drawing is no longer public."),
  ).toBeOnTheScreen();
});

test("with nothing published yet, the page says so, with no made-up drawing", async () => {
  feedAnswer = () => Response.json({ posts: [], next: null });
  await render(
    <Around>
      <FeedScreen onOpen={() => {}} />
    </Around>,
  );
  expect(await screen.findByTestId("feed-no-posts-all")).toBeOnTheScreen();
  expect(screen.getByText("Nobody has published anything yet.")).toBeOnTheScreen();
  expect(screen.queryByText(SAMPLE_FEED[0].user)).toBeNull();
  expect(screen.queryByTestId("feed-post")).toBeNull();
  expect(screen.queryByTestId("feed-log-in")).toBeNull();
});

test("an answer that does not come offers to ask again, in place of the examples", async () => {
  feedAnswer = () => Response.json(apiError("http_error"), { status: 404 });
  await render(
    <Around>
      <FeedScreen onOpen={() => {}} />
    </Around>,
  );
  expect(await screen.findByTestId("feed-failed")).toBeOnTheScreen();
  expect(screen.queryByText(SAMPLE_FEED[0].user)).toBeNull();
  feedAnswer = () => Response.json(page);
  await fireEvent.press(screen.getByText("Try again"));
  expect(await screen.findByText("Ada_runs")).toBeOnTheScreen();
  expect(asked()).toEqual(["/feed?filter=all", "/feed?filter=all"]);
});

test("built behind «Draw», the page asks for no drawings until it is on the screen", async () => {
  const { rerender } = await render(
    <Around>
      <FeedScreen onOpen={() => {}} active={false} />
    </Around>,
  );
  expect(asked()).toEqual([]);
  // Not on the screen, and nothing read yet: no drawing, and no made-up one.
  expect(screen.queryByText(SAMPLE_FEED[0].user)).toBeNull();
  expect(screen.queryByTestId("feed-post")).toBeNull();
  await rerender(
    <Around>
      <FeedScreen onOpen={() => {}} active />
    </Around>,
  );
  expect(await screen.findByText("Ada_runs")).toBeOnTheScreen();
  expect(asked()).toEqual(["/feed?filter=all"]);
});

test("the end of the list asks for the next page after the cursor", async () => {
  // One drawing a page: the list draws the first two rows only, in a test.
  const first = { posts: [STAR], next: page.next };
  const second = { posts: [{ ...WORD, id: "another", title: "Another" }], next: null };
  let pages = 0;
  feedAnswer = () => Response.json(pages++ === 0 ? first : second);
  await render(
    <Around>
      <FeedScreen onOpen={() => {}} />
    </Around>,
  );
  await screen.findByText("Ada_runs");
  await act(async () => {
    screen.getByTestId("feed-list").props.onEndReached();
  });
  expect(await screen.findByText("Another")).toBeOnTheScreen();
  await waitFor(() =>
    expect(asked()).toEqual([
      "/feed?filter=all",
      `/feed?filter=all&cursor=${page.next}`,
    ]),
  );
  // The drawings read so far all stay.
  expect(screen.getByText("Ada_runs")).toBeOnTheScreen();
});
