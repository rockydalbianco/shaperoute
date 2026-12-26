import type {
  GroupChatGroup,
  GroupMessage,
  GroupMessageNews,
  GroupMessagesPage,
  GroupRole,
} from "@shaperoute/shared-types";

/**
 * What an open group chat holds, and how a reading changes it (TASK-495
 * part E): the same rules as a conversation of two (conversationReading.ts,
 * TASK-498). The page over the messages held, the older pages read kept; the
 * news on top; an answer that changes nothing leaves the same object, so
 * React draws nothing again.
 */
export type ChatHeld = {
  asked: string;
  group: GroupChatGroup;
  /** An admin or a co-admin deletes every message; a member its own. */
  role: GroupRole;
  /** The latest first, as the API gives them. */
  messages: GroupMessage[];
  next: string | null;
  /** The «+» takes a photo: false while the server takes none. */
  photos: boolean;
};

/** Whether two things the API sent say the same. */
function same(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/** The newer messages of `page` over the ones held, the latest first. */
export function mergedGroup(
  held: GroupMessage[],
  page: GroupMessage[],
): GroupMessage[] {
  if (page.length === 0) {
    return [];
  }
  const fresh = new Set(page.map((m) => m.id));
  // As times: «…:00.5Z» is after «…:00Z», though it sorts before it.
  const oldest = Date.parse(page[page.length - 1].created_at);
  // What the page covers is as the page says: a message deleted is gone.
  const older = held.filter(
    (m) => !fresh.has(m.id) && Date.parse(m.created_at) < oldest,
  );
  return [...page, ...older];
}

/** The messages of `now`, each one the object held when it says the same. */
function kept(held: GroupMessage[], now: GroupMessage[]): GroupMessage[] {
  const byId = new Map(held.map((m) => [m.id, m]));
  const messages = now.map((m) => {
    const was = byId.get(m.id);
    return was !== undefined && same(was, m) ? was : m;
  });
  return messages.length === held.length && messages.every((m, i) => m === held[i])
    ? held
    : messages;
}

/** What the chat holds after a page read again; with a `gap` between the
 * page and the messages held (leavesGap, TASK-703) the page alone, from
 * which the older ones are read again. `was` itself when the page changes
 * nothing. */
export function afterGroupPage(
  was: ChatHeld | null,
  asked: string,
  page: GroupMessagesPage,
  gap = false,
): ChatHeld {
  const photos = page.attachments.kinds.includes("photo");
  if (was === null) {
    return {
      asked,
      group: page.group,
      role: page.role,
      messages: page.messages,
      next: page.next,
      photos,
    };
  }
  const messages = kept(
    was.messages,
    gap ? page.messages : mergedGroup(was.messages, page.messages),
  );
  // The older pages read stay: where they end is the cursor.
  const next = gap ? page.next : was.next;
  if (
    messages === was.messages &&
    next === was.next &&
    page.role === was.role &&
    photos === was.photos &&
    same(page.group, was.group)
  ) {
    return was;
  }
  return {
    asked,
    group: same(page.group, was.group) ? was.group : page.group,
    role: page.role,
    messages,
    next,
    photos,
  };
}

/** What the chat holds after the messages that came since: on top. `was`
 * itself when nothing came. */
export function afterGroupNews(was: ChatHeld, news: GroupMessageNews): ChatHeld {
  const fresh = new Set(news.messages.map((m) => m.id));
  // One's own message is held already, from its sending: once.
  const messages = kept(was.messages, [
    ...news.messages,
    ...was.messages.filter((m) => !fresh.has(m.id)),
  ]);
  return messages === was.messages ? was : { ...was, messages };
}

/**
 * Whether the name and picture of who wrote go above this message: another
 * member's, the first of a run of theirs (in time), or the first of a day.
 * `messages` the latest first.
 */
export function showsSender(
  messages: readonly GroupMessage[],
  index: number,
  opensDay: boolean,
): boolean {
  const message = messages[index];
  if (message.mine) {
    return false;
  }
  const before = index + 1 < messages.length ? messages[index + 1] : null;
  return (
    opensDay || before === null || before.sender.public_id !== message.sender.public_id
  );
}

/** Whether who holds the chat may delete `message`: its own, or anyone's
 * for the admin and the co-admins (the user's choice E4). */
export function mayDelete(role: GroupRole, message: GroupMessage): boolean {
  return message.mine || role === "admin" || role === "coadmin";
}

/**
 * How long a «read» waits before it goes to the API (TASK-537, O14): none
 * for the first, or once `everyMs` have passed since the last; otherwise
 * the rest of that time, and the messages come meanwhile go with it.
 */
export function readWaitMs(
  lastSentAt: number | null,
  now: number,
  everyMs: number,
): number {
  if (lastSentAt === null) {
    return 0;
  }
  return Math.max(0, lastSentAt + everyMs - now);
}
