import chatMessage from "@shaperoute/shared-types/fixtures/group-chat-message.json";
import chatPage from "@shaperoute/shared-types/fixtures/group-chat-messages.json";
import chatNews from "@shaperoute/shared-types/fixtures/group-chat-news.json";
import chats from "@shaperoute/shared-types/fixtures/group-chats.json";
import { CLIENT_KEY_PATTERN } from "@shaperoute/shared-types";

import {
  deleteGroupMessage,
  fetchGroupChats,
  fetchGroupMessages,
  fetchNewGroupMessages,
  groupChatProblem,
  groupMessageTextProblem,
  isGroupChats,
  isGroupMessage,
  isGroupMessageNews,
  isGroupMessagesPage,
  newClientKey,
  readGroupChat,
  sendGroupMessage,
} from "./groupChatApi";

// The calls of the group chat (TASK-495 part E), read without trusting the
// answer: the bodies are the fixtures of shared-types, as the API sends.

const URL = "http://api";
const GROUP = chatPage.group.id;

function answering(body: unknown, status = 200) {
  return jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
    body === null ? new Response(null, { status }) : Response.json(body, { status }),
  );
}

test("the fixtures of the API read as what they are", () => {
  expect(isGroupMessagesPage(chatPage)).toBe(true);
  expect(isGroupMessageNews(chatNews)).toBe(true);
  expect(isGroupMessage(chatMessage)).toBe(true);
  expect(isGroupChats(chats)).toBe(true);
  // A page of a conversation of two is not a group's.
  expect(isGroupMessagesPage({ ...chatPage, group: undefined })).toBe(false);
  expect(isGroupMessagesPage({ ...chatPage, role: "none" })).toBe(false);
  expect(isGroupMessage({ ...chatMessage, sender: null })).toBe(false);
});

test("each call asks its address, with the token", async () => {
  const page = answering(chatPage);
  await fetchGroupMessages(URL, "tok", GROUP, null, { fetchFn: page, key: null });
  await fetchGroupMessages(URL, "tok", GROUP, "c 1", { fetchFn: page, key: null });
  expect(page.mock.calls.map((c) => c[0])).toEqual([
    `${URL}/groups/${GROUP}/messages`,
    `${URL}/groups/${GROUP}/messages?cursor=c%201`,
  ]);
  expect(page.mock.calls[0][1]).toMatchObject({
    method: "GET",
    headers: { Authorization: "Bearer tok" },
  });

  const news = answering(chatNews);
  const outcome = await fetchNewGroupMessages(URL, "tok", GROUP, chatNews.latest, {
    fetchFn: news,
    key: null,
  });
  expect(outcome.kind).toBe("ok");
  expect(news.mock.calls[0][0]).toBe(
    `${URL}/groups/${GROUP}/messages?after=${encodeURIComponent(chatNews.latest)}`,
  );

  const list = answering(chats);
  expect((await fetchGroupChats(URL, "tok", { fetchFn: list, key: null })).kind).toBe(
    "ok",
  );
  expect(list.mock.calls[0][0]).toBe(`${URL}/me/group-chats`);

  const none = answering(null, 204);
  await readGroupChat(URL, "tok", GROUP, { fetchFn: none, key: null });
  await deleteGroupMessage(URL, "tok", "m1", { fetchFn: none, key: null });
  expect(none.mock.calls.map((c) => [c[1]?.method, c[0]])).toEqual([
    ["PUT", `${URL}/groups/${GROUP}/messages/read`],
    ["DELETE", `${URL}/group-messages/m1`],
  ]);
});

test("a message goes with its words kept, and its photo when there is one", async () => {
  const sent = answering(chatMessage, 201);
  await sendGroupMessage(URL, "tok", GROUP, "  Hi all ", null, null, {
    fetchFn: sent,
    key: null,
  });
  await sendGroupMessage(URL, "tok", GROUP, "", "media-1", null, {
    fetchFn: sent,
    key: null,
  });
  await sendGroupMessage(URL, "tok", GROUP, "Hey", "media-2", "k3y0f0ne5end", {
    fetchFn: sent,
    key: null,
  });
  expect(sent.mock.calls.map((c) => JSON.parse(String(c[1]?.body)))).toEqual([
    { text: "Hi all" },
    { text: "", attachment: { media_id: "media-1" } },
    { text: "Hey", attachment: { media_id: "media-2" }, client_key: "k3y0f0ne5end" },
  ]);
  expect(sent.mock.calls[0][1]?.method).toBe("POST");
});

test("a send's key fits the API's pattern, a new one each time", () => {
  const keys = new Set(Array.from({ length: 50 }, () => newClientKey()));
  expect(keys.size).toBe(50);
  for (const key of keys) {
    expect(key).toMatch(CLIENT_KEY_PATTERN);
  }
  // The smallest and the largest a random number can be.
  expect(newClientKey(() => 0)).toBe("0000000000000000");
  expect(newClientKey(() => 0.9999999)).toBe("zzzzzzzzzzzzzzzz");
});

test("the words of what did not go", () => {
  expect(groupMessageTextProblem("   ")).toBe("A message needs some words.");
  expect(groupMessageTextProblem("x".repeat(1001))).toBe(
    "A message is at most 1000 characters.",
  );
  expect(groupMessageTextProblem("😀".repeat(1000))).toBeNull();
  const said = (code: string, message = "words") =>
    groupChatProblem({
      kind: "api_error",
      retryAfterS: null,
      code,
      message,
      suggested_distance_m: null,
      reason: null,
    } as Parameters<typeof groupChatProblem>[0]);
  expect(said("comment_rejected")).toBe(
    "You can't send negative messages in this app.",
  );
  expect(said("too_many_requests")).toBe(
    "Too many messages in a minute. Wait a moment and try again.",
  );
  expect(said("http_error")).toBe("This chat is only for the group's members.");
  expect(said("invalid_request", "A group's chat takes photos only.")).toBe(
    "A group's chat takes photos only.",
  );
  expect(groupChatProblem({ kind: "unreachable", url: URL })).toBe(
    "No connection. Try again when you are online.",
  );
  expect(groupChatProblem({ kind: "ok", value: null })).toBeNull();
});

test("a group's sports read when there, and only as a list of words (TASK-540)", () => {
  const group = chatPage.group;
  expect(
    isGroupMessagesPage({ ...chatPage, group: { ...group, sports: ["hiking"] } }),
  ).toBe(true);
  // An API of before sends none: the chat still reads.
  expect(isGroupMessagesPage(chatPage)).toBe(true);
  expect(isGroupMessagesPage({ ...chatPage, group: { ...group, sports: [3] } })).toBe(
    false,
  );
  expect(
    isGroupMessagesPage({ ...chatPage, group: { ...group, sports: "hiking" } }),
  ).toBe(false);
});
