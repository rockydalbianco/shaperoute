import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  Conversation,
  ConversationsPage,
  Session,
} from "@shaperoute/shared-types";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { fontSize } from "../theme/tokens";
import { ConversationList } from "./ConversationList";
import { MessagesContext, type MessagesDoor } from "./messagesDoor";

// What the list of the conversations has on screen stays there while it is
// read again (TASK-680): a read that fails takes nothing away, and one that
// comes brings again the pages «Show more» had brought. With nothing to show,
// the problem and «Try again». Never another account's conversations.

const API = "http://api";
const { token: TOKEN } = session as Session;
const OFFLINE = "No connection. Try again when you are online.";
/** How many conversations a page of the fake API has. */
const PAGE = 2;

/** The conversation with `name`, its latest message of `minute`. */
function conversation(name: string, minute: number, unread = 0): Conversation {
  return {
    person: { public_id: `id-${name}`, username: name, photo: null },
    last: {
      id: `${name}-${minute}`,
      text: `From ${name}`,
      created_at: new Date(Date.UTC(2026, 11, 1, 10, minute)).toISOString(),
      mine: false,
    },
    unread: unread > 0,
    unread_count: unread,
  };
}

/** A page of `inbox` as the API makes it: the latest message first, `cursor`
 * the place of the last conversation of the page before. */
function pageOf(inbox: Conversation[], cursor: string | null): ConversationsPage {
  const rest = inbox
    .filter((each) => cursor === null || each.last.created_at < cursor)
    .sort((a, b) => (a.last.created_at < b.last.created_at ? 1 : -1));
  const conversations = rest.slice(0, PAGE);
  return {
    conversations,
    next: rest.length > PAGE ? conversations[PAGE - 1].last.created_at : null,
    total: inbox.length,
  };
}

/** The API, with the inbox of each account, by its token. */
class FakeApi {
  readonly inboxes = new Map<string, Conversation[]>();
  /** The calls that get lost on the way, by their address. */
  lost: RegExp | null = null;
  /** The pages of conversations asked so far. */
  pages = 0;
  /** The first page, whatever the cursor: an API that lost its way. */
  repeats = false;
  private gate: Promise<void> | null = null;

  constructor(inbox: Conversation[]) {
    this.inboxes.set(TOKEN, inbox);
  }

  /** The next page asked waits, as it was then, until what this gives back
   * is called. */
  holdNext(): () => Promise<void> {
    let open: () => void = () => {};
    this.gate = new Promise<void>((resolve) => {
      open = resolve;
    });
    return () => act(async () => open());
  }

  readonly fetchFn = (async (input: string, init?: RequestInit) => {
    // Nothing here needs so many: the test fails instead of going on for ever.
    const lost = this.pages > 20 || (this.lost?.test(input) ?? false);
    let answer: unknown = { chats: [], next: null };
    if (input.includes("/me/conversations")) {
      this.pages += 1;
      const { Authorization } = init?.headers as Record<string, string>;
      const cursor = /[?&]cursor=([^&]+)/.exec(input);
      answer = pageOf(
        this.inboxes.get(Authorization.replace("Bearer ", "")) ?? [],
        cursor === null || this.repeats ? null : decodeURIComponent(cursor[1]),
      );
      const gate = this.gate;
      this.gate = null;
      await gate;
    }
    if (lost) {
      throw new TypeError("Network request failed");
    }
    return Response.json(answer);
  }) as unknown as typeof fetch;
}

const nothing = () => {};

function door(token: string): MessagesDoor {
  return {
    apiUrl: API,
    account: {
      state: { status: "signedIn", session: { ...(session as Session), token } },
      sessionEnded: nothing,
    },
    screen: null,
    openList: nothing,
    openConversation: nothing,
    back: nothing,
    close: nothing,
    unread: { unread: 0, requests: 0 },
    recount: nothing,
  };
}

type ListProps = { api: FakeApi; visit?: number; token?: string };

