import conversations from "@shaperoute/shared-types/fixtures/conversations.json";
import chatPage from "@shaperoute/shared-types/fixtures/group-chat-messages.json";
import chatNews from "@shaperoute/shared-types/fixtures/group-chat-news.json";
import chats from "@shaperoute/shared-types/fixtures/group-chats.json";
import type {
  Conversation,
  GroupChat,
  GroupMessage,
  GroupMessageNews,
  GroupMessagesPage,
} from "@shaperoute/shared-types";

import { withGroups } from "../messages/messagesDoor";
import {
  askedGroup,
  closeGroupChat,
  closeGroupPage,
  openGroupChat,
  openGroupPage,
} from "./groupDoor";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import { inboxItems, useGroupChats } from "./GroupChatRow";
import {
  afterGroupNews,
  afterGroupPage,
  mayDelete,
  mergedGroup,
  readWaitMs,
  showsSender,
} from "./groupChatReading";

// How an open group chat is held and read again (TASK-495 part E), where it
// opens, and how it sits among the conversations of «Messages».

const page = chatPage as GroupMessagesPage;
const [bobs, mine] = page.messages;

function message(over: Partial<GroupMessage>): GroupMessage {
  return { ...bobs, ...over };
}

test("the first page is held whole; the same page again changes nothing", () => {
  const held = afterGroupPage(null, "a", page);
  expect(held.messages).toEqual(page.messages);
  expect(held.photos).toBe(true);
  expect(held.role).toBe("admin");
  expect(afterGroupPage(held, "a", { ...page, messages: [...page.messages] })).toBe(
    held,
  );
});

test("a page read again drops a message deleted, keeps the older pages", () => {
  const older = message({ id: "old", created_at: "2026-12-01T10:00:00Z" });
  const held = {
    ...afterGroupPage(null, "a", page),
    messages: [...page.messages, older],
  };
  // Bob's message deleted: the page has Ada's only.
  const again = afterGroupPage(held, "a", { ...page, messages: [mine] });
  expect(again.messages.map((m) => m.id)).toEqual([mine.id, "old"]);
  expect(mergedGroup(held.messages, [])).toEqual([]);
  // No photos from a server that takes none.
  const noPhotos = afterGroupPage(held, "a", {
    ...page,
    attachments: { kinds: [], photo_max_bytes: 0 },
  });
  expect(noPhotos.photos).toBe(false);
});

test("a page after a gap is held alone, with where it ends (TASK-703)", () => {
  const held = { ...afterGroupPage(null, "a", page), next: "1-ab" };
  const newest = message({ id: "new", created_at: "2026-12-06T10:00:00Z" });
  const alone = afterGroupPage(
    held,
    "a",
    { ...page, messages: [newest], next: "2-cd" },
    true,
  );
  expect(alone.messages).toEqual([newest]);
  expect(alone.next).toBe("2-cd");
  expect(alone.group).toBe(held.group);
  expect(afterGroupPage(held, "a", { ...page, next: "1-ab" }, true)).toBe(held);
});

test("the news go on top, once; nothing new leaves the same object", () => {
  const held = afterGroupPage(null, "a", { ...page, messages: [mine] });
  const after = afterGroupNews(held, chatNews as GroupMessageNews);
  expect(after.messages.map((m) => m.id)).toEqual([bobs.id, mine.id]);
  expect(afterGroupNews(after, chatNews as GroupMessageNews)).toBe(after);
});

test("the name of who wrote goes above a run of theirs, never above one's own", () => {
  const first = message({ id: "1", created_at: "2026-12-05T18:00:00Z" });
  const second = message({ id: "2", created_at: "2026-12-05T18:01:00Z" });
  const other = message({
    id: "3",
    created_at: "2026-12-05T18:02:00Z",
    sender: { ...bobs.sender, public_id: "someone-else", username: "cleo" },
  });
  // The latest first.
  const list = [mine, other, second, first];
  expect(showsSender(list, 0, false)).toBe(false);
  expect(showsSender(list, 1, false)).toBe(true);
  expect(showsSender(list, 2, false)).toBe(false);
  expect(showsSender(list, 2, true)).toBe(true);
  expect(showsSender(list, 3, false)).toBe(true);
});

