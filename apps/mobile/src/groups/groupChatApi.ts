import {
  GROUP_MESSAGE_MAX_LENGTH,
  type GroupChat,
  type GroupChatGroup,
  type GroupChats,
  type GroupMessage,
  type GroupMessageNews,
  type GroupMessageRequest,
  type GroupMessagesPage,
} from "@shaperoute/shared-types";

import { accountProblem, SESSION_ENDED } from "../account/messages";
import { type AccountOutcome, ask } from "../api/accounts";
import { messageOf } from "../api/messages";
import { isPerson } from "../api/people";
import { t } from "../i18n";

/**
 * The chat of a group (TASK-495 part E, docs/GRUPPI.md §15, docs/API.md
 * «Group chat»), read without trusting the answer: one for each group, its
 * members only, read as the private messages are (a page with `latest`,
 * then `?after=`). An API of before has none of these addresses (404
 * `http_error`): the app then shows no chat. The bodies are
 * packages/shared-types/fixtures/group-chat*.json.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

const ROLES = ["admin", "coadmin", "member"];

function groupPath(groupId: string): string {
  return `/groups/${encodeURIComponent(groupId)}/messages`;
}

/** Why `text` cannot go alone, as the API would say it; null when it can. */
export function groupMessageTextProblem(text: string): string | null {
  const kept = messageOf(text);
  if (kept === "") {
    return t("A message needs some words.");
  }
  // Characters as the API counts them: an emoji is one, not two.
  if ([...kept].length > GROUP_MESSAGE_MAX_LENGTH) {
    return t("A message is at most {max} characters.", {
      max: GROUP_MESSAGE_MAX_LENGTH,
    });
  }
  return null;
}

/** GET /groups/{id}/messages: a page, the latest first; the first without a
 * `cursor`. */
export function fetchGroupMessages(
  baseUrl: string,
  token: string,
  groupId: string,
  cursor: string | null = null,
  options: Options = {},
): Promise<AccountOutcome<GroupMessagesPage>> {
  const query = cursor === null ? "" : `?cursor=${encodeURIComponent(cursor)}`;
  return ask(
    baseUrl,
    `${groupPath(groupId)}${query}`,
    { method: "GET", token },
    isGroupMessagesPage,
    options,
  );
}

/** GET /groups/{id}/messages?after=: only what came after `after`. */
export function fetchNewGroupMessages(
  baseUrl: string,
  token: string,
  groupId: string,
  after: string,
  options: Options = {},
): Promise<AccountOutcome<GroupMessageNews>> {
  return ask(
    baseUrl,
    `${groupPath(groupId)}?after=${encodeURIComponent(after)}`,
    { method: "GET", token },
    isGroupMessageNews,
    options,
  );
}

/**
 * The phone's key of a send (TASK-569 part E, ADR-0445): sixteen random
 * letters or digits, within the API's `CLIENT_KEY_PATTERN`. Made when
 * «Send» is touched and kept for every try of the same message, so a try
 * again after an answer lost on the way gets the message already kept
 * instead of a second one. Not a secret: only the name of one send.
 */
export function newClientKey(random: () => number = Math.random): string {
  let key = "";
  for (let i = 0; i < 16; i += 1) {
    key += Math.floor(random() * 36)
      .toString(36)
      .slice(-1);
  }
  return key;
}

/** POST /groups/{id}/messages: the message as kept. With a photo uploaded
 * first (POST /me/message-media) the text may be empty. With `clientKey`
 * the same key sent again gives back the message kept the first time. */
export function sendGroupMessage(
  baseUrl: string,
  token: string,
  groupId: string,
  text: string,
  mediaId: string | null = null,
  clientKey: string | null = null,
  options: Options = {},
): Promise<AccountOutcome<GroupMessage>> {
  const body: GroupMessageRequest = {
    text: messageOf(text),
    ...(mediaId === null ? {} : { attachment: { media_id: mediaId } }),
    ...(clientKey === null ? {} : { client_key: clientKey }),
  };
  return ask(
    baseUrl,
    groupPath(groupId),
    { method: "POST", body, token },
    isGroupMessage,
    options,
  );
}

