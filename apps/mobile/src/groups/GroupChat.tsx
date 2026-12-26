import type {
  GroupMessage,
  GroupMessagesPage,
  MessageAttachment,
} from "@shaperoute/shared-types";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { sessionEnded } from "../account/messages";
import type { AccountOutcome } from "../api/accounts";
import { uploadMedia, type Upload } from "../api/messageMedia";
import { messageOf } from "../api/messages";
import { personPhotoSource } from "../api/people";
import { t } from "../i18n";
import { type AttachKind, AttachButton } from "../messages/AttachButton";
import { AttachmentPreview, type DraftStatus } from "../messages/AttachmentPreview";
import { attachmentLabel } from "../messages/attachmentText";
import {
  BOTTOM_WITHIN_PT,
  leavesGap,
  RHYTHM,
  type Rhythm,
  waitMs,
  wantsPage,
} from "../messages/conversationReading";
import { fileProblem } from "../messages/ConversationScreen";
import { MediaViewer } from "../messages/MediaViewer";
import { MessageMedia } from "../messages/MessageMedia";
import { dayTitle, opensDay, timeLabel } from "../messages/messageTime";
import { useMessagesDoor } from "../messages/messagesDoor";
import { type MessageFile, pickMessageFile } from "../messages/pickMessageMedia";
import { PersonPhoto } from "../profile/PersonPhoto";
import { useFollowsDoor } from "../social/followsDoor";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { BackButton } from "../ui/BackButton";
import { useBackCloses } from "../ui/backLayers";
import { EdgeKeyboardAvoidingView, useEdgeBack } from "../ui/EdgeBack";
import { GroupPicture } from "./GroupCard";
import {
  fetchGroupMessages,
  fetchNewGroupMessages,
  groupChatProblem,
  groupMessageTextProblem,
  newClientKey,
  readGroupChat,
  sendGroupMessage,
} from "./groupChatApi";
import {
  afterGroupNews,
  afterGroupPage,
  type ChatHeld,
  readWaitMs,
  showsSender,
} from "./groupChatReading";
import { useAskedGroup } from "./groupDoor";
import { GroupMessageSheet } from "./GroupMessageSheet";

/** How far from the top the older messages are asked for, in screens. */
const OLDER_WITHIN_SCREENS = 0.5;
/** The side of the group's picture in the title. */
const PICTURE_SIDE = 36;
/** The side of a member's picture above their messages. */
const SENDER_SIDE = 24;
/** At most one «read» to the API in this time (TASK-537, O14): a lively
 * chat does not cost a request for every message that comes. */
export const READ_EVERY_MS = 5_000;
const NO_MESSAGES: GroupMessage[] = [];

/** A photo chosen, until its message is sent. */
type Draft = {
  file: MessageFile;
  text: string;
  status: DraftStatus;
  /** Kept by the API already: a try again sends the message only. */
  mediaId: string | null;
};

type Shown = ChatHeld | { asked: string; problem: string };

function isHeld(shown: Shown | null, asked: string): shown is ChatHeld {
  return shown !== null && shown.asked === asked && "group" in shown;
}

