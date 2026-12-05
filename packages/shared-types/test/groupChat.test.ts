import assert from "node:assert/strict";
import { test } from "node:test";

import message from "../fixtures/group-chat-message.json" with { type: "json" };
import request from "../fixtures/group-chat-message-request.json" with { type: "json" };
import page from "../fixtures/group-chat-messages.json" with { type: "json" };
import news from "../fixtures/group-chat-news.json" with { type: "json" };
import pushData from "../fixtures/group-chat-push-data.json" with { type: "json" };
import chats from "../fixtures/group-chats.json" with { type: "json" };
import unreadExample from "../fixtures/conversations-unread.json" with { type: "json" };
import {
  CLIENT_KEY_PATTERN,
  GROUP_MESSAGE_MAX_LENGTH,
  MESSAGE_MAX_LENGTH,
  READS_GROUP_CHAT_PHOTO_URLS,
  REPORT_KINDS,
  type ConversationsUnread,
  type GroupChats,
  type GroupMessage,
  type GroupMessageNews,
  type GroupMessagePushData,
  type GroupMessageRequest,
  type GroupMessagesPage,
  type GroupRole,
  type MessageAttachment,
} from "../src/index.ts";

// The chat of a group (TASK-495 part E, ADR-0402): the examples the app's
// tests read, shaped as group_chat.py answers; test_group_chat.py validates
// the same.
type Json = typeof message | (typeof page.messages)[number];

function attachment(json: Json["attachment"]): MessageAttachment | null {
  return json === null ? null : { ...json, kind: "photo" };
}

function one(json: Json): GroupMessage {
  return { ...json, attachment: attachment(json.attachment) };
}

const role = (value: string): GroupRole =>
  value === "admin" || value === "coadmin" ? value : "member";

test("the examples are a group chat's bodies", () => {
  const asked: GroupMessageRequest = request;
  assert.equal(typeof asked.attachment?.media_id, "string");
  assert.match(asked.client_key ?? "", CLIENT_KEY_PATTERN);
  const words = one(message);
  assert.equal(words.attachment, null);
  assert.equal(words.sender.username, "ada");
  const read: GroupMessagesPage = {
    ...page,
    role: role(page.role),
    messages: page.messages.map(one),
    attachments: { ...page.attachments, kinds: ["photo"] },
  };
  assert.equal(read.messages[0].attachment?.kind, "photo");
  assert.equal(read.group.name, "Dolomites Saturday Hikers");
  const after: GroupMessageNews = { ...news, messages: news.messages.map(one) };
  assert.equal(after.latest, read.latest);
  const listed: GroupChats = {
    ...chats,
    chats: chats.chats.map((chat) => ({ ...chat, last: one(chat.last) })),
  };
  assert.ok(listed.chats[0].unread_count >= 1);
});

test("a message is as long as a private one", () => {
  assert.equal(GROUP_MESSAGE_MAX_LENGTH, MESSAGE_MAX_LENGTH);
});

test("its push opens the chat, and a message of it is reported", () => {
  const data: GroupMessagePushData = { ...pushData, kind: "group_message" };
  assert.deepEqual(Object.keys(data).sort(), ["group_id", "kind"]);
  assert.ok((REPORT_KINDS as readonly string[]).includes("group_message"));
});

test("the dot of «Messages» counts the group chats too", () => {
  const unread: ConversationsUnread = unreadExample;
  assert.equal(typeof unread.groups, "number");
  const before: ConversationsUnread = { unread: 1, requests: 0 };
  assert.equal(before.groups ?? 0, 0);
});

test("the pictures have their addresses too (TASK-543)", () => {
  assert.equal(READS_GROUP_CHAT_PHOTO_URLS, "photo_urls");
  const read: GroupMessagesPage = {
    ...page,
    role: role(page.role),
    messages: page.messages.map(one),
    attachments: { ...page.attachments, kinds: ["photo"] },
  };
  assert.match(read.group.photo_url ?? "", /^\/groups\/[0-9a-f-]+\/photo\?v=\d+$/);
  for (const one of read.messages) {
    assert.equal(one.sender.photo, null);
    assert.match(one.sender.photo_url ?? "", /^\/users\/[0-9a-f-]+\/photo\?v=\d+$/);
  }
  // An API of before sends neither: the types take a message without them.
  const before: GroupMessage = {
    ...one(message),
    sender: { public_id: "p", username: "ada", photo: null },
  };
  assert.equal(before.sender.photo_url, undefined);
});
