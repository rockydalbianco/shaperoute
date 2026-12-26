import {
  MESSAGE_VIDEO_MAX_BYTES,
  MESSAGE_VIDEO_MAX_S,
  type ConversationState,
  type Message,
  type MessageAttachment,
  type MessageAttachmentWithLive,
  type MessageAttachmentWithOuting,
  type MessageDrawing,
  type MessagePostCard,
  type MessagesPage,
  type Person,
} from "@shaperoute/shared-types";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { sessionEnded } from "../account/messages";
import type { AccountOutcome } from "../api/accounts";
import { putPoster, uploadMedia, type Upload } from "../api/messageMedia";
import {
  acceptConversation,
  fetchMessageDrawing,
  clearConversation,
  fetchMessages,
  fetchNewMessages,
  isPage,
  messageProblem,
  messageTextProblem,
  readConversation,
  sendMessage,
} from "../api/messages";
import { type PersonPicture, personPhotoSource } from "../api/people";
import { useFavoritesDoor } from "../favorites/favoritesDoor";
import { openGroupRunPage } from "../groupRuns/groupRunDoor";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { t } from "../i18n";
import { PersonPhoto } from "../profile/PersonPhoto";
import { ReportMenu } from "../social/ReportMenu";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { type AttachKind, AttachButton, type FileKind } from "./AttachButton";
import { AttachmentPreview, type DraftStatus } from "./AttachmentPreview";
import { attachmentLabel } from "./attachmentText";
import {
  afterNews,
  afterPage,
  BOTTOM_WITHIN_PT,
  type Held,
  leavesGap,
  RHYTHM,
  type Rhythm,
  waitMs,
  wantsPage,
} from "./conversationReading";
import { DrawingPicker } from "./DrawingPicker";
import { favoriteOfMessage } from "./messageDrawing";
import { MediaViewer } from "./MediaViewer";
import { liveCardOpens } from "./LiveMessageCard";
import { MessageMedia } from "./MessageMedia";
import { MessageRecipe, opensRecipe } from "./MessageRecipe";
import { MessageSheet, type SheetFor } from "./MessageSheet";
import { dayTitle, opensDay, timeLabel } from "./messageTime";
import { useMessagesDoor } from "./messagesDoor";
import { type MessageFile, pickMessageFile } from "./pickMessageMedia";
import { VideoPoster } from "./VideoPoster";
import { LiveViewScreen } from "../liveShare/LiveViewScreen";
import { BackButton } from "../ui/BackButton";
import { buttonGlass } from "../ui/buttonGlass";
import { useGlassMode } from "../ui/useGlassMode";

/** How often an open conversation is asked again while the two write: a
 * reply within seconds. Slower after a while of silence (RHYTHM). */
export const CONVERSATION_EVERY_MS = RHYTHM.fastMs;

// Where the tests of before find it.
export { merged } from "./conversationReading";

/** How far from the top the older messages are asked for, in screens of the
 * list: they are there before the scroll gets to them. */
const OLDER_WITHIN_SCREENS = 0.5;

/** The side of the other's picture in the title. */
const PHOTO_SIDE = 36;
/** And in a conversation with nothing in it yet. */
const EMPTY_PHOTO_SIDE = 64;

/** A photo or a video chosen, until its message is sent. */
type Draft = {
  file: MessageFile;
  text: string;
  status: DraftStatus;
  /** Kept by the API already: a try again sends the message only. */
  mediaId: string | null;
};

/** A video's first picture, made while the text is written: its JPEG in
 * the cache, or null without one. */
type Poster = { promise: Promise<string | null>; done: (uri: string | null) => void };

function posterToCome(): Poster {
  let done: (uri: string | null) => void = () => {};
  const promise = new Promise<string | null>((resolve) => {
    done = resolve;
  });
  return { promise, done };
}

/** Why a photo or a video did not go, when the API says more than «try
 * again»; null for the rest. */