type Props = {
  groupId: string;
  onBack: () => void;
  /** The title touched: the page of the group. */
  onOpenGroup: () => void;
  /** The tests' own: the fake fetch, the rhythm, the library, the files. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
  rhythm?: Rhythm;
  pick?: typeof pickMessageFile;
  upload?: Upload;
  readEveryMs?: number;
};

/**
 * The chat of a group (TASK-495 part E, docs/GRUPPI.md §15), over the app
 * as the group's page: its messages from the bottom up, each with the name
 * and the small picture of who wrote it above a run of theirs, one's own in
 * the app's yellow; words, and a photo from the «+». Read as a conversation
 * of two (conversationReading.ts): only what is new every few seconds,
 * slower when nobody writes, the page now and then; marked read when
 * another member wrote. A message touched long is deleted (one's own, or
 * anyone's for the admin and the co-admins) or reported. The title opens
 * the group's page.
 */
export function GroupChat({
  groupId,
  onBack,
  onOpenGroup,
  fetchFn,
  apiKey,
  rhythm = RHYTHM,
  pick = pickMessageFile,
  upload,
  readEveryMs = READ_EVERY_MS,
}: Props) {
  const insets = useSafeAreaInsets();
  const { apiUrl, account } = useFollowsDoor();
  const { recount } = useMessagesDoor();
  const { state, sessionEnded: onSessionEnded } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const asked = `${token ?? ""} ${groupId}`;
  const [shown, setShown] = useState<Shown | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sheet, setSheet] = useState<GroupMessage | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [viewing, setViewing] = useState<MessageAttachment | null>(null);
  // Android's «back» and the left edge on iOS are the «←».
  useBackCloses(sheet === null && viewing === null, onBack);
  const edge = useEdgeBack(onBack, sheet === null && viewing === null);
  // The newest message of another marked read: once each.
  const readUpTo = useRef<string | null>(null);
  // When the last «read» went, and the one waiting for its turn.
  const readSentAt = useRef<number | null>(null);
  const readTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sendRead = useRef(() => {});
  // Changes made here (a message sent, one deleted): a reading asked before
  // the last of them is older than the screen, and is left.
  const changed = useRef(0);
  // A message sent: the questions go fast again, from now.
  const wake = useRef(() => {});
  // How far what is held is complete: the `latest` of the last answer. A
  // page all above it leaves a gap (TASK-703).
  const upTo = useRef<string | null>(null);
  // Who reads is up among the older messages: a page that leaves a gap
  // would take them away, so it waits (`behind`) for the bottom.
  const up = useRef(false);
  const behind = useRef(false);
  const catchUp = useRef(() => {});
  const list = useRef<FlatList<GroupMessage>>(null);
  // The key of the message not yet answered (TASK-569 part E): the same
  // words and photo sent again keep it, so a try after an answer lost on
  // the way gets the message kept instead of a second one.
  const unanswered = useRef<{
    text: string;
    mediaId: string | null;
    key: string;
  } | null>(null);
  const options = { fetchFn, key: apiKey };
  const { fastMs, slowMs, slowestMs, slowAfterMs, slowestAfterMs, pageEveryMs } =
    rhythm;

  // A «read» waiting when the chat goes is sent then, not lost; and when the
  // app is left: later it would mark what comes meanwhile too.
  const flushRead = useCallback(() => {
    if (readTimer.current !== null) {
      clearTimeout(readTimer.current);
      readTimer.current = null;
      sendRead.current();
    }
  }, []);
  useEffect(() => flushRead, [flushRead]);

  const markRead = useCallback(
    (read: Pick<GroupMessagesPage, "messages">) => {
      const theirs = read.messages.find((m) => !m.mine);
      if (
        theirs === undefined ||
        theirs.id === readUpTo.current ||
        token === null ||
        apiUrl === null
      ) {
        return;
      }
      readUpTo.current = theirs.id;
      sendRead.current = () => {
        readSentAt.current = Date.now();
        void readGroupChat(apiUrl, token, groupId, { fetchFn, key: apiKey }).then(
          (outcome) => {
            if (outcome.kind === "ok") {
              recount();
            }
          },
        );
      };
      if (readTimer.current !== null) {
        // One waits already: it marks this one too.
        return;
      }
      const wait = readWaitMs(readSentAt.current, Date.now(), readEveryMs);
      if (wait === 0) {
        sendRead.current();
        return;
      }
      readTimer.current = setTimeout(() => {
        readTimer.current = null;
        sendRead.current();
      }, wait);
    },
    [apiKey, apiUrl, fetchFn, groupId, readEveryMs, recount, token],
  );

  useEffect(() => {
    if (token === null || apiUrl === null) {
      return;
    }
    let live = true;
    let onScreen = true;
    // One reading at a time: on a slow network they do not pile up.
    let reading = false;
    let owed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const pace: Rhythm = {
      fastMs,
      slowMs,
      slowestMs,
      slowAfterMs,
      slowestAfterMs,
      pageEveryMs,
    };
    let latest: string | null = null;
    let pageAt = 0;
    let newest: string | null = null;
    let spoke = Date.now();
    const plan = () => {
      if (timer !== null) {
        clearTimeout(timer);
      }
      timer = setTimeout(
        () => {
          timer = null;
          if (onScreen && !behind.current) {
            read(false);
          }
          plan();
        },
        waitMs(Date.now() - spoke, pace),
      );
    };
    const failed = (outcome: AccountOutcome<unknown>) => {
      // Without a connection what is on screen stays; out of the group, or
      // the group gone, the screen says so.
      const gone = outcome.kind === "api_error" && outcome.code === "http_error";
      setShown((was) =>
        isHeld(was, asked) && !gone
          ? was
          : { asked, problem: groupChatProblem(outcome) ?? "" },
      );
      if (sessionEnded(outcome)) {
        onSessionEnded(token);
      }
    };
    const read = (whole: boolean) => {
      if (reading) {
        owed = owed || whole;
        return;
      }
      reading = true;
      const since = changed.current;
      const place = latest;
      const page =
        whole || owed || place === null || wantsPage(place, Date.now() - pageAt, pace);
      owed = false;
      if (page || place === null) {
        void fetchGroupMessages(apiUrl, token, groupId, null, {
          fetchFn,
          key: apiKey,
        }).then((outcome) => {
          reading = false;
          if (!live || changed.current !== since) {
            return;
          }
          if (outcome.kind !== "ok") {
            failed(outcome);
            return;
          }
          const answer = outcome.value;
          const first = answer.messages[0]?.id ?? null;
          const gap = leavesGap(upTo.current, answer.next);
          behind.current = gap && up.current;
          if (behind.current) {
            // Not shown, so not read either.
            return;
          }
          latest = answer.latest;
          upTo.current = latest;
          pageAt = Date.now();
          if (newest !== null && first !== null && first !== newest) {
            spoke = Date.now();
            plan();
          }
          newest = first;
          setShown((was) =>
            afterGroupPage(isHeld(was, asked) ? was : null, asked, answer, gap),
          );
          markRead(answer);
        });
        return;
      }
      void fetchNewGroupMessages(apiUrl, token, groupId, place, {
        fetchFn,
        key: apiKey,
      }).then((outcome) => {
        reading = false;
        if (!live || changed.current !== since) {
          return;
        }
        if (outcome.kind !== "ok") {
          failed(outcome);
          return;
        }
        const answer = outcome.value;
        if (answer.more) {
          // More than the answer holds: the page says where it stands.
          read(true);
          return;
        }
        latest = answer.latest;
        upTo.current = latest;
        const first = answer.messages[0]?.id ?? null;
        if (first !== null) {
          newest = first;
          spoke = Date.now();
          plan();
        }
        setShown((was) => (isHeld(was, asked) ? afterGroupNews(was, answer) : was));
        markRead(answer);
      });
    };
    wake.current = () => {
      spoke = Date.now();
      plan();
    };
    catchUp.current = () => read(true);
    read(true);
    plan();
    const subscription = AppState.addEventListener("change", (next) => {
      const was = onScreen;
      onScreen = next === "active";
      if (!onScreen) {
        flushRead();
      }
      if (onScreen && !was) {
        spoke = Date.now();
        read(true);
        plan();
      }
    });
    return () => {
      live = false;
      wake.current = () => {};
      catchUp.current = () => {};
      if (timer !== null) {
        clearTimeout(timer);
      }
      subscription.remove();
    };
  }, [
    apiKey,
    apiUrl,
    asked,
    fastMs,
    fetchFn,
    flushRead,
    groupId,
    markRead,
    onSessionEnded,
    pageEveryMs,
    slowAfterMs,
    slowMs,
    slowestAfterMs,
    slowestMs,
    token,
  ]);

  const held = isHeld(shown, asked) ? shown : null;

  // The list gone (another chat, a problem): nobody is up in it.
  const listed = held !== null && held.messages.length > 0;
  useEffect(() => {
    if (!listed) {
      up.current = false;
      behind.current = false;
    }
  }, [listed]);

  /** At the bottom: what waited for it is read now. */
  const atBottom = useCallback(() => {
    up.current = false;
    if (behind.current) {
      behind.current = false;
      catchUp.current();
    }
  }, []);

  const scrolled = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      // Inverted: 0 is the bottom, where the newest message is.
      if (event.nativeEvent.contentOffset.y > BOTTOM_WITHIN_PT) {
        up.current = true;
      } else {
        atBottom();
      }
    },
    [atBottom],
  );

  const toBottom = useCallback(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
    atBottom();
  }, [atBottom]);

  // The chat asked for again while it is open (its push touched): to the
  // newest messages.
  const request = useAskedGroup();
  useEffect(() => toBottom(), [request, toBottom]);

  function update(change: (was: ChatHeld) => ChatHeld) {
    setShown((was) => (isHeld(was, asked) ? change(was) : was));
  }

  function failed(outcome: AccountOutcome<unknown>) {
    setProblem(groupChatProblem(outcome));
    if (sessionEnded(outcome) && token !== null) {
      onSessionEnded(token);
    }
  }

  function added(sent: GroupMessage) {
    changed.current += 1;
    wake.current();
    // Whoever writes goes to the newest messages, always: the page that
    // would wait for the bottom may still be on its way.
    toBottom();
    update((was) => ({
      ...was,
      messages: [sent, ...was.messages.filter((m) => m.id !== sent.id)],
    }));
  }

  /** The key of these words and photo: the one not yet answered when it is
   * the same message, a new one when anything changed. */
  function keyOf(words: string, mediaId: string | null): string {
    const was = unanswered.current;
    const kept = messageOf(words);
    if (was !== null && was.text === kept && was.mediaId === mediaId) {
      return was.key;
    }
    const key = newClientKey();
    unanswered.current = { text: kept, mediaId, key };
    return key;
  }

  function send() {
    if (token === null || apiUrl === null || held === null) {
      return;
    }
    const wrong = groupMessageTextProblem(text);
    if (wrong !== null) {
      setProblem(wrong);
      return;
    }
    setSending(true);
    setProblem(null);
    const key = keyOf(text, null);
    void sendGroupMessage(apiUrl, token, groupId, text, null, key, options).then(
      (outcome) => {
        setSending(false);
        if (outcome.kind !== "ok") {
          failed(outcome);
          return;
        }
        unanswered.current = null;
        setText("");
        added(outcome.value);
      },
    );
  }

  function choose(kind: AttachKind) {
    if (kind !== "photo") {
      return;
    }
    setProblem(null);
    void pick("photo").then((picked) => {
      if (picked.kind === "picked") {
        // What was written goes with it.
        setDraft({ file: picked.file, text, status: "ready", mediaId: null });
        setText("");
      } else if (picked.kind !== "cancelled") {
        setProblem(t("Could not open the picture. Try again."));
      }
    });
  }

  /** The photo first, then the message. */
  async function sendDraft() {
    if (token === null || apiUrl === null || draft === null) {
      return;
    }
    const { file } = draft;
    setDraft({ ...draft, status: "sending" });
    setProblem(null);
    const fail = (outcome: AccountOutcome<unknown>, mediaId: string | null) => {
      setDraft((was) => (was === null ? was : { ...was, status: "failed", mediaId }));
      setProblem(
        outcome.kind === "api_error" && outcome.code === "http_error"
          ? groupChatProblem(outcome)
          : fileProblem(outcome, "photo"),
      );
      if (sessionEnded(outcome)) {
        onSessionEnded(token);
      }
    };
    let mediaId = draft.mediaId;
    if (mediaId === null) {
      const kept = await uploadMedia(apiUrl, token, file.uri, file.mimeType, {
        key: apiKey,
        upload,
      });
      if (kept.kind !== "ok") {
        fail(kept, null);
        return;
      }
      mediaId = kept.value.id;
    }
    const outcome = await sendGroupMessage(
      apiUrl,
      token,
      groupId,
      draft.text,
      mediaId,
      keyOf(draft.text, mediaId),
      options,
    );
    if (outcome.kind !== "ok") {
      fail(outcome, mediaId);
      return;
    }
    unanswered.current = null;
    setDraft(null);
    added(outcome.value);
  }

  function loadOlder() {
    if (
      token === null ||
      apiUrl === null ||
      held === null ||
      held.next === null ||
      loadingOlder
    ) {
      return;
    }
    const cursor = held.next;
    setLoadingOlder(true);
    void fetchGroupMessages(apiUrl, token, groupId, cursor, options).then((outcome) => {
      setLoadingOlder(false);
      if (outcome.kind !== "ok") {
        return;
      }
      const page = outcome.value;
      update((was) => {
        if (was.next !== cursor) {
          // The chat began again from its newest page meanwhile: these go
          // below messages not read yet, and are asked again in turn.
          return was;
        }
        const seen = new Set(was.messages.map((m) => m.id));
        return {
          ...was,
          messages: [...was.messages, ...page.messages.filter((m) => !seen.has(m.id))],
          next: page.next,
        };
      });
    });
  }

  // Stable while one writes: a letter typed draws no bubble again (O14).
  const holdMessage = useCallback((message: GroupMessage) => setSheet(message), []);
  const openMedia = useCallback(
    (attachment: MessageAttachment) => setViewing(attachment),
    [],
  );
  const messages = held?.messages ?? NO_MESSAGES;
  const renderItem = useCallback(
    ({ item, index }: { item: GroupMessage; index: number }) => {
      const day = opensDay(messages, index);
      return (
        <Bubble
          message={item}
          day={day ? dayTitle(item.created_at, new Date()) : null}
          sender={showsSender(messages, index, day)}
          apiUrl={apiUrl}
          token={token}
          apiKey={apiKey}
          onOpen={openMedia}
          onHold={holdMessage}
        />
      );
    },
    [apiKey, apiUrl, holdMessage, messages, openMedia, token],
  );

  const padding = { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom };
  const group = held?.group ?? null;
  return (
    <EdgeKeyboardAvoidingView
      style={[StyleSheet.absoluteFill, styles.screen, edge.style]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      testID="group-chat"
      {...edge.handlers}
    >
      {edge.shade}
      <View style={[styles.inside, padding]}>
        <View style={styles.titleRow}>
          <BackButton onPress={onBack} />
          {group !== null && (
            <Pressable
              style={({ pressed }) => [styles.titleTap, pressed && styles.pressed]}
              onPress={onOpenGroup}
              accessibilityRole="button"
              accessibilityHint={t("Opens the group's page")}
              testID="group-chat-title"
            >
              <GroupPicture
                group={{ ...group, sports: group.sports ?? [] }}
                size={PICTURE_SIDE}
              />
              <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
                {group.name}
              </Text>
            </Pressable>
          )}
        </View>
        {shown === null || shown.asked !== asked ? (
          <Text style={styles.note}>{t("Loading…")}</Text>
        ) : !("group" in shown) ? (
          <Text style={[styles.note, styles.problemText]} accessibilityRole="alert">
            {shown.problem}
          </Text>
        ) : (
          <>
            {shown.messages.length === 0 ? (
              // Outside the list: an inverted list shows its empty part upside down.
              <View style={[styles.messages, styles.empty]} testID="group-chat-empty">
                <GroupPicture
                  group={{ ...shown.group, sports: shown.group.sports ?? [] }}
                  size={64}
                />
                <Text style={styles.emptyLine}>
                  {t("No messages yet. Say hi to the group.")}
                </Text>
              </View>
            ) : (
              <FlatList
                ref={list}
                testID="group-chat-messages"
                style={styles.messages}
                contentContainerStyle={styles.messagesContent}
                data={shown.messages}
                keyExtractor={(m) => m.id}
                // The latest at the bottom, where the box is.
                inverted
                onScroll={scrolled}
                onEndReached={loadOlder}
                onEndReachedThreshold={OLDER_WITHIN_SCREENS}
                renderItem={renderItem}
                ListFooterComponent={
                  shown.next === null ? null : loadingOlder ? (
                    <Text style={styles.note}>{t("Loading…")}</Text>
                  ) : (
                    <Pressable
                      style={({ pressed }) => [styles.older, pressed && styles.pressed]}
                      onPress={loadOlder}
                      accessibilityRole="button"
                    >
                      <Text style={styles.olderText}>{t("Show earlier messages")}</Text>
                    </Pressable>
                  )
                }
              />
            )}
            {problem !== null && (
              <Text style={styles.problemText} accessibilityRole="alert">
                {problem}
              </Text>
            )}
            {draft !== null ? (
              <AttachmentPreview
                file={draft.file}
                text={draft.text}
                status={draft.status}
                onText={(words) =>
                  setDraft((was) => (was === null ? was : { ...was, text: words }))
                }
                onSend={() => void sendDraft()}
                onCancel={() => setDraft(null)}
              />
            ) : (
              <View style={styles.box}>
                <AttachButton
                  kinds={shown.photos ? ["photo"] : []}
                  disabled={sending}
                  onPick={choose}
                />
                <TextInput
                  style={styles.input}
                  value={text}
                  onChangeText={setText}
                  placeholder={t("Write to the group…")}
                  placeholderTextColor={color.textFaint}
                  multiline
                  editable={!sending}
                  accessibilityLabel={t("Message")}
                />
                <Pressable
                  style={({ pressed }) => [
                    styles.send,
                    (pressed || sending || text.trim() === "") && styles.pressed,
                  ]}
                  onPress={send}
                  disabled={sending || text.trim() === ""}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: sending || text.trim() === "" }}
                >
                  <Text style={styles.sendText}>
                    {sending ? t("Sending…") : t("Send")}
                  </Text>
                </Pressable>
              </View>
            )}
          </>
        )}
      </View>
      {viewing !== null && token !== null && apiUrl !== null && (
        <MediaViewer
          attachment={viewing}
          apiUrl={apiUrl}
          token={token}
          apiKey={apiKey}
          onClose={() => setViewing(null)}
        />
      )}
      {sheet !== null && held !== null && token !== null && apiUrl !== null && (
        <GroupMessageSheet
          apiUrl={apiUrl}
          token={token}
          message={sheet}
          role={held.role}
          onDeleted={(message) => {
            changed.current += 1;
            update((was) => ({
              ...was,
              messages: was.messages.filter((m) => m.id !== message.id),
            }));
          }}
          onClose={() => setSheet(null)}
          onSessionEnded={onSessionEnded}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
    </EdgeKeyboardAvoidingView>
  );
}

