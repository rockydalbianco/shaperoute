import type { LiveAudience, RunActivity } from "@shaperoute/shared-types";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { t } from "../i18n";
import { armProblem, askAgain, NOT_ARMED } from "../safetyCheckin/checkinAlerts";
import { CheckinLine } from "../safetyCheckin/CheckinLine";
import {
  type CheckinDraft,
  CheckinSection,
  firstDraft,
  isIncomplete,
} from "../safetyCheckin/CheckinSection";
import { armCheckin } from "../safetyCheckin/checkinStore";
import { startLiveAsking } from "../safetyCheckin/openCheckinAsk";
import { SAFETY_CHECKIN_ON } from "../safetyCheckin/safetyCheckinOn";
import { runActivityOf } from "../settings/sport";
import { useSport } from "../settings/useSport";
import { useFollowsDoor } from "../social/followsDoor";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { askChoices } from "../ui/askChoices";
import { SheetModal } from "../ui/SheetModal";
import { useGlassSheet } from "../ui/SheetGlass";
import { Tap } from "../ui/Tap";
import type { LiveRecording } from "./liveRecording";
import {
  liveHeart,
  liveInFeed,
  liveShareLink,
  liveShareStatus,
  type StartOutcome,
  stopLiveShare,
  useLiveShare,
} from "./liveShareStore";
import { SendLiveSheet } from "./SendLiveSheet";
import { glassRaise } from "../ui/glassRaise";
import { useGlassMode } from "../ui/useGlassMode";

/**
 * «Share live» on the recording screen (TASK-424 part B1, ADR-0352;
 * docs/UI.md «La corsa»). With an account, a button: it opens the sheet
 * that says what whoever has the link sees, heart rate included; «Share
 * link» makes the link and, once the sheet is down, opens the phone's
 * share sheet with one line and the link. While it shares, «Sharing live»:
 * a touch asks, then stops it. Without an account, «Sign in to share live»
 * in grey, with nothing to touch. Never on by itself. A swim in a pool and
 * a workout at the gym (part B2) have it too, with no map: the sheet says
 * what their page shows.
 *
 * TASK-468 part B1 (ADR-0381): the sheet also offers «Send in MuW», the
 * share in a message to people chosen in the app (made without its link),
 * and «Show my heart rate» for them, off unless turned on. While it
 * shares, a touch offers «Send in MuW», «Share link» and «Stop sharing».
 *
 * TASK-597 part C2 (ADR-0463), off with SAFETY_CHECKIN_ON: with a map, the
 * sheet also offers the safety check-in, and its line is under the button
 * while the live is on.
 */

/** A recording with no map (part B2): its activity, and for a swim in a
 * pool its pool. */
export type Trackless = { activity: RunActivity; poolLengthM?: number | null };

type Props = {
  /** A link can be made now: the activity is under way. While one is on,
   * «Sharing live» shows whatever this says, so it can be stopped. */
  canStart: boolean;
  /** What is being recorded, over the sport of «Settings» (`RunCard`). */
  sport?: RunActivity;
  /** A recording with no map; absent, the sport of «Settings», with one. */
  trackless?: Trackless;
  /** For the tests: the fetch and the API key. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
  /** SAFETY_CHECKIN_ON; the tests turn it on. */
  safetyOn?: boolean;
};

/** The line the share sheet carries. */
export function liveShareMessage(url: string): string {
  return t("Follow my activity live on MuW: {url}", { url });
}

/** «Share link» while sharing: the link (made now for a share made for the
 * chat), then the phone's share sheet. */
async function shareLinkNow(): Promise<void> {
  const url = await liveShareLink();
  if (url !== null) {
    void Share.share({ message: liveShareMessage(url) }).catch(() => undefined);
  }
}

/** «Live in the Feed» (TASK-468 part B2a, the user's choices 1 and 6):
 * who can follow, then `onChoose`. */
export function askWhoFollows(onChoose: (audience: LiveAudience) => void): void {
  Alert.alert(t("Who can follow"), undefined, [
    { text: t("Followers"), onPress: () => onChoose("followers") },
    { text: t("Everyone"), onPress: () => onChoose("everyone") },
    { text: t("Not now"), style: "cancel" },
  ]);
}

/** What a touch on «Sharing live» offers (TASK-468 parts B1 and B2a). More
 * than Android's alert shows: asked with `askChoices` (TASK-720). */
export function sharingMenu(onSend: () => void): void {
  askChoices(t("Sharing live"), undefined, [
    { text: t("Send in MuW"), onPress: onSend },
    {
      text: t("Live in the Feed"),
      onPress: () => askWhoFollows((audience) => void liveInFeed(audience)),
    },
    { text: t("Share link"), onPress: () => void shareLinkNow() },
    { text: t("Stop sharing"), style: "destructive", onPress: confirmStopSharing },
    { text: t("Keep sharing"), style: "cancel" },
  ]);
}

