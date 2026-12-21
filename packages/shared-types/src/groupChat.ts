import type { GroupRole, MessageAttachment, Person, RunActivity } from "./index.ts";

/**
 * The chat of a group (TASK-495 part E, ADR-0402 precisazione E,
 * docs/GRUPPI.md §15, docs/API.md «Group chat»): one for each group, read
 * and written by its members only, from when they joined; words, a photo,
 * or both; every text through the filter of the comments. Read as the
 * private messages are: a page with `latest`, then `?after=` for what is new
 * (TASK-498). Mirrors services/api/shaperoute_api/group_chat.py.
 */

/** At most this many characters in a message, as a private one. */
export const GROUP_MESSAGE_MAX_LENGTH = 1000;

/**
 * POST /groups/{id}/messages. `text` may be empty with a photo uploaded
 * first (POST /me/message-media). 403 from outside the group, 404 for a
 * group not seen, 422 `comment_rejected` for a text the filter refuses.
 */
export interface GroupMessageRequest {
  text: string;
  attachment?: { media_id: string } | null;
  /**
   * The phone's key of this message (TASK-569, ADR-0445), made when «Send»
   * is pressed: sent again with a try after a timeout, the API gives back
   * the message made the first time, with no second push. Matches
   * CLIENT_KEY_PATTERN; left out, every send is a new message. Only for an
   * API with migration 0107: an API of before answers 422 to it.
   */
  client_key?: string;
}

/** The form of a phone's key (TASK-569): 8 to 64 letters, digits, - or _. */
export const CLIENT_KEY_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/**
 * What an app says in the header X-MuW-Reads when it shows the pictures of
 * a group's chat from their addresses (TASK-543, ADR-0429): then `photo` is
 * null and `photo_url` is the picture. Without it `photo` stays in base64.
 */
export const READS_GROUP_CHAT_PHOTO_URLS = "photo_urls";

/** Who wrote a message: a `Person`, with the address of its picture. */
export interface GroupChatPerson extends Person {
  /** GET /users/{public_id}/photo?v=…, a new address for a new picture;
   * null without one. Absent from an API of before. */
  photo_url?: string | null;
}

/** One message of a group's chat, as who asks sees it. */
export interface GroupMessage {
  id: string;
  /** Plain text: shown as text, never as a link or HTML. */
  text: string;
  created_at: string;
  /** Who wrote it: its name and small picture, never the email. */
  sender: GroupChatPerson;
  /** Who asks wrote it, and may delete it. */
  mine: boolean;
  /** A photo (`kind` "photo"); null for words only. */
  attachment: MessageAttachment | null;
}

/** The group of a chat, as its header and the list show it. */
export interface GroupChatGroup {
  id: string;
  name: string;
  /** The small square photo in base64; null without one, and for an app
   * that says READS_GROUP_CHAT_PHOTO_URLS. */
  photo: string | null;
  /** GET /groups/{id}/photo?v=…, a new address for a new photo; null
   * without one. Absent from an API of before (TASK-543). */
  photo_url?: string | null;
  /** The group's sports, for its sign when it has no photo (TASK-540 S).
   * Absent from an API of before: the sign is then the plain one. */
  sports?: RunActivity[];
}

/** GET /groups/{id}/messages: a page, the latest first. */
export interface GroupMessagesPage {
  group: GroupChatGroup;
  /** An admin or a co-admin deletes every message (DELETE
   * /group-messages/{id}); a member its own. */
  role: GroupRole;
  messages: GroupMessage[];
  /** The `cursor` of the page of older ones; null on the oldest. */
  next: string | null;
  attachments: {
    /** Empty while the server takes no photos. */
    kinds: "photo"[];
    photo_max_bytes: number;
  };
  /** The `after` of the next check; null on a page of older ones. */
  latest: string | null;
}

/** GET /groups/{id}/messages?after=: what came after a place. */
export interface GroupMessageNews {
  /** Those after `after`, the latest first. */
  messages: GroupMessage[];
  /** More came than a page holds: read the first page again. */
  more: boolean;
  /** The `after` of the next check. */
  latest: string;
}

/** One chat in the list of «Messages». */
export interface GroupChat {
  group: GroupChatGroup;
  last: GroupMessage;
  unread: boolean;
  /** Up to CONVERSATION_UNREAD_COUNT_MAX, as a private conversation. */
  unread_count: number;
}

/** GET /me/group-chats: the chats with a message who asks sees, the latest
 * message first. */
export interface GroupChats {
  chats: GroupChat[];
  next: string | null;
}

/**
 * The push of a message in a group's chat: `{ kind, group_id }`, and the app
 * opens the chat. At most one every five minutes for each group and member
 * while it has not read since; «Mute» of the group silences it.
 */
export interface GroupMessagePushData {
  kind: "group_message";
  group_id: string;
}