/** One message (TASK-537: `memo`, its props kept the same while nothing
 * about it changes, so a letter typed or a message come draws only what
 * changed). */
const Bubble = memo(function Bubble({
  message,
  day,
  sender,
  apiUrl,
  token,
  apiKey,
  onOpen,
  onHold,
}: {
  message: GroupMessage;
  /** The title of the day this message opens; null inside a day. */
  day: string | null;
  /** The name and picture of who wrote go above it. */
  sender: boolean;
  /** Where its photo is read, above its text. */
  apiUrl: string | null;
  token: string | null;
  apiKey: string | null | undefined;
  /** A photo touched: opened on the whole screen. */
  onOpen: (attachment: MessageAttachment) => void;
  /** Touched long: the sheet to delete or report it. */
  onHold: (message: GroupMessage) => void;
}) {
  const { attachment } = message;
  const media =
    attachment && token !== null && apiUrl !== null ? (
      <MessageMedia
        attachment={attachment}
        apiUrl={apiUrl}
        token={token}
        apiKey={apiKey}
      />
    ) : null;
  const open =
    attachment && attachment.media_id !== null ? () => onOpen(attachment) : null;
  const hold = () => onHold(message);
  const words = [
    message.attachment ? attachmentLabel(message.attachment) : "",
    message.text,
  ]
    .filter((part) => part !== "")
    .join(", ");
  const said = message.mine
    ? t("You: {text}", { text: words })
    : `${message.sender.username}: ${words}`;
  const time = timeLabel(message.created_at);
  return (
    <View style={styles.message}>
      {day !== null && day !== "" && <Text style={styles.day}>{day}</Text>}
      {sender && (
        <View
          style={styles.sender}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <PersonPhoto
            person={message.sender}
            size={SENDER_SIDE}
            source={personPhotoSource(apiUrl, token, message.sender, apiKey)}
          />
          <Text style={styles.senderName} numberOfLines={1}>
            {message.sender.username}
          </Text>
        </View>
      )}
      <Pressable
        style={({ pressed }) => [
          styles.bubble,
          message.mine ? styles.mine : styles.theirs,
          pressed && styles.pressed,
        ]}
        onPress={open ?? undefined}
        onLongPress={hold}
        accessibilityRole={open === null ? "text" : "button"}
        accessibilityLabel={time === "" ? said : `${said}, ${time}`}
        accessibilityHint={
          message.mine
            ? t("Touch and hold to delete it")
            : t("Touch and hold to report it")
        }
        accessibilityActions={[{ name: "longpress" }]}
        onAccessibilityAction={hold}
      >
        {message.mine && media ? <View style={styles.mineMedia}>{media}</View> : media}
        {message.text !== "" && (
          <Text style={[styles.bubbleText, message.mine && styles.mineText]}>
            {message.text}
          </Text>
        )}
        {time !== "" && (
          <Text style={[styles.time, message.mine && styles.mineText]}>{time}</Text>
        )}
      </Pressable>
    </View>
  );
});