/** Asks, then stops sharing: the link stops working now; a share without
 * a link says nobody can follow any more (the user's choice 8). */
export function confirmStopSharing(): void {
  const now = liveShareStatus();
  const linked = now.kind === "sharing" && now.url !== null;
  const what = linked
    ? t("The link stops working now.")
    : t("Nobody can follow you any more.");
  Alert.alert(t("Stop sharing?"), what, [
    { text: t("Keep sharing"), style: "cancel" },
    {
      text: t("Stop sharing"),
      style: "destructive",
      onPress: () => void stopLiveShare(),
    },
  ]);
}

/** What the sheet asked for, on a live of one's own that started while it was
 * open (a planned one, say): that live, as chosen here. Before, the button
 * did nothing and said nothing (TASK-597 part C2). */
async function shareOneOn(
  link: boolean,
  heart: boolean,
  audience?: LiveAudience,
): Promise<StartOutcome> {
  if (
    !(await liveHeart(heart)) ||
    (audience !== undefined && !(await liveInFeed(audience)))
  ) {
    return { kind: "failed" };
  }
  if (!link) {
    return { kind: "started_without_link" };
  }
  const url = await liveShareLink();
  return url === null ? { kind: "failed" } : { kind: "started", url };
}

function recordingOf(trackless?: Trackless): LiveRecording {
  if (trackless === undefined) {
    return "track";
  }
  return typeof trackless.poolLengthM === "number" ? "pool" : "gym";
}