export function fileProblem(
  outcome: AccountOutcome<unknown>,
  kind: FileKind,
): string | null {
  if (outcome.kind !== "api_error") {
    return null;
  }
  switch (outcome.code) {
    case "too_many_requests":
      return kind === "video"
        ? t("Too many videos today. Try again tomorrow.")
        : t("Too many photos today. Try again tomorrow.");
    // The server's room for videos is full (507).
    case "http_error":
      return t("Videos can't be sent right now. Try again later.");
    case "invalid_request":
      return outcome.message;
  }
  return messageProblem(outcome);
}

type Shown = Held | { asked: string; problem: string };

type Props = {
  /** Who the conversation is with: from the list, a profile, a notification. */
  person: Person;
  onBack: () => void;
  /** The fake fetch of the tests, and their own time between two readings:
   * `everyMs` while the two write, `rhythm` for the rest of it. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
  everyMs?: number;
  rhythm?: Rhythm;
  /** The tests' own: the library, and the files sent. */
  pick?: typeof pickMessageFile;
  upload?: Upload;
};

/**
 * One conversation (TASK-319, ADR-0279): the messages from the bottom up,
 * and under them what who reads may do, as the API's `state` says: write
 * («open»); write one message, which the other gets as a request
 * («first»); wait for the other to accept («waiting»); or answer the
 * other's request with «Accept», «Delete» or «Block» («request»). Each
 * message says its time, and a title opens each day (TASK-353). The older
 * pages come while scrolling up; «Show earlier messages» stays for when
 * that fails. Asked again every few seconds while it is on screen, only
 * for what is new and slower when nobody writes (conversationReading.ts,
 * TASK-498), and marked read when the other wrote. A message touched long
 * is deleted
 * (one's own) or reported (the other's); the «…» of the title reports or
 * blocks the member.
 */