function List({ api, visit = 0, token = TOKEN }: ListProps) {
  return (
    <MessagesContext.Provider value={door(token)}>
      <ConversationList
        box="inbox"
        visit={visit}
        onOpen={nothing}
        fetchFn={api.fetchFn}
        apiKey={null}
      />
    </MessagesContext.Provider>
  );
}

/** Who is in the list, from the top. */
function names(): string[] {
  return within(screen.getByTestId("conversations-card"))
    .getAllByRole("button")
    .map((row) => String(row.props.accessibilityLabel).split(/[:,]/)[0]);
}

const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

/** Six conversations, in three pages. */
const SIX = [
  conversation("ada", 20),
  conversation("bob", 19),
  conversation("cleo", 18, 2),
  conversation("dan", 17),
  conversation("eve", 16),
  conversation("fay", 15),
];

/** The list with its first two pages on screen. */
async function withTwoPages() {
  const api = new FakeApi(SIX);
  const { rerender } = await render(<List api={api} />);
  await screen.findByText("bob");
  await press("Show more");
  await screen.findByText("dan");
  expect(names()).toEqual(["ada", "bob", "cleo", "dan"]);
  api.pages = 0;
  return { api, rerender };
}

test("a read that fails leaves the list, with why in a small line", async () => {
  const api = new FakeApi([conversation("ada", 20), conversation("bob", 19)]);
  const { rerender } = await render(<List api={api} />);
  await screen.findByText("ada");
  api.lost = /./;
  await rerender(<List api={api} visit={1} />);
  const line = await screen.findByText(OFFLINE);
  expect(StyleSheet.flatten(line.props.style).fontSize).toBe(fontSize.small);
  expect(names()).toEqual(["ada", "bob"]);
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();

  // The next one that comes takes the line away.
  api.lost = null;
  await rerender(<List api={api} visit={2} />);
  await waitFor(() => expect(screen.queryByText(OFFLINE)).toBeNull());
  expect(names()).toEqual(["ada", "bob"]);
});

