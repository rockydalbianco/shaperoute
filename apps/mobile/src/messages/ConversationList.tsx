import type {
  Conversation,
  ConversationBox,
  ConversationsPage,
  Person,
} from "@shaperoute/shared-types";
import { type ReactNode, useEffect, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { sessionEnded } from "../account/messages";
import { fetchConversations, messageProblem } from "../api/messages";
import { type PersonPicture, personPhotoSource } from "../api/people";
import { GroupChatRow, inboxItems, useGroupChats } from "../groups/GroupChatRow";
import { t } from "../i18n";
import { PersonPhoto } from "../profile/PersonPhoto";
import { settingsRowFace, useSettingsGroup } from "../settings/settingsGroup";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Cascade } from "../ui/Cascade";
import { EmptyState } from "../ui/EmptyState";
import { ICON_SQUARE } from "../ui/IconSquare";
import { HEART } from "../ui/outlines";
import { messageLine } from "./attachmentText";
import { listWhen } from "./messageTime";
import { useMessagesDoor } from "./messagesDoor";
import { countLabel } from "./MessagesRow";

/** The side of a member's picture in the list, as in the lists of who follows. */
const PHOTO_SIDE = 48;

/** The sign of «Message requests» (Lucide, as the other line signs). */
const REQUESTS_SIGN = require("../../assets/ui/icons/mail-clock.png");
/** The sign's side in its square, as the rows of the Profile. */
const SIGN_SIDE = 22;

/** What the list has of a box. */
type Shown =
  | { kind: "ready"; conversations: Conversation[]; next: string | null }
  | { kind: "failed"; problem: string };