export function ConversationScreen({
  person,
  onBack,
  fetchFn,
  apiKey,
  everyMs = CONVERSATION_EVERY_MS,
  rhythm = RHYTHM,
  pick = pickMessageFile,
  upload,
}: Props) {
  const { apiUrl, account, recount, close, openConversation } = useMessagesDoor();
  const favorites = useFavoritesDoor();
  const drawings = useDrawingsDoor();
  const { state, sessionEnded: onSessionEnded } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const asked = `${token ?? ""} ${person.public_id}`;
  const [shown, setShown] = useState<Shown | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<SheetFor | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [viewing, setViewing] = useState<MessageAttachment | null>(null);
  // A live share opened from its card (TASK-468 part B1): whose, and which.
  const [watching, setWatching] = useState<{ id: string; name: string } | null>(null);
  // A recipe opened from its card (TASK-564 part D): its post's id.
  const [cooking, setCooking] = useState<string | null>(null);
  const [choosingDrawing, setChoosingDrawing] = useState(false);
  const poster = useRef<Poster | null>(null);
  // Asked to read again at once: a message refused may mean a request
  // still waiting, or a conversation gone.
  const [reads, setReads] = useState(0);
  // The newest message of the other marked read: once each.
  const readUpTo = useRef<string | null>(null);
  // Changes made here (a message sent, one deleted): a reading asked
  // before the last of them is older than the screen, and is left.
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
  const list = useRef<FlatList<Message>>(null);
  const options = { fetchFn, key: apiKey };
  const { slowMs, slowestMs, slowAfterMs, slowestAfterMs, pageEveryMs } = rhythm;

  const markRead = useCallback(
    (read: Pick<MessagesPage, "messages">) => {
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
      void readConversation(apiUrl, token, person.public_id, {
        fetchFn,
        key: apiKey,
      }).then((outcome) => {
        if (outcome.kind === "ok") {
          recount();
        }
      });
    },
    [apiKey, apiUrl, fetchFn, person.public_id, recount, token],
  );

  useEffect(() => {
    if (token === null || apiUrl === null) {
      return;
    }
    let live = true;
    let onScreen = true;
    // One reading at a time: on a slow network they do not pile up.
    let reading = false;
    // A page asked while another answer was on its way: the next reading.
    let owed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const pace: Rhythm = {
      fastMs: everyMs,
      slowMs,
      slowestMs,
      slowAfterMs,
      slowestAfterMs,
      pageEveryMs,
    };
    // Where the news are asked from: the `latest` of the last answer; null
    // before the first page, and with a server of before, which has none.
    let latest: string | null = null;
    let pageAt = 0;
    // The last message seen and the state said, to tell when either moves.
    let newest: string | null = null;
    let said: string | null = null;
    // When somebody last wrote: the rhythm is counted from here.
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
      const asking =
        page || place === null
          ? fetchMessages(apiUrl, token, person.public_id, null, {
              fetchFn,
              key: apiKey,
            })
          : fetchNewMessages(apiUrl, token, person.public_id, place, {
              fetchFn,
              key: apiKey,
            });
      void asking.then((outcome) => {
        reading = false;
        if (!live || changed.current !== since) {
          return;
        }
        if (outcome.kind !== "ok") {
          // Without a connection what is on screen stays; gone (a block,
          // an account deleted), the screen says so.
          const gone = outcome.kind === "api_error" && outcome.code === "http_error";
          setShown((was) =>
            was !== null && "state" in was && was.asked === asked && !gone
              ? was
              : { asked, problem: messageProblem(outcome) ?? "" },
          );
          if (sessionEnded(outcome)) {
            onSessionEnded(token);
          }
          return;
        }
        const answer = outcome.value;
        const first = answer.messages[0]?.id ?? null;
        if (isPage(answer)) {
          // The page: all of it, and where the news are asked from next.
          const gap = leavesGap(upTo.current, answer.next);
          behind.current = gap && up.current;
          if (behind.current) {
            // Not shown, so not read either.
            return;
          }
          latest = answer.latest ?? null;
          upTo.current = latest;
          pageAt = Date.now();
          if (said !== null && first !== null && first !== newest) {
            spoke = Date.now();
            plan();
          }
          newest = first;
          said = answer.state;
          setShown((was) =>
            afterPage(
              was !== null && "state" in was && was.asked === asked ? was : null,
              asked,
              answer,
              gap,
            ),
          );
          markRead(answer);
          return;
        }
        if (answer.more) {
          // More than the answer holds: the page says where it stands.
          read(true);
          return;
        }
        latest = answer.latest;
        upTo.current = latest;
        if (first !== null) {
          newest = first;
          spoke = Date.now();
          plan();
        }
        setShown((was) =>
          was !== null && "state" in was && was.asked === asked
            ? afterNews(was, answer)
            : was,
        );
        markRead(answer);
        if (answer.state !== said) {
          // Accepted, or a request now: the page says what may be attached.
          said = answer.state;
          read(true);
        }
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
    everyMs,
    fetchFn,
    markRead,
    onSessionEnded,
    pageEveryMs,
    person.public_id,
    reads,
    slowAfterMs,
    slowMs,
    slowestAfterMs,
    slowestMs,
    token,
  ]);

  const held =
    shown !== null && shown.asked === asked && "state" in shown ? shown : null;
  const who = held?.person ?? person;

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

  // The conversation asked for again while it is open (its push touched, a
  // new object each time): to the newest messages.
  useEffect(() => toBottom(), [person, toBottom]);

  function update(change: (was: Held) => Held) {
    setShown((was) =>
      was !== null && was.asked === asked && "state" in was ? change(was) : was,
    );
  }

  /** A message sent from here: on top, once, with what it `changes`. */
  function added(sent: Message, changes: Partial<Held> = {}) {
    changed.current += 1;
    wake.current();
    // Whoever writes goes to the newest messages, always: the page that
    // would wait for the bottom may still be on its way.
    toBottom();
    update((was) => ({
      ...was,
      ...changes,
      messages: [sent, ...was.messages.filter((m) => m.id !== sent.id)],
    }));
  }

  function failed(outcome: Parameters<typeof messageProblem>[0]) {
    setProblem(messageProblem(outcome));
    if (sessionEnded(outcome) && token !== null) {
      onSessionEnded(token);
    }
  }

  function send() {
    if (token === null || apiUrl === null || held === null) {
      return;
    }
    const wrong = messageTextProblem(text);
    if (wrong !== null) {
      setProblem(wrong);
      return;
    }
    const before = held.state;
    setSending(true);
    setProblem(null);
    void sendMessage(apiUrl, token, person.public_id, text, options).then((outcome) => {
      setSending(false);
      if (outcome.kind !== "ok") {
        // A request still waiting, or the conversation gone: the reading
        // says which, at once.
        if (outcome.kind === "api_error" && outcome.code === "http_error") {
          setReads((n) => n + 1);
          return;
        }
        failed(outcome);
        return;
      }
      setText("");
      // The one message of a request waits; a reply accepts.
      added(outcome.value, { state: before === "first" ? "waiting" : "open" });
      if (before === "request") {
        recount();
      }
    });
  }

  /** A drawing chosen in «Drawing»: it goes at once, with what was written. */
  function sendDrawing(drawing: MessageDrawing) {
    setChoosingDrawing(false);
    if (token === null || apiUrl === null) {
      return;
    }
    setSending(true);
    setProblem(null);
    void sendMessage(apiUrl, token, person.public_id, text, options, { drawing }).then(
      (outcome) => {
        setSending(false);
        if (outcome.kind !== "ok") {
          if (outcome.kind === "api_error" && outcome.code === "http_error") {
            setReads((n) => n + 1);
          }
          failed(outcome);
          return;
        }
        setText("");
        added(outcome.value);
      },
    );
  }

  /** A drawing touched: fetched whole and opened on the map, as a
   * favorite; «←» of its card comes back here. */
  function openDrawing(message: Message) {
    if (token === null || apiUrl === null) {
      return;
    }
    setProblem(null);
    void fetchMessageDrawing(apiUrl, token, message.id, options).then((outcome) => {
      if (outcome.kind !== "ok") {
        failed(outcome);
        return;
      }
      favorites.show(favoriteOfMessage(outcome.value, new Date()), () =>
        openConversation(person),
      );
      close();
    });
  }

  /** A post touched: opened as a notification opens one (the user's
   * choice, 2026-11-12): the conversation closes and the drawing comes on
   * the map with its card, its photos, comments and reactions. */
  function openPost(id: string) {
    drawings.open({ id });
    close();
  }

  /** The tap of an outing proposed (TASK-592 part E4b): its page, over the
   * app as a post's; none once it is no longer there to see. */
  function outingOpener(message: Message) {
    const outing = (message.attachment as MessageAttachmentWithOuting | null)?.outing;
    if (!outing) {
      return null;
    }
    return () => {
      openGroupRunPage(outing.id);
      close();
    };
  }

  /** The tap of a live share's bubble (TASK-468 part B1): the live in the
   * app while it can be seen; none once it has ended. */
  function liveOpener(message: Message) {
    const live = (message.attachment as MessageAttachmentWithLive | null)?.live;
    if (!liveCardOpens(live ?? null) || live === undefined || live === null) {
      return null;
    }
    const me = state.status === "signedIn" ? state.session.user.username : "";
    const name = message.mine ? me : person.username;
    return () => setWatching({ id: live.share_id, name });
  }

  /** The tap of a post's bubble; none for a post who reads may not open.
   * A recipe opens on its own page, over the conversation (TASK-564 part
   * D): it has no place on the map. */
  function postOpener(card: MessagePostCard | null | undefined) {
    if (!card) {
      return null;
    }
    return opensRecipe(card) ? () => setCooking(card.id) : () => openPost(card.id);
  }

  function choose(kind: AttachKind) {
    if (kind === "drawing") {
      setChoosingDrawing(true);
      return;
    }
    setProblem(null);
    void pick(kind).then((picked) => {
      switch (picked.kind) {
        case "picked":
          // What was written goes with it.
          setDraft({ file: picked.file, text, status: "ready", mediaId: null });
          setText("");
          poster.current = picked.file.kind === "video" ? posterToCome() : null;
          return;
        case "too_long":
          setProblem(
            t("This video is longer than {seconds} seconds. Choose a shorter one.", {
              seconds: MESSAGE_VIDEO_MAX_S,
            }),
          );
          return;
        case "too_large":
          setProblem(
            t("This video is too large: at most {mb} MB. Choose a shorter one.", {
              mb: MESSAGE_VIDEO_MAX_BYTES / 1_000_000,
            }),
          );
          return;
        case "pick_failed":
          setProblem(t("Could not open the picture. Try again."));
          return;
        case "cancelled":
          return;
      }
    });
  }

  function cancelDraft() {
    setDraft(null);
    poster.current = null;
  }

  /** The file first, its first picture if a video, then the message. */
  async function sendDraft() {
    if (token === null || apiUrl === null || held === null || draft === null) {
      return;
    }
    const { file } = draft;
    setDraft({ ...draft, status: "sending" });
    setProblem(null);
    const fail = (outcome: AccountOutcome<unknown>, mediaId: string | null) => {
      setDraft((was) => (was === null ? was : { ...was, status: "failed", mediaId }));
      setProblem(fileProblem(outcome, file.kind));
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
      const first = await poster.current?.promise;
      if (first) {
        // Without it the video still goes, as a dark square.
        await putPoster(apiUrl, token, mediaId, first, { key: apiKey, upload });
      }
    }
    const outcome = await sendMessage(
      apiUrl,
      token,
      person.public_id,
      draft.text,
      options,
      { media_id: mediaId },
    );
    if (outcome.kind !== "ok") {
      if (outcome.kind === "api_error" && outcome.code === "http_error") {
        // No longer open (a block, a request): the reading says so.
        setReads((n) => n + 1);
      }
      fail(outcome, mediaId);
      return;
    }
    cancelDraft();
    added(outcome.value);
  }

  function accept() {
    if (token === null || apiUrl === null) {
      return;
    }
    setBusy(true);
    setProblem(null);
    void acceptConversation(apiUrl, token, person.public_id, options).then(
      (outcome) => {
        setBusy(false);
        if (outcome.kind !== "ok") {
          failed(outcome);
          return;
        }
        update((was) => ({ ...was, state: "open" }));
        recount();
      },
    );
  }

  function remove() {
    if (token === null || apiUrl === null) {
      return;
    }
    setBusy(true);
    setProblem(null);
    void clearConversation(apiUrl, token, person.public_id, options).then((outcome) => {
      setBusy(false);
      if (outcome.kind !== "ok") {
        failed(outcome);
        return;
      }
      recount();
      onBack();
    });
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
    void fetchMessages(apiUrl, token, person.public_id, cursor, options).then(
      (outcome) => {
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
            messages: [
              ...was.messages,
              ...page.messages.filter((m) => !seen.has(m.id)),
            ],
            next: page.next,
          };
        });
      },
    );
  }

  function blocked() {
    recount();
    onBack();
  }

  return (
    <View style={styles.screen}>
      <View style={styles.titleRow}>
        <BackButton onPress={onBack} />
        <PersonPhoto
          person={who}
          size={PHOTO_SIDE}
          source={personPhotoSource(apiUrl, token, who, apiKey)}
        />
        <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
          {who.username}
        </Text>
        {token !== null && apiUrl !== null && held !== null && (
          <ReportMenu
            apiUrl={apiUrl}
            token={token}
            target={{ kind: "user", id: who.public_id }}
            person={who}
            onBlocked={blocked}
            onSessionEnded={onSessionEnded}
            fetchFn={fetchFn}
            apiKey={apiKey}
          />
        )}
      </View>
      {shown === null || shown.asked !== asked ? (
        <Text style={styles.note}>{t("Loading…")}</Text>
      ) : !("state" in shown) ? (
        <Text style={[styles.note, styles.problemText]}>{shown.problem}</Text>
      ) : (
        <>
          {shown.messages.length === 0 ? (
            // Outside the list: an inverted list shows its empty part upside down.
            <View style={styles.messages}>
              {(shown.state === "open" || shown.state === "first") &&
                draft === null && (
                  <Starters
                    person={who}
                    source={personPhotoSource(apiUrl, token, who, apiKey)}
                    onPick={setText}
                  />
                )}
            </View>
          ) : (
            <FlatList
              ref={list}
              testID="conversation-messages"
              style={styles.messages}
              contentContainerStyle={styles.messagesContent}
              data={shown.messages}
              keyExtractor={(m) => m.id}
              // The latest at the bottom, where the box is.
              inverted
              onScroll={scrolled}
              onEndReached={loadOlder}
              onEndReachedThreshold={OLDER_WITHIN_SCREENS}
              renderItem={({ item, index }) => (
                <Bubble
                  message={item}
                  day={
                    opensDay(shown.messages, index)
                      ? dayTitle(item.created_at, new Date())
                      : null
                  }
                  media={
                    item.attachment && token !== null && apiUrl !== null ? (
                      <MessageMedia
                        attachment={item.attachment}
                        apiUrl={apiUrl}
                        token={token}
                        apiKey={apiKey}
                      />
                    ) : null
                  }
                  onOpen={
                    (item.attachment?.kind as string | undefined) === "live"
                      ? liveOpener(item)
                      : (item.attachment?.kind as string | undefined) === "outing"
                        ? outingOpener(item)
                        : item.attachment?.kind === "drawing"
                          ? () => openDrawing(item)
                          : item.attachment?.kind === "post"
                            ? postOpener(item.attachment.post)
                            : item.attachment && item.attachment.media_id !== null
                              ? () => setViewing(item.attachment ?? null)
                              : null
                  }
                  onLongPress={() => setSheet({ kind: "message", message: item })}
                />
              )}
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
          {draft !== null && shown.state === "open" ? (
            <AttachmentPreview
              file={draft.file}
              text={draft.text}
              status={draft.status}
              onText={(words) =>
                setDraft((was) => (was === null ? was : { ...was, text: words }))
              }
              onSend={() => void sendDraft()}
              onCancel={cancelDraft}
            />
          ) : (
            <Foot
              state={shown.state}
              name={who.username}
              text={text}
              sending={sending}
              busy={busy}
              files={shown.files}
              onText={setText}
              onSend={send}
              onAttach={choose}
              onAccept={accept}
              onDelete={remove}
              onBlock={() => setSheet({ kind: "block", person: who })}
            />
          )}
        </>
      )}
      {draft !== null && draft.file.kind === "video" && draft.mediaId === null && (
        <VideoPoster
          key={draft.file.uri}
          videoUri={draft.file.uri}
          onPoster={(uri) => poster.current?.done(uri)}
        />
      )}
      {choosingDrawing && token !== null && apiUrl !== null && (
        <DrawingPicker
          apiUrl={apiUrl}
          token={token}
          onPick={sendDrawing}
          onClose={() => setChoosingDrawing(false)}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
      {viewing !== null && token !== null && apiUrl !== null && (
        <MediaViewer
          attachment={viewing}
          apiUrl={apiUrl}
          token={token}
          apiKey={apiKey}
          onClose={() => setViewing(null)}
        />
      )}
      {watching !== null && token !== null && apiUrl !== null && (
        <LiveViewScreen
          shareId={watching.id}
          name={watching.name}
          apiUrl={apiUrl}
          token={token}
          fetchFn={fetchFn}
          apiKey={apiKey}
          onClose={() => setWatching(null)}
        />
      )}
      {cooking !== null && token !== null && apiUrl !== null && (
        <MessageRecipe
          postId={cooking}
          apiUrl={apiUrl}
          token={token}
          fetchFn={fetchFn}
          apiKey={apiKey}
          onClose={() => setCooking(null)}
          onProblem={setProblem}
        />
      )}
      {sheet !== null && token !== null && apiUrl !== null && (
        <MessageSheet
          apiUrl={apiUrl}
          token={token}
          about={sheet}
          onDeleted={(message) => {
            changed.current += 1;
            update((was) => ({
              ...was,
              messages: was.messages.filter((m) => m.id !== message.id),
            }));
          }}
          onBlocked={blocked}
          onClose={() => setSheet(null)}
          onSessionEnded={onSessionEnded}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
    </View>
  );
}

function Bubble({
  message,
  day,
  media,
  onOpen,
  onLongPress,
}: {
  message: Message;
  /** The title of the day this message opens; null inside a day. */
  day: string | null;
  /** What it carries (TASK-333), above its text. */
  media: ReactNode;
  /** A photo or a video: opened on the whole screen. */
  onOpen: (() => void) | null;
  onLongPress: () => void;
}) {
  const words = [
    message.attachment ? attachmentLabel(message.attachment) : "",
    message.text,
  ]
    .filter((part) => part !== "")
    .join(", ");
  const said = message.mine ? t("You: {text}", { text: words }) : words;
  const time = timeLabel(message.created_at);
  return (
    <View style={styles.message}>
      {day !== null && day !== "" && <Text style={styles.day}>{day}</Text>}
      <Pressable
        style={({ pressed }) => [
          styles.bubble,
          message.mine ? styles.mine : styles.theirs,
          pressed && styles.pressed,
        ]}
        onPress={onOpen ?? undefined}
        onLongPress={onLongPress}
        accessibilityRole={onOpen === null ? "text" : "button"}
        accessibilityLabel={time === "" ? said : `${said}, ${time}`}
        accessibilityHint={
          message.mine
            ? t("Touch and hold to delete it")
            : t("Touch and hold to report it")
        }
        accessibilityActions={[{ name: "longpress" }]}
        onAccessibilityAction={onLongPress}
      >
        {message.mine && media ? (
          <View style={styles.mineMedia} testID="message-mine-media">
            {media}
          </View>
        ) : (
          media
        )}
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
}

/**
 * A conversation with nothing in it yet (TASK-458, the user's choice): who
 * it is with, a line, and three ways to begin. A touch writes the words in
 * the box and sends nothing: they can be changed first. It scrolls, for
 * when the keyboard leaves it little room.
 */
function Starters({
  person,
  source,
  onPick,
}: {
  person: Person;
  /** Their picture at its address (TASK-556); null: none. */
  source: PersonPicture | null;
  onPick: (text: string) => void;
}) {
  const plain = buttonGlass(useGlassMode(), "plain");
  const name = person.username;
  const starters = [
    t("Hi {name}!", { name }),
    t("I like your drawings"),
    t("Shall we run together?"),
  ];
  return (
    <ScrollView
      contentContainerStyle={styles.empty}
      keyboardShouldPersistTaps="handled"
      testID="conversation-empty"
    >
      <PersonPhoto person={person} size={EMPTY_PHOTO_SIDE} source={source} />
      <Text style={styles.emptyName} numberOfLines={1}>
        {name}
      </Text>
      <Text style={styles.emptyLine}>{t("Say hi to {name}.", { name })}</Text>
      {starters.map((starter) => (
        <Pressable
          key={starter}
          style={({ pressed }) => [styles.starter, plain, pressed && styles.pressed]}
          onPress={() => onPick(starter)}
          accessibilityRole="button"
          accessibilityHint={t("Writes it in the box. Nothing is sent yet.")}
        >
          <Text style={styles.starterText}>{starter}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

type FootProps = {
  state: ConversationState;
  name: string;
  text: string;
  sending: boolean;
  busy: boolean;
  files: AttachKind[];
  onText: (text: string) => void;
  onSend: () => void;
  onAttach: (kind: AttachKind) => void;
  onAccept: () => void;
  onDelete: () => void;
  onBlock: () => void;
};

/** Under the messages: the box, the wait, or the answers to a request. */
function Foot({
  state,
  name,
  text,
  sending,
  busy,
  files,
  onText,
  onSend,
  onAttach,
  onAccept,
  onDelete,
  onBlock,
}: FootProps) {
  // Before any answer: the hooks of every Foot are the same.
  const primary = buttonGlass(useGlassMode(), "primary");
  if (state === "waiting") {
    return (
      <Text style={styles.hint}>
        {t("Message request sent. You can write again when {name} accepts it.", {
          name,
        })}
      </Text>
    );
  }
  if (state === "request") {
    return (
      <View style={styles.request}>
        <Text style={styles.hint}>
          {t("{name} wants to send you a message.", { name })}
        </Text>
        <View style={styles.answers}>
          <Answer label={t("Accept")} onPress={onAccept} disabled={busy} />
          <Answer label={t("Delete")} onPress={onDelete} disabled={busy} />
          <Answer label={t("Block")} onPress={onBlock} disabled={busy} danger />
        </View>
      </View>
    );
  }
  const empty = text.trim() === "";
  return (
    <View style={styles.foot}>
      {state === "first" && (
        <Text style={styles.hint}>
          {t(
            "{name} gets this as a message request. You can send one message until they accept it.",
            { name },
          )}
        </Text>
      )}
      {/* Why the «+» is not there yet (TASK-458): a request is text only. */}
      {state === "first" && (
        <Text style={styles.hint}>
          {t("Photos, videos and drawings come after that.")}
        </Text>
      )}
      <View style={styles.box}>
        {state === "open" && (
          <AttachButton kinds={files} disabled={sending} onPick={onAttach} />
        )}
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={onText}
          placeholder={t("Write a message…")}
          placeholderTextColor={color.textFaint}
          multiline
          editable={!sending}
          accessibilityLabel={t("Message")}
        />
        <Pressable
          style={({ pressed }) => [
            styles.send,
            primary,
            (pressed || sending || empty) && styles.pressed,
          ]}
          onPress={onSend}
          disabled={sending || empty}
          accessibilityRole="button"
          accessibilityState={{ disabled: sending || empty }}
        >
          <Text style={styles.sendText}>{sending ? t("Sending…") : t("Send")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Answer({
  label,
  onPress,
  disabled,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
  danger?: boolean;
}) {
  const plain = buttonGlass(useGlassMode(), "plain");
  return (
    <Pressable
      style={({ pressed }) => [
        styles.answer,
        plain,
        (pressed || disabled) && styles.pressed,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
    >
      <Text style={[styles.answerText, danger && styles.danger]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    gap: space.md,
  },
  // As the title of «Find friends» (PeopleScreen.tsx).
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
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
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    paddingVertical: space.lg,
  },
  emptyName: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  emptyLine: {
    color: color.textMuted,
    fontSize: fontSize.body,
    textAlign: "center",
    paddingBottom: space.sm,
  },
  // Neutral: the green is «Send»'s and one's own bubbles'.
  starter: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  starterText: {
    color: color.text,
    fontSize: fontSize.body,
  },
  messagesContent: {
    gap: space.sm,
    paddingVertical: space.sm,
  },
  message: {
    gap: space.sm,
  },
  day: {
    alignSelf: "center",
    paddingVertical: space.xs,
    color: color.textMuted,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.semibold,
  },
  // One's own in the green of «Messages» (TASK-523 F3a, the user's choice
  // 21; the yellow, TASK-458's, stays the route's and the logo's): the
  // other's stay neutral.
  bubble: {
    maxWidth: "80%",
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
  },
  mine: {
    alignSelf: "flex-end",
    backgroundColor: color.section.messages,
  },
  // On the green, in every tone: the words and the time in the page's
  // colour (`messages/BubbleColours.test.tsx` keeps 4.5:1).
  mineText: {
    color: color.background,
  },
  // What one's own message carries sits on a neutral plate: a drawing's
  // line is yellow, and the words of a card are the tone's.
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
  hint: {
    color: color.textMuted,
    fontSize: fontSize.small,
    textAlign: "center",
  },
  foot: {
    gap: space.sm,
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
  // Filled with the green of «Messages», as one's own bubbles (TASK-523
  // F3a), the word in the page's colour.
  send: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.lg,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.section.messages,
  },
  sendText: {
    color: color.background,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  request: {
    gap: space.md,
  },
  answers: {
    flexDirection: "row",
    gap: space.sm,
  },
  answer: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  answerText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  danger: {
    color: color.error,
  },
  pressed: {
    opacity: 0.6,
  },
});