test("one's own message is deleted by its writer; anyone's by the admins", () => {
  expect(mayDelete("member", mine)).toBe(true);
  expect(mayDelete("member", bobs)).toBe(false);
  expect(mayDelete("coadmin", bobs)).toBe(true);
  expect(mayDelete("admin", bobs)).toBe(true);
});

test("the chat opens over the group's page, or alone, and goes with it", () => {
  openGroupPage("g1");
  openGroupChat("g1");
  expect(askedGroup()).toEqual({ id: "g1", chat: "over_page" });
  closeGroupChat();
  expect(askedGroup()).toEqual({ id: "g1" });
  // From «Messages» or a push: alone; back closes all of it.
  closeGroupPage();
  openGroupChat("g2");
  expect(askedGroup()).toEqual({ id: "g2", chat: "alone" });
  closeGroupChat();
  expect(askedGroup()).toBeNull();
  // The app going elsewhere takes the page and its chat down.
  openGroupPage("g3");
  openGroupChat("g3");
  closeGroupPage();
  expect(askedGroup()).toBeNull();
  // Another group's chat from a page: alone, not over it.
  openGroupPage("g4");
  openGroupChat("g5");
  expect(askedGroup()).toEqual({ id: "g5", chat: "alone" });
  closeGroupChat();
  expect(askedGroup()).toBeNull();
});

test("«Messages» shows the group chats among the conversations, the latest first", () => {
  const ada = (conversations.conversations as Conversation[])[0];
  const chat = (chats.chats as GroupChat[])[0];
  const older: GroupChat = {
    ...chat,
    group: { ...chat.group, id: "old" },
    last: { ...chat.last, created_at: "2026-01-01T00:00:00Z" },
  };
  expect(inboxItems([ada], null, null).map((i) => i.kind)).toEqual(["conversation"]);
  // Ada wrote on 26 October, the group on 5 December; the old chat after.
  expect(
    inboxItems([ada], null, [older, chat]).map((i) =>
      i.kind === "group" ? i.chat.group.id : i.conversation.person.username,
    ),
  ).toEqual([chat.group.id, "Ada_runs", "old"]);
  // More conversations to come: an older chat waits for them.
  expect(
    inboxItems([ada], "next", [older, chat]).map((i) =>
      i.kind === "group" ? i.chat.group.id : i.conversation.person.username,
    ),
  ).toEqual([chat.group.id, "Ada_runs"]);
  // Only chats.
  expect(inboxItems([], null, [chat]).map((i) => i.kind)).toEqual(["group"]);
});

test("the red number of «Messages» counts the group chats with news", () => {
  expect(withGroups({ unread: 1, requests: 2, groups: 3 })).toEqual({
    unread: 4,
    requests: 2,
    groups: 3,
  });
  const before = { unread: 1, requests: 0 };
  expect(withGroups(before)).toBe(before);
});

test("«Messages» reads the group chats again when a chat over it closes", async () => {
  const fetchFn = jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
    Response.json(chats),
  );
  const { result } = await renderHook(() =>
    useGroupChats("http://api", "tok", 0, { fetchFn, key: null }),
  );
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(fetchFn).toHaveBeenCalledTimes(1);
  // Read while open: its number is gone when it closes.
  await act(async () => openGroupChat("g1"));
  expect(fetchFn).toHaveBeenCalledTimes(1);
  await act(async () => closeGroupChat());
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(2));
  expect(result.current).toEqual(chats.chats);
});

test("a «read» goes at once, then at most once in its time (TASK-537)", () => {
  expect(readWaitMs(null, 10_000, 5_000)).toBe(0);
  expect(readWaitMs(10_000, 11_000, 5_000)).toBe(4_000);
  expect(readWaitMs(10_000, 15_000, 5_000)).toBe(0);
  expect(readWaitMs(10_000, 20_000, 5_000)).toBe(0);
});