/** PUT /groups/{id}/messages/read: read up to now. */
export function readGroupChat(
  baseUrl: string,
  token: string,
  groupId: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(
    baseUrl,
    `${groupPath(groupId)}/read`,
    { method: "PUT", token },
    isNoBody,
    options,
  );
}

/** DELETE /group-messages/{id}: one's own, or anyone's for the admins; gone
 * for everybody. */
export function deleteGroupMessage(
  baseUrl: string,
  token: string,
  messageId: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(
    baseUrl,
    `/group-messages/${encodeURIComponent(messageId)}`,
    { method: "DELETE", token },
    isNoBody,
    options,
  );
}

/** GET /me/group-chats: the chats of one's groups for «Messages», the
 * latest message first. */
export function fetchGroupChats(
  baseUrl: string,
  token: string,
  options: Options = {},
): Promise<AccountOutcome<GroupChats>> {
  return ask(
    baseUrl,
    "/me/group-chats",
    { method: "GET", token },
    isGroupChats,
    options,
  );
}

/** Words for a call of the chat that did not go; null when it did. */
export function groupChatProblem(outcome: AccountOutcome<unknown>): string | null {
  if (outcome.kind === "ok") {
    return null;
  }
  if (outcome.kind === "unreachable") {
    return t("No connection. Try again when you are online.");
  }
  if (outcome.kind === "api_error") {
    switch (outcome.code) {
      case "session_expired":
      case "not_signed_in":
        return t(SESSION_ENDED);
      // The API's own words: a message it refuses as written.
      case "invalid_request":
        return outcome.message;
      case "too_many_requests":
        return t("Too many messages in a minute. Wait a moment and try again.");
      // Every text of the chat goes through the filter (GRUPPI.md §15).
      case "comment_rejected":
        return t("You can't send negative messages in this app.");
      // Out of the group, a group gone, or an API without the chat.
      case "http_error":
        return t("This chat is only for the group's members.");
    }
  }
  return accountProblem(outcome);
}

function isRecord(body: unknown): body is Record<string, unknown> {
  return typeof body === "object" && body !== null && !Array.isArray(body);
}

function isNoBody(body: unknown, status: number): body is null {
  return status === 204 && body === null;
}

function isChatGroup(body: unknown): body is GroupChatGroup {
  return (
    isRecord(body) &&
    typeof body.id === "string" &&
    typeof body.name === "string" &&
    (body.photo === null || typeof body.photo === "string") &&
    // The sports came later (TASK-540): absent, or a list of words.
    (body.sports === undefined ||
      (Array.isArray(body.sports) &&
        body.sports.every((sport) => typeof sport === "string")))
  );
}

export function isGroupMessage(body: unknown): body is GroupMessage {
  return (
    isRecord(body) &&
    typeof body.id === "string" &&
    typeof body.text === "string" &&
    typeof body.created_at === "string" &&
    isPerson(body.sender) &&
    typeof body.mine === "boolean" &&
    (body.attachment === null || isRecord(body.attachment))
  );
}

export function isGroupMessagesPage(body: unknown): body is GroupMessagesPage {
  return (
    isRecord(body) &&
    isChatGroup(body.group) &&
    typeof body.role === "string" &&
    ROLES.includes(body.role) &&
    Array.isArray(body.messages) &&
    body.messages.every(isGroupMessage) &&
    (body.next === null || typeof body.next === "string") &&
    isRecord(body.attachments) &&
    Array.isArray(body.attachments.kinds) &&
    (body.latest === null || typeof body.latest === "string")
  );
}

export function isGroupMessageNews(body: unknown): body is GroupMessageNews {
  return (
    isRecord(body) &&
    Array.isArray(body.messages) &&
    body.messages.every(isGroupMessage) &&
    typeof body.more === "boolean" &&
    typeof body.latest === "string"
  );
}

function isGroupChat(body: unknown): body is GroupChat {
  return (
    isRecord(body) &&
    isChatGroup(body.group) &&
    isGroupMessage(body.last) &&
    typeof body.unread === "boolean" &&
    typeof body.unread_count === "number"
  );
}

export function isGroupChats(body: unknown): body is GroupChats {
  return (
    isRecord(body) &&
    Array.isArray(body.chats) &&
    body.chats.every(isGroupChat) &&
    (body.next === null || typeof body.next === "string")
  );
}
