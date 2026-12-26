import type {
  Conversation,
  ConversationBox,
  ConversationsPage,
  Person,
} from "@shaperoute/shared-types";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { sessionEnded } from "../account/messages";
import type { AccountOutcome } from "../api/accounts";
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

/** A box as far as it was read, and where what is older starts. */
type Read = { conversations: Conversation[]; next: string | null };

/** What the list has of the box `asked` (an account's: its token is in it). */
type Shown = {
  asked: string;
  /** Which reading ended last: its `turn`. */
  turn: number;
  /** The last reading that came; null when none did. */
  read: Read | null;
  /** Why the last one did not come, in words; null when it did. */
  problem: string | null;
};

type Props = {
  box: ConversationBox;
  /** Read again each time it changes, the list on screen kept until the
   * new one comes. */
  visit?: number;
  /** A conversation touched: it opens over the list. */
  onOpen: (person: Person) => void;
  /** Everything the last `visit` asked has answered, also when it failed:
   * the end of a pull to refresh (TASK-680). */
  onRead?: () => void;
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
 * A read that fails takes nothing off the screen (TASK-680): the list stays
 * with the problem in a small line over it. With nothing to show yet, the
 * problem and «Try again».
 *
 * As the iPhone's «Settings» (TASK-523 F3b, ADR-0417): «Message requests» is
 * a row in a card of its own, its square filled with the orange of the
 * Profile's requests; the conversations sit in one card, a thin line between
 * two. The numbers of what is unread stay the badge's red.
 */
export function ConversationList({
  box,
  visit,
  onOpen,
  onRead,
  fetchFn,
  apiKey,
}: Props) {
  const { apiUrl, account, unread, openList } = useMessagesDoor();
  const { state, sessionEnded: onSessionEnded } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const asked = `${token ?? ""} ${box}`;
  const [shown, setShown] = useState<Shown | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // «Try again» asks everything once more, as another visit does.
  const [tries, setTries] = useState(0);
  const turn = (visit ?? 0) + tries;
  const [chatsTurn, setChatsTurn] = useState<number>();
  const chats = useGroupChats(box === "inbox" ? apiUrl : null, token, turn, {
    fetchFn,
    key: apiKey,
    onAnswered: setChatsTurn,
  });
  // Another account's list, or another box's, is not this one's to show.
  const mine = shown !== null && shown.asked === asked ? shown : null;
  const list = mine?.read ?? null;
  const problem = mine?.problem ?? null;
  // The list as it is now, for a reading on its way.
  const onScreen = useRef<Read | null>(null);
  useEffect(() => {
    onScreen.current = list;
  });

  useEffect(() => {
    if (token === null || apiUrl === null) {
      return;
    }
    let live = true;
    void readBox(
      (cursor) =>
        fetchConversations(apiUrl, token, box, cursor, { fetchFn, key: apiKey }),
      () => (live ? onScreen.current : null),
    ).then((outcome) => {
      if (!live) {
        return;
      }
      setShown((was) => ({
        asked,
        turn,
        read:
          outcome.kind === "ok"
            ? outcome.value
            : was !== null && was.asked === asked
              ? was.read
              : null,
        problem: messageProblem(outcome),
      }));
      if (sessionEnded(outcome)) {
        onSessionEnded(token);
      }
    });
    return () => {
      live = false;
    };
  }, [apiKey, apiUrl, asked, box, fetchFn, onSessionEnded, token, turn]);

  const reading =
    token !== null &&
    apiUrl !== null &&
    (mine?.turn !== turn || (box === "inbox" && chatsTurn !== turn));
  useEffect(() => {
    if (!reading) {
      onRead?.();
    }
  }, [onRead, reading]);

  if (token === null || apiUrl === null) {
    return null;
  }
  const url = apiUrl;
  const own = token;

  function loadMore() {
    if (list === null || list.next === null) {
      return;
    }
    const cursor = list.next;
    setLoadingMore(true);
    void fetchConversations(url, own, box, cursor, { fetchFn, key: apiKey }).then(
      (outcome) => {
        setLoadingMore(false);
        if (outcome.kind === "ok") {
          setShown((was) => more(was, asked, cursor, outcome.value));
        }
      },
    );
  }

  function tryAgain() {
    setShown(null);
    setTries((n) => n + 1);
  }

  const requests = unread?.requests ?? 0;
  const items = list === null ? [] : inboxItems(list.conversations, list.next, chats);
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
      {mine === null && <Text style={styles.note}>{t("Loading…")}</Text>}
      {problem !== null && (
        <Text
          style={[styles.problem, list !== null && styles.problemLine]}
          accessibilityRole="alert"
          testID="conversations-problem"
        >
          {problem}
        </Text>
      )}
      {problem !== null && list === null && (
        <Pressable
          style={({ pressed }) => [styles.more, pressed && styles.pressed]}
          onPress={tryAgain}
          accessibilityRole="button"
          testID="conversations-again"
        >
          <Text style={styles.moreText}>{t("Try again")}</Text>
        </Pressable>
      )}
      {list !== null &&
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
      {items.length > 0 && (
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
      {list !== null && list.next !== null && (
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

/**
 * A box read from its first page as far down as it is on screen (TASK-680),
 * so that reading it again takes away nothing «Show more» brought. Each of
 * those pages is asked, and not the first alone joined to the others as they
 * were: a conversation read or deleted since then would stay there as it
 * was. One page that does not come is the whole reading that did not.
 * `onScreen` is asked at each page: «Show more» may answer meanwhile.
 */
async function readBox(
  page: (cursor: string | null) => Promise<AccountOutcome<ConversationsPage>>,
  onScreen: () => Read | null,
): Promise<AccountOutcome<Read>> {
  let read: Read = { conversations: [], next: null };
  for (;;) {
    const outcome = await page(read.next);
    if (outcome.kind !== "ok") {
      return outcome;
    }
    const before = read.conversations.length;
    read = joined(read, outcome.value);
    // A page with nobody new in it is the end, whatever it says comes after.
    if (read.conversations.length === before || !isMissing(onScreen(), read)) {
      return { kind: "ok", value: read };
    }
  }
}

/** Whether a conversation on screen is still to come after what was read. One
 * that is not in it, and more recent than its end, was deleted: none to wait
 * for. */
function isMissing(was: Read | null, read: Read): boolean {
  const last = read.conversations[read.conversations.length - 1];
  if (was === null || read.next === null || last === undefined) {
    return false;
  }
  const until = Date.parse(last.last.created_at);
  const seen = new Set(read.conversations.map((c) => c.person.public_id));
  return was.conversations.some(
    (c) => !seen.has(c.person.public_id) && Date.parse(c.last.created_at) <= until,
  );
}

/** The page after what was read, nobody twice. */
function joined(read: Read, page: ConversationsPage): Read {
  const seen = new Set(read.conversations.map((c) => c.person.public_id));
  return {
    conversations: [
      ...read.conversations,
      ...page.conversations.filter((c) => !seen.has(c.person.public_id)),
    ],
    next: page.next,
  };
}

/** The page after `cursor`, added to the list of the same account and box
 * that ends there: one read again meanwhile goes on from its own end. */
function more(
  was: Shown | null,
  asked: string,
  cursor: string,
  page: ConversationsPage,
): Shown | null {
  if (was === null || was.asked !== asked || was.read === null) {
    return was;
  }
  return was.read.next === cursor
    ? { ...was, read: joined(was.read, page), problem: null }
    : was;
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
  // Over a list that stays: a small line, not in its place.
  problemLine: {
    fontSize: fontSize.small,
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