type Props = {
  box: ConversationBox;
  /** Read again each time it changes, the list on screen kept until the
   * new one comes. */
  visit?: number;
  /** A conversation touched: it opens over the list. */
  onOpen: (person: Person) => void;
  /** The fake fetch of the tests. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/** The line under a name: the latest message, «You: …» when one's own. */
export function previewOf(conversation: Conversation): string {
  // A photo, a video or a drawing in words (TASK-333).
  const line = messageLine(conversation.last);
  return conversation.last.mine ? t("You: {text}", { text: line }) : line;
}

/**
 * The conversations of «Messages», or the message requests (TASK-319,
 * ADR-0279), the latest message first, each with the other's picture and
 * name, the latest message on one line, when it was sent (TASK-353) and how
 * many the other wrote since it was read; a dot for a server that does not
 * say how many. In «Messages», «Message requests» at the top, with their
 * number. Read when it opens, and again when it comes back to the screen.
 * The chats of one's groups are in the inbox too, by their latest message
 * (TASK-495 part E).
 *
 * As the iPhone's «Settings» (TASK-523 F3b, ADR-0417): «Message requests» is
 * a row in a card of its own, its square filled with the orange of the
 * Profile's requests; the conversations sit in one card, a thin line between
 * two. The numbers of what is unread stay the badge's red.
 */
export function ConversationList({ box, visit, onOpen, fetchFn, apiKey }: Props) {
  const { apiUrl, account, unread, openList } = useMessagesDoor();
  const { state, sessionEnded: onSessionEnded } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const asked = `${token ?? ""} ${box}`;
  const [shown, setShown] = useState<{ asked: string; shown: Shown } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const chats = useGroupChats(box === "inbox" ? apiUrl : null, token, visit, {
    fetchFn,
    key: apiKey,
  });

  useEffect(() => {
    if (token === null || apiUrl === null) {
      return;
    }
    let live = true;
    void fetchConversations(apiUrl, token, box, null, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (!live) {
          return;
        }
        setShown({
          asked,
          shown:
            outcome.kind === "ok"
              ? {
                  kind: "ready",
                  conversations: outcome.value.conversations,
                  next: outcome.value.next,
                }
              : { kind: "failed", problem: messageProblem(outcome) ?? "" },
        });
        if (sessionEnded(outcome)) {
          onSessionEnded(token);
        }
      },
    );
    return () => {
      live = false;
    };
  }, [apiKey, apiUrl, asked, box, fetchFn, onSessionEnded, token, visit]);

  if (token === null || apiUrl === null) {
    return null;
  }
  const url = apiUrl;
  const own = token;
  const list = shown !== null && shown.asked === asked ? shown.shown : null;

  function loadMore() {
    if (list === null || list.kind !== "ready" || list.next === null) {
      return;
    }
    setLoadingMore(true);
    void fetchConversations(url, own, box, list.next, { fetchFn, key: apiKey }).then(
      (outcome) => {
        setLoadingMore(false);
        if (outcome.kind === "ok") {
          setShown((was) => more(was, asked, outcome.value));
        }
      },
    );
  }

  const requests = unread?.requests ?? 0;
  const items =
    list?.kind === "ready" ? inboxItems(list.conversations, list.next, chats) : [];
  return (
    <View style={styles.list}>
      {box === "inbox" && (
        <ListCard testID="message-requests-card">
          <Pressable
            style={({ pressed }) => [
              settingsRowFace(),
              styles.requests,
              pressed && styles.pressed,
            ]}
            onPress={() => openList("requests")}
            accessibilityRole="button"
            accessibilityLabel={
              requests > 0
                ? t("Message requests, {count} waiting", { count: requests })
                : t("Message requests")
            }
          >
            <View
              style={styles.square}
              testID="message-requests-square"
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
            >
              <Image
                source={REQUESTS_SIGN}
                style={styles.sign}
                testID="message-requests-sign"
              />
            </View>
            <Text style={styles.requestsText}>{t("Message requests")}</Text>
            {requests > 0 && (
              <View style={styles.count}>
                <Text style={styles.countText}>{String(requests)}</Text>
              </View>
            )}
            <Text style={styles.arrow}>›</Text>
          </Pressable>
        </ListCard>
      )}
      {list === null && <Text style={styles.note}>{t("Loading…")}</Text>}
      {list?.kind === "failed" && <Text style={styles.problem}>{list.problem}</Text>}
      {list?.kind === "ready" &&
        list.conversations.length === 0 &&
        (chats ?? []).length === 0 &&
        (box === "inbox" ? (
          // A page with nothing in it yet (TASK-339 part C1).
          <EmptyState
            outline={HEART}
            title={t("No messages yet")}
            message={t("Open someone's profile and tap Message to write to them.")}
            testID="messages-empty"
          />
        ) : (
          <Text style={styles.note}>{t("No message requests.")}</Text>
        ))}
      {list?.kind === "ready" && items.length > 0 && (
        <ListCard testID="conversations-card">
          {items.map((item, index) =>
            item.kind === "group" ? (
              <Cascade key={`group ${item.chat.group.id}`} index={index}>
                <View style={[settingsRowFace(), styles.cell]}>
                  <GroupChatRow chat={item.chat} />
                </View>
              </Cascade>
            ) : (
              <Cascade key={item.conversation.person.public_id} index={index}>
                <View style={[settingsRowFace(), styles.cell]}>
                  <Row
                    conversation={item.conversation}
                    source={personPhotoSource(
                      apiUrl,
                      token,
                      item.conversation.person,
                      apiKey,
                    )}
                    onPress={() => onOpen(item.conversation.person)}
                  />
                </View>
              </Cascade>
            ),
          )}
        </ListCard>
      )}
      {list?.kind === "ready" && list.next !== null && (
        <Pressable
          style={({ pressed }) => [
            styles.more,
            (pressed || loadingMore) && styles.pressed,
          ]}
          onPress={loadMore}
          disabled={loadingMore}
          accessibilityRole="button"
        >
          <Text style={styles.moreText}>{t("Show more")}</Text>
        </Pressable>
      )}
    </View>
  );
}