test("with nothing read yet, the problem and «Try again», which asks again", async () => {
  const api = new FakeApi([conversation("ada", 20)]);
  api.lost = /./;
  await render(<List api={api} />);
  expect(await screen.findByText(OFFLINE)).toBeOnTheScreen();
  // Neither an empty inbox nor one still on its way.
  expect(screen.queryByTestId("messages-empty")).toBeNull();
  expect(screen.queryByText("Loading…")).toBeNull();
  expect(api.pages).toBe(1);

  // Still no connection: asked, and said again.
  await press("Try again");
  expect(await screen.findByText(OFFLINE)).toBeOnTheScreen();
  expect(api.pages).toBe(2);

  api.lost = null;
  const come = api.holdNext();
  await press("Try again");
  expect(screen.getByText("Loading…")).toBeOnTheScreen();
  expect(screen.queryByText(OFFLINE)).toBeNull();
  await come();
  expect(await screen.findByText("ada")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

test("another account never sees the list of the one before", async () => {
  const api = new FakeApi([conversation("ada", 20)]);
  api.inboxes.set("another", [conversation("zoe", 5)]);
  const { rerender } = await render(<List api={api} />);
  await screen.findByText("ada");

  // Its own list is on its way, and then does not come.
  api.lost = /./;
  const come = api.holdNext();
  await rerender(<List api={api} token="another" />);
  expect(screen.queryByText("ada")).toBeNull();
  expect(screen.getByText("Loading…")).toBeOnTheScreen();
  await come();
  expect(await screen.findByText(OFFLINE)).toBeOnTheScreen();
  expect(screen.queryByText("ada")).toBeNull();

  api.lost = null;
  await press("Try again");
  await screen.findByText("zoe");
  expect(names()).toEqual(["zoe"]);
});

test("read again, the list keeps the pages «Show more» brought, as they are now", async () => {
  const { api, rerender } = await withTwoPages();
  expect(screen.getByTestId("conversation-unread-count")).toHaveTextContent("2");

  // Meanwhile Gus wrote for the first time, and Cleo's messages were read.
  api.inboxes.set(TOKEN, [
    conversation("gus", 30),
    ...SIX.map((each) => ({ ...each, unread: false, unread_count: 0 })),
  ]);
  await rerender(<List api={api} visit={1} />);
  await screen.findByText("gus");
  expect(names().slice(0, 5)).toEqual(["gus", "ada", "bob", "cleo", "dan"]);
  expect(screen.queryByTestId("conversation-unread-count")).toBeNull();

  // «Show more» goes on from there: nobody twice, nobody skipped.
  await press("Show more");
  await waitFor(() =>
    expect(names()).toEqual(["gus", "ada", "bob", "cleo", "dan", "eve", "fay"]),
  );
  expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
});

test("a conversation deleted meanwhile goes, and no page too many is asked", async () => {
  const { api, rerender } = await withTwoPages();
  api.inboxes.set(
    TOKEN,
    SIX.filter((each) => each.person.username !== "bob"),
  );
  await rerender(<List api={api} visit={1} />);
  await waitFor(() => expect(screen.queryByText("bob")).toBeNull());
  expect(names()).toEqual(["ada", "cleo", "dan", "eve"]);
  expect(api.pages).toBe(2);
});

test("one page of it that gets lost: all stays as it was, until the next read", async () => {
  const { api, rerender } = await withTwoPages();
  api.inboxes.set(TOKEN, [conversation("gus", 30), ...SIX]);
  api.lost = /cursor=/;
  await rerender(<List api={api} visit={1} />);
  expect(await screen.findByText(OFFLINE)).toBeOnTheScreen();
  expect(names()).toEqual(["ada", "bob", "cleo", "dan"]);

  api.lost = null;
  await rerender(<List api={api} visit={2} />);
  await screen.findByText("gus");
  expect(names().slice(0, 5)).toEqual(["gus", "ada", "bob", "cleo", "dan"]);
  expect(screen.queryByText(OFFLINE)).toBeNull();
});

test("an API that gives the same page again and again is not asked for ever", async () => {
  const { api, rerender } = await withTwoPages();
  api.repeats = true;
  await rerender(<List api={api} visit={1} />);
  await waitFor(() => expect(names()).toEqual(["ada", "bob"]));
  expect(api.pages).toBe(2);
});

test("what «Show more» brings while the list is read again is not taken away", async () => {
  const api = new FakeApi(SIX);
  const { rerender } = await render(<List api={api} />);
  await screen.findByText("bob");
  const come = api.holdNext();
  await rerender(<List api={api} visit={1} />);
  await press("Show more");
  await screen.findByText("dan");
  await come();
  // The first page, the same again, the second, and the second again.
  await waitFor(() => expect(api.pages).toBe(4));
  await act(async () => {});
  expect(names()).toEqual(["ada", "bob", "cleo", "dan"]);
});

test("«Show more» asked before the list was read again skips nobody in it", async () => {
  const api = new FakeApi(SIX);
  const { rerender } = await render(<List api={api} />);
  await screen.findByText("bob");
  const come = api.holdNext();
  await press("Show more");
  // Meanwhile Fay, the last one, then Ada and Bob write again.
  api.inboxes.set(TOKEN, [
    ...SIX.slice(2, 5),
    conversation("fay", 30),
    conversation("ada", 31),
    conversation("bob", 32),
  ]);
  await rerender(<List api={api} visit={1} />);
  await waitFor(() => expect(names()).toEqual(["bob", "ada"]));
  // Cleo and Dan, who came after Bob: Fay is before them now.
  await come();
  expect(names()).toEqual(["bob", "ada"]);
  await press("Show more");
  await waitFor(() => expect(names()).toEqual(["bob", "ada", "fay", "cleo"]));
});
