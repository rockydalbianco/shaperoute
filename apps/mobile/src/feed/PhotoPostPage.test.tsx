/**
 * Who posted, at the top of the page of a post of photos (TASK-679): the
 * picture and the name of its card (PhotoFeedPost), and their profile at a
 * tap. A letter in a grey circle stood there, and a tap did nothing.
 */
import feedPhotos from "@shaperoute/shared-types/fixtures/feed-photos.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { FeedAuthor, FeedPost, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { FollowsContext } from "../social/followsDoor";
import { shownPost } from "./feedPosts";
import { PhotoPostPage } from "./PhotoPostPage";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const API = "http://api";
const SESSION = session as Session;
const [POST] = feedPhotos.posts as unknown as FeedPost[];
const openProfile = jest.fn();
const onClose = jest.fn();

let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  openProfile.mockClear();
  onClose.mockClear();
  fetchSpy = jest
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (input) =>
      Response.json(
        { error: { code: "http_error", message: String(input) } },
        { status: 404 },
      ),
    );
});

afterEach(() => {
  fetchSpy.mockRestore();
});

/** The page of the example post, by `author`. */
async function show(author: FeedAuthor) {
  await render(
    <FollowsContext.Provider
      value={{
        apiUrl: API,
        account: {
          state: { status: "signedIn", session: SESSION },
          sessionEnded: () => {},
        },
        openProfile,
      }}
    >
      <PhotoPostPage post={shownPost({ ...POST, author })} onClose={onClose} />
    </FollowsContext.Provider>,
  );
}

test("the author's picture, read with the token as on the card", async () => {
  await show({ ...POST.author, photo: "/users/ada/photo?v=1" });
  expect(screen.getByTestId("feed-author-photo").props.source).toMatchObject({
    uri: `${API}/users/ada/photo?v=1`,
    headers: { Authorization: `Bearer ${SESSION.token}` },
  });
  expect(screen.getByText(POST.author.username)).toBeOnTheScreen();
});

test("without a picture, the initial", async () => {
  await show({ ...POST.author, photo: null });
  expect(screen.queryByTestId("feed-author-photo")).toBeNull();
  expect(screen.getByText("A")).toBeOnTheScreen();
});

test("a tap on the name opens the author's profile, over the page", async () => {
  await show(POST.author);
  await fireEvent.press(screen.getByRole("button", { name: "ada's profile" }));
  expect(openProfile).toHaveBeenCalledTimes(1);
  expect(openProfile).toHaveBeenCalledWith({ ...POST.author, photo: null });
  // «←» of the profile finds the post again.
  expect(onClose).not.toHaveBeenCalled();
});

test("on one's own post the page goes first: one's profile is under it", async () => {
  const { public_id, username } = SESSION.user;
  await show({ public_id: String(public_id), username });
  await fireEvent.press(screen.getByTestId("post-author"));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(openProfile).toHaveBeenCalledTimes(1);
  expect(onClose.mock.invocationCallOrder[0]).toBeLessThan(
    openProfile.mock.invocationCallOrder[0],
  );
});