/**
 * A card of rows with the face of a group of «Settings» (`useSettingsGroup`,
 * the glass edges of TASK-469); its corners hide the first row's line, as
 * the Profile's card of what it keeps.
 */
function ListCard({ children, testID }: { children: ReactNode; testID: string }) {
  const face = useSettingsGroup();
  return (
    <View style={face} testID={testID}>
      <View style={styles.cardRows}>
        <View style={styles.firstLineHidden}>{children}</View>
      </View>
    </View>
  );
}

/** The page after, added to the list of the same account and box. */
function more(
  was: { asked: string; shown: Shown } | null,
  asked: string,
  page: ConversationsPage,
): { asked: string; shown: Shown } | null {
  if (was === null || was.asked !== asked || was.shown.kind !== "ready") {
    return was;
  }
  const seen = new Set(was.shown.conversations.map((c) => c.person.public_id));
  return {
    asked,
    shown: {
      kind: "ready",
      conversations: [
        ...was.shown.conversations,
        ...page.conversations.filter((c) => !seen.has(c.person.public_id)),
      ],
      next: page.next,
    },
  };
}

function Row({
  conversation,
  source,
  onPress,
}: {
  conversation: Conversation;
  /** Who it is with, at the address of their picture (TASK-556); null: none. */
  source: PersonPicture | null;
  onPress: () => void;
}) {
  const { person, unread, unread_count: count = 0 } = conversation;
  const preview = previewOf(conversation);
  const when = listWhen(conversation.last.created_at, new Date());
  // One name for the whole row: who, whether it is new, what it says, when.
  const words = !unread
    ? `${person.username}: ${preview}`
    : count > 1
      ? t("{name}, {count} new messages: {text}", {
          name: person.username,
          count: countLabel(count),
          text: preview,
        })
      : t("{name}, new message: {text}", { name: person.username, text: preview });
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={when === "" ? words : `${words}, ${when}`}
    >
      <PersonPhoto person={person} size={PHOTO_SIDE} source={source} />
      <View style={styles.words}>
        <Text style={styles.name} numberOfLines={1}>
          {person.username}
        </Text>
        <Text style={[styles.preview, unread && styles.previewNew]} numberOfLines={1}>
          {preview}
        </Text>
      </View>
      <View style={styles.side}>
        <Text style={[styles.when, unread && styles.whenNew]}>{when}</Text>
        {unread &&
          (count > 0 ? (
            <View style={styles.count} testID="conversation-unread-count">
              <Text style={styles.countText}>{countLabel(count)}</Text>
            </View>
          ) : (
            <View style={styles.dot} testID="conversation-unread" />
          ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: space.md,
  },
  cardRows: {
    borderRadius: radius.group,
    overflow: "hidden",
  },
  // The first row's line goes under the card's top edge.
  firstLineHidden: {
    marginTop: -StyleSheet.hairlineWidth,
  },
  requests: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: MIN_TAP_SIZE + space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  // Filled with the orange of the requests, the sign in the page's colour,
  // as the squares of the Profile (3:1 on the page: theme/hueContrast.test).
  square: {
    width: ICON_SQUARE,
    height: ICON_SQUARE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: color.hue.orange,
  },
  sign: {
    width: SIGN_SIDE,
    height: SIGN_SIDE,
    tintColor: color.background,
  },
  // A conversation inside the card: the card's room on either side.
  cell: {
    paddingHorizontal: space.md,
  },
  requestsText: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  // Someone waits for an answer: the red of the follow requests (TASK-239).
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
  arrow: {
    color: color.textMuted,
    fontSize: fontSize.title,
  },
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
  dot: {
    width: space.md,
    height: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.badge,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.body,
    textAlign: "center",
    paddingVertical: space.lg,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
    textAlign: "center",
  },
  more: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  moreText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  pressed: {
    opacity: 0.6,
  },
});