export function LiveShareButton({
  canStart,
  sport: recorded,
  trackless,
  fetchFn,
  apiKey,
  safetyOn = SAFETY_CHECKIN_ON,
}: Props) {
  // The chip stands out of the glass (TASK-469 A7c).
  const chipRaise = glassRaise(useGlassMode());
  const { apiUrl, account } = useFollowsDoor();
  // Its own recording's live. While one of another is on (a workout made small
  // may have one under a run) there is no button: this one is not shared, and
  // cannot be until that one ends.
  const of = recordingOf(trackless);
  const status = useLiveShare(of);
  const settings = runActivityOf(useSport());
  const sport = recorded ?? settings;
  const activity = trackless?.activity ?? sport;
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // TASK-468 part B1: the heart rate to the viewers in the app, and the
  // people sheet. It opens once the consent sheet is down, as the phone's.
  const [heart, setHeart] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const toChoose = useRef(false);
  // The link made, until the sheet has gone: iOS opens one sheet at a time,
  // and the phone's, shown while ours is closing, never comes up
  // (TASK-358).
  const toShare = useRef<string | null>(null);
  const session = account.state.status === "signedIn" ? account.state.session : null;
  const api =
    session === null || apiUrl === null
      ? null
      : { baseUrl: apiUrl, token: session.token, fetchFn, key: apiKey };
  // TASK-597 part C2: only for an activity with a map, as the API.
  const withCheckin = safetyOn && trackless === undefined;
  const [draft, setDraft] = useState<CheckinDraft>(() => firstDraft(false));
  const changeDraft = useCallback(
    (next: (was: CheckinDraft) => CheckinDraft) => setDraft(next),
    [],
  );
  const [arming, setArming] = useState(false);
  const starting = status.kind === "starting" || arming;
  // The question about an old check-in can stay up longer than this screen.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  // A check-in that did not turn on, to say once the sheet is down.
  const notArmed = useRef<string | null>(null);

  /** The check-in chosen, on the live just made; why not, else null. */
  const arm = async (): Promise<string | null> => {
    if (!withCheckin || !draft.on || api === null) {
      return null;
    }
    const live = liveShareStatus();
    if (live.kind !== "sharing") {
      // Over meanwhile: there is no live to put it on.
      return t(NOT_ARMED);
    }
    setArming(true);
    const outcome = await armCheckin(api, live.id, draft);
    setArming(false);
    return outcome.kind === "ok" ? null : armProblem(outcome);
  };

  const sheetDown = async () => {
    // First: a person who chose a check-in must not leave without knowing
    // there is none.
    let problem = notArmed.current;
    notArmed.current = null;
    while (problem !== null && (await askAgain(problem))) {
      problem = await arm();
    }
    openShareSheet();
  };

  const openShareSheet = () => {
    if (toChoose.current) {
      toChoose.current = false;
      setChoosing(true);
    }
    const url = toShare.current;
    toShare.current = null;
    if (url !== null) {
      // The link is on already: a share sheet closed without sending keeps
      // it on, and «Sharing live» says so.
      void Share.share({ message: liveShareMessage(url) }).catch(() => undefined);
    }
  };

  const share = async (link: boolean, audience?: LiveAudience) => {
    if (api === null) {
      return;
    }
    setProblem(null);
    let outcome = await startLiveAsking(
      api,
      activity,
      trackless?.poolLengthM ?? null,
      { link, heartVisible: heart, audience, of },
      () => here.current,
    );
    // With the check-ins off, as before: nothing.
    if (outcome.kind === "busy" && safetyOn) {
      outcome = await shareOneOn(link, heart, audience);
    }
    if (outcome.kind === "started" || outcome.kind === "started_without_link") {
      notArmed.current = await arm();
    }
    if (outcome.kind === "started") {
      toShare.current = outcome.url;
      setOpen(false);
    } else if (outcome.kind === "started_without_link") {
      // The people once the sheet is down: iOS shows one at a time. Not
      // for «Live in the Feed»: its followers see it there.
      toChoose.current = audience === undefined;
      setOpen(false);
    } else if (outcome.kind === "failed") {
      setProblem(t("Couldn't create the link. Try again."));
    }
  };

  let control: ReactNode;
  // Also of a live that is over: contacts warned can still be told.
  const line = withCheckin && api !== null && (
    <CheckinLine api={api} shareId={status.kind === "sharing" ? status.id : null} />
  );
  const can = canStart && status.kind !== "elsewhere";
  if (status.kind !== "sharing" && !can && !open) {
    return line === false ? null : line;
  }
  if (status.kind === "sharing") {
    control = (
      <Tap
        style={[styles.chip, chipRaise, styles.live]}
        onPress={() => sharingMenu(() => setChoosing(true))}
        accessibilityRole="button"
        accessibilityLabel={t("Sharing live")}
        testID="live-share-on"
      >
        <View style={styles.dot} />
        <Text style={styles.chipText}>{t("Sharing live")}</Text>
      </Tap>
    );
  } else if (session === null || apiUrl === null) {
    control = (
      <Text style={styles.signIn} testID="live-share-sign-in">
        {t("Sign in to share live")}
      </Text>
    );
  } else {
    control = (
      <Tap
        style={[styles.chip, chipRaise]}
        onPress={() => {
          setProblem(null);
          setDraft(firstDraft(false));
          setOpen(true);
        }}
        disabled={starting}
        accessibilityRole="button"
        accessibilityState={{ disabled: starting, busy: starting }}
        testID="live-share"
      >
        <Text style={styles.chipText}>{t("Share live")}</Text>
      </Tap>
    );
  }

  const button = (
    <View style={styles.row}>
      {control}
      {/* Kept whatever the state: the link on, the sheet still goes down. */}
      <SheetModal
        visible={open}
        dim
        onRequestClose={() => !starting && setOpen(false)}
        onHidden={Platform.OS === "ios" ? undefined : () => void sheetDown()}
        onDismiss={Platform.OS === "ios" ? () => void sheetDown() : undefined}
        testID="live-share-sheet"
      >
        <ConsentSheet
          withMap={trackless === undefined}
          starting={starting}
          problem={problem}
          checkin={
            withCheckin ? (
              <CheckinSection
                draft={draft}
                onChange={changeDraft}
                disabled={starting}
                fetchFn={fetchFn}
                apiKey={apiKey}
              />
            ) : null
          }
          incomplete={withCheckin && isIncomplete(draft)}
          heart={heart}
          onHeart={setHeart}
          onShare={() => void share(true)}
          onSend={() => void share(false)}
          onFeed={() => askWhoFollows((audience) => void share(false, audience))}
          onCancel={() => setOpen(false)}
        />
      </SheetModal>
      {choosing && (
        <SendLiveSheet
          onClose={() => setChoosing(false)}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
    </View>
  );
  return line === false ? (
    button
  ) : (
    <View style={styles.column}>
      {button}
      {line}
    </View>
  );
}

function ConsentSheet({
  withMap,
  starting,
  problem,
  checkin,
  incomplete,
  heart,
  onHeart,
  onShare,
  onSend,
  onFeed,
  onCancel,
}: {
  withMap: boolean;
  starting: boolean;
  problem: string | null;
  /** The safety check-in (TASK-597 part C2); null while it is off. */
  checkin: ReactNode;
  /** A check-in turned on that is not ready: nothing starts without it. */
  incomplete: boolean;
  heart: boolean;
  onHeart: (on: boolean) => void;
  onShare: () => void;
  onSend: () => void;
  onFeed: () => void;
  onCancel: () => void;
}) {
  const insets = useSafeAreaInsets();
  // The sheet in the glass look (TASK-469 A7a).
  const [glassSheet, glassBack] = useGlassSheet();
  const off = starting || incomplete;
  const words = (
    <>
      <Text style={styles.title} accessibilityRole="header">
        {t("Share this activity live")}
      </Text>
      <Text style={styles.body}>
        {withMap
          ? t(
              "Anyone with the link can follow you on a web page, without the app: your exact position on the map, the route so far, distance, time, pace or speed, elevation gain, calories and your heart rate when a watch sends it.",
            )
          : t(
              "Anyone with the link can follow you on a web page, without the app: time, lengths or exercise, calories and your heart rate when a watch sends it.",
            )}
      </Text>
      <Text style={styles.body}>
        {t(
          "The link stops working one hour after you finish, or as soon as you stop sharing. Then your positions are deleted.",
        )}
      </Text>
      <View style={styles.heartRow}>
        <View style={styles.heartWords}>
          <Text style={styles.heartTitle}>{t("Show my heart rate")}</Text>
          <Text style={styles.body}>
            {t(
              "Off: nobody sees your heart rate. On: they see it when a watch sends it.",
            )}
          </Text>
        </View>
        <Switch
          value={heart}
          onValueChange={onHeart}
          disabled={starting}
          accessibilityLabel={t("Show my heart rate")}
          testID="live-share-heart"
        />
      </View>
    </>
  );
  return (
    <View style={styles.fill}>
      <Tap
        style={styles.backdrop}
        onPress={() => !starting && onCancel()}
        accessible={false}
        importantForAccessibility="no"
        pressScale={1}
      />
      <View
        style={[styles.sheet, glassSheet, { paddingBottom: insets.bottom + space.md }]}
      >
        {glassBack}
        {checkin === null ? (
          words
        ) : (
          // Longer than a small phone with the check-in open: it scrolls, the
          // buttons stay.
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrolled}
            testID="live-share-scroll"
          >
            {words}
            {checkin}
          </ScrollView>
        )}
        {problem !== null && (
          <Text style={styles.problem} accessibilityLiveRegion="polite">
            {problem}
          </Text>
        )}
        <View style={styles.buttons}>
          <Tap
            style={styles.button}
            onPress={onCancel}
            disabled={starting}
            accessibilityRole="button"
            testID="live-share-not-now"
          >
            <Text style={styles.buttonText}>{t("Not now")}</Text>
          </Tap>
          <Tap
            style={[styles.button, styles.primary, off && styles.off]}
            onPress={onShare}
            disabled={off}
            accessibilityRole="button"
            accessibilityState={{ disabled: off, busy: starting }}
            testID="live-share-confirm"
          >
            <Text style={[styles.buttonText, styles.primaryText]}>
              {t("Share link")}
            </Text>
          </Tap>
        </View>
        <Tap
          style={[styles.button, styles.wide, off && styles.off]}
          onPress={onSend}
          disabled={off}
          accessibilityRole="button"
          accessibilityState={{ disabled: off, busy: starting }}
          testID="live-share-send-in-muw"
        >
          <Text style={styles.buttonText}>{t("Send in MuW")}</Text>
        </Tap>
        <Tap
          style={[styles.button, styles.wide, off && styles.off]}
          onPress={onFeed}
          disabled={off}
          accessibilityRole="button"
          accessibilityState={{ disabled: off, busy: starting }}
          testID="live-share-in-feed"
        >
          <Text style={styles.buttonText}>{t("Live in the Feed")}</Text>
        </Tap>
      </View>
    </View>
  );
}

const DOT = 8;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "center",
  },
  column: {
    alignItems: "center",
    gap: space.xs,
  },
  chip: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  live: {
    borderColor: color.warning,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: color.warning,
  },
  chipText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  signIn: {
    flexShrink: 1,
    paddingVertical: space.md,
    color: color.textMuted,
    fontSize: fontSize.small,
    textAlign: "center",
  },
  fill: {
    flex: 1,
  },
  backdrop: {
    flexGrow: 1,
  },
  sheet: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    gap: space.md,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: color.hairline,
    backgroundColor: color.surface,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrolled: {
    gap: space.md,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  body: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.small,
  },
  buttons: {
    flexDirection: "row",
    gap: space.sm,
  },
  button: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  wide: {
    flex: 0,
  },
  heartRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  heartWords: {
    flex: 1,
    gap: space.xs,
  },
  heartTitle: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  primary: {
    borderColor: color.text,
    backgroundColor: color.text,
  },
  off: {
    opacity: 0.5,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  primaryText: {
    color: color.background,
  },
});
