import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import {
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { answers, apiError } from "../account/testing";
import { isPostLinksSwitch } from "../api/postLinks";
import { forgetOwnPostLinks, usePostLink } from "../feed/postLink";
import { POST_LINKS_NOTE, PostLinksSetting } from "./PostLinksSetting";

// «Links to my posts» in «Settings» (TASK-455 part E, ADR-0382): on from
// the start, kept by the API, with what it does written under it.

const URL = "http://api";
const TOKEN = (session as Session).token;
const NOTE =
  "Anyone who sees one of your posts can share a link to it. The link opens the post in MuW only for those who can already see it. For your «Everyone» posts with a route, anyone with the link also sees the drawing on the map, your username, the title, the sport and the distance, even without MuW. Turn this off and the links stop working.";

async function show(fetchFn: jest.Mock, baseUrl: string | null = URL) {
  const sessionEnded = jest.fn();
  await render(
    <PostLinksSetting
      account={{
        state: { status: "signedIn", session: session as Session },
        sessionEnded,
      }}
      api={{ baseUrl, fetchFn, key: null }}
    />,
  );
  return sessionEnded;
}

afterEach(() => forgetOwnPostLinks());

function calls(fetchFn: jest.Mock) {
  return fetchFn.mock.calls.map(([url, init]) => [url, init.method]);
}

function checked() {
  return screen.getByRole("switch").props.accessibilityState.checked;
}

test("the switch with its approved words, on as the API keeps it", async () => {
  const fetchFn: jest.Mock = answers({ status: 200, body: { post_links: true } });
  await show(fetchFn);
  const row = await screen.findByRole("switch", { name: "Links to my posts" });
  expect(row.props.accessibilityState).toMatchObject({ checked: true });
  expect(row.props.accessibilityHint).toBe(NOTE);
  expect(screen.getByText(NOTE)).toBeOnTheScreen();
  expect(POST_LINKS_NOTE).toBe(NOTE);
  expect(calls(fetchFn)).toEqual([[`${URL}/me/post-links`, "GET"]]);
  expect(fetchFn.mock.calls[0][1]).toMatchObject({
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
});

test("a touch turns it off, then on again, with the API's answer", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { post_links: true } },
    { status: 200, body: { post_links: false } },
    { status: 200, body: { post_links: true } },
  );
  await show(fetchFn);
  await fireEvent.press(await screen.findByRole("switch"));
  await waitFor(() => expect(checked()).toBe(false));
  await fireEvent.press(screen.getByRole("switch"));
  await waitFor(() => expect(checked()).toBe(true));
  expect(calls(fetchFn)).toEqual([
    [`${URL}/me/post-links`, "GET"],
    [`${URL}/me/post-links`, "PUT"],
    [`${URL}/me/post-links`, "PUT"],
  ]);
  expect(fetchFn.mock.calls.slice(1).map(([, init]) => JSON.parse(init.body))).toEqual([
    { post_links: false },
    { post_links: true },
  ]);
});

test("a change that does not arrive says why and keeps the switch as it was", async () => {
  await show(
    answers({ status: 200, body: { post_links: true } }, new TypeError("offline")),
  );
  await fireEvent.press(await screen.findByRole("switch"));
  expect(await screen.findByText(/^No connection\./)).toBeOnTheScreen();
  expect(checked()).toBe(true);
});

test("an API older than the links, or none, has no row and no note", async () => {
  const fetchFn: jest.Mock = answers({ status: 404, body: { detail: "Not Found" } });
  await show(fetchFn);
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole("switch")).toBeNull();
  expect(screen.queryByText(NOTE)).toBeNull();
  const none = answers();
  await show(none, null);
  expect(none).not.toHaveBeenCalled();
  expect(screen.queryByRole("switch")).toBeNull();
});

test("an ended session is said to the account", async () => {
  const sessionEnded = await show(
    answers({ status: 401, body: apiError("session_expired") }),
  );
  await waitFor(() => expect(sessionEnded).toHaveBeenCalledWith(TOKEN));
  expect(screen.queryByRole("switch")).toBeNull();
});

test("an answer that is not the switch is not taken for one", () => {
  expect(isPostLinksSwitch({ post_links: false })).toBe(true);
  expect(isPostLinksSwitch({ post_links: "yes" })).toBe(false);
  expect(isPostLinksSwitch({})).toBe(false);
  expect(isPostLinksSwitch(null)).toBe(false);
});

test("turned off, one's own posts already on the screen lose «Share link» at once", async () => {
  const post = { id: "0b7e5a94-6c1d-4f38-8e2a-9d4c1f6b3a57", linkable: true };
  const link = await renderHook(() => usePostLink(post, true, TOKEN));
  await show(
    answers(
      { status: 200, body: { post_links: true } },
      { status: 200, body: { post_links: false } },
    ),
  );
  await screen.findByRole("switch");
  expect(link.result.current).not.toBeNull();
  await fireEvent.press(screen.getByRole("switch"));
  await waitFor(() => expect(checked()).toBe(false));
  expect(link.result.current).toBeNull();
});
