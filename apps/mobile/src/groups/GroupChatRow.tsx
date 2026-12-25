import type { Conversation, GroupChat } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { messageLine } from "../messages/attachmentText";
import { listWhen } from "../messages/messageTime";
import { useMessagesDoor } from "../messages/messagesDoor";
import { countLabel } from "../messages/MessagesRow";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { GroupPicture } from "./GroupCard";
import { fetchGroupChats } from "./groupChatApi";
import { openGroupChat, useAskedGroup } from "./groupDoor";

/** The side of a group's picture in the list, as a member's. */
const PHOTO_SIDE = 48;

/** One line of «Messages»: a conversation of two, or a group's chat. */
export type InboxItem =
  | { kind: "conversation"; conversation: Conversation }
  | { kind: "group"; chat: GroupChat };

/**
 * The chats of one's groups for «Messages» (TASK-495 part E, the user's
 * choice E1): read when the list is, and again with it. Null until the API
 * has said, and for good with an API without them: then only the
 * conversations show. `onAnswered` is told each read that ended, by its
 * `visit`, also one that failed (TASK-680).
 */
export function useGroupChats(
  apiUrl: string | null,
  token: string | null,
  visit: number | undefined,
  options: {
    fetchFn?: typeof fetch;
    key?: string | null;
    onAnswered?: (visit: number | undefined) => void;
  } = {},
): GroupChat[] | null {
  const [held, setHeld] = useState<{ token: string; chats: GroupChat[] } | null>(null);
  const { fetchFn, key, onAnswered } = options;
  // A chat read over the list: its number goes when it closes, read again.
  const chatOpen = useAskedGroup()?.chat !== undefined;
  useEffect(() => {
    if (apiUrl === null || token === null || chatOpen) {
      return;
    }
    let live = true;
    void fetchGroupChats(apiUrl, token, { fetchFn, key }).then((outcome) => {
      if (!live) {
        return;
      }
      if (outcome.kind === "ok") {
        setHeld({ token, chats: outcome.value.chats });
      }
      onAnswered?.(visit);
    });
    return () => {
      live = false;
    };
  }, [apiUrl, chatOpen, fetchFn, key, onAnswered, token, visit]);
  return held !== null && held.token === token && apiUrl !== null ? held.chats : null;
}

/**
 * The conversations and the group chats in one list, the latest message
 * first. While older conversations are still to come (`next`), a chat older
 * than the last one shown waits for them: it comes in its place.
 */
export function inboxItems(
  conversations: readonly Conversation[],
  next: string | null,
  chats: readonly GroupChat[] | null,
): InboxItem[] {
  const items: InboxItem[] = conversations.map((conversation) => ({
    kind: "conversation",
    conversation,
  }));
  if (chats === null || chats.length === 0) {
    return items;
  }
  const last = conversations[conversations.length - 1];
  const until = next === null || last === undefined ? null : at(last.last.created_at);
  const shown = chats
    .filter((chat) => until === null || at(chat.last.created_at) >= until)
    .map((chat): InboxItem => ({ kind: "group", chat }));
  return [...items, ...shown].sort((a, b) => at(lastOf(b)) - at(lastOf(a)));
}

function lastOf(item: InboxItem): string {
  return item.kind === "group"
    ? item.chat.last.created_at
    : item.conversation.last.created_at;
}

function at(time: string): number {
  const parsed = Date.parse(time);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** The line under a group's name: who wrote the latest message, and what. */
export function groupPreviewOf(chat: GroupChat): string {
  const line = messageLine(chat.last);
  return chat.last.mine
    ? t("You: {text}", { text: line })
    : `${chat.last.sender.username}: ${line}`;
}

/**
 * A group's chat in «Messages», as a conversation's row: the group's
 * picture and name, the latest message on one line, when, and how many are
 * new. A touch opens the chat over the app.
 */
export function GroupChatRow({ chat }: { chat: GroupChat }) {
  const { close } = useMessagesDoor();
  const { group, unread, unread_count: count } = chat;
  const preview = groupPreviewOf(chat);
  const when = listWhen(chat.last.created_at, new Date());
  const words = !unread
    ? `${group.name}: ${preview}`
    : count > 1
      ? t("{name}, {count} new messages: {text}", {
          name: group.name,
          count: countLabel(count),
          text: preview,
        })
      : t("{name}, new message: {text}", { name: group.name, text: preview });
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => {
        // «Messages» over the app, when it is, makes room for the chat.
        close();
        openGroupChat(group.id);
      }}
      accessibilityRole="button"
      accessibilityLabel={when === "" ? words : `${words}, ${when}`}
      testID="group-chat-row"
    >
      <GroupPicture
        group={{ ...group, sports: group.sports ?? [] }}
        size={PHOTO_SIDE}
      />
      <View style={styles.words}>
        <Text style={styles.name} numberOfLines={1}>
          {group.name}
        </Text>
        <Text style={[styles.preview, unread && styles.previewNew]} numberOfLines={1}>
          {preview}
        </Text>
      </View>
      <View style={styles.side}>
        <Text style={[styles.when, unread && styles.whenNew]}>{when}</Text>
        {unread && count > 0 && (
          <View style={styles.count} testID="group-chat-unread-count">
            <Text style={styles.countText}>{countLabel(count)}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

// As a conversation's row (ConversationList.tsx).
const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.sm,
  },
  words: {
    flex: 1,
    gap: space.xs / 2,
  },
  name: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  preview: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  previewNew: {
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  side: {
    alignItems: "flex-end",
    gap: space.xs,
  },
  when: {
    color: color.textMuted,
    fontSize: fontSize.detail,
  },
  whenNew: {
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  count: {
    minWidth: space.xl,
    height: space.xl,
    paddingHorizontal: space.xs,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.badge,
  },
  countText: {
    color: color.onBadge,
    fontSize: fontSize.small,
    fontWeight: fontWeight.bold,
  },
  pressed: {
    opacity: 0.6,
  },
});