// As a conversation of two (ConversationScreen.tsx).
const styles = StyleSheet.create({
  screen: {
    backgroundColor: color.background,
  },
  inside: {
    flex: 1,
    gap: space.md,
    paddingHorizontal: space.lg,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  titleTap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: MIN_TAP_SIZE,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.input + space.xs,
    fontWeight: fontWeight.bold,
  },
  messages: {
    flex: 1,
  },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  emptyLine: {
    color: color.textMuted,
    fontSize: fontSize.body,
    textAlign: "center",
  },
  messagesContent: {
    gap: space.sm,
    paddingVertical: space.sm,
  },
  message: {
    gap: space.xs,
  },
  day: {
    alignSelf: "center",
    paddingVertical: space.xs,
    color: color.textMuted,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.semibold,
  },
  sender: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingTop: space.xs,
  },
  senderName: {
    color: color.textMuted,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.semibold,
  },
  // One's own in the app's yellow (ADR-0403); the others' neutral.
  bubble: {
    maxWidth: "80%",
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
  },
  mine: {
    alignSelf: "flex-end",
    backgroundColor: color.accent,
  },
  mineText: {
    color: color.onAccent,
  },
  mineMedia: {
    padding: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
  },
  theirs: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  bubbleText: {
    color: color.text,
    fontSize: fontSize.body,
  },
  time: {
    alignSelf: "flex-end",
    color: color.textMuted,
    fontSize: fontSize.label,
  },
  older: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  olderText: {
    color: color.textMuted,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.body,
    textAlign: "center",
    paddingVertical: space.lg,
  },
  problemText: {
    color: color.error,
    fontSize: fontSize.body,
    textAlign: "center",
  },
  box: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space.sm,
  },
  input: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    maxHeight: MIN_TAP_SIZE * 3,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.input,
  },
  send: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.lg,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  sendText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  pressed: {
    opacity: 0.6,
  },
});
