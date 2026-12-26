import type { LiveItem, RunActivity } from "@shaperoute/shared-types";
import { useMemo, useState, useSyncExternalStore } from "react";
import { StyleSheet, Text, View } from "react-native";

import { clockLabel } from "../feed/postSections";
import { t } from "../i18n";
import { appLanguage } from "../i18n/language";
import type { Language } from "../i18n/languages";
import { LiveMapButton } from "../liveMap/LiveMapButton";
import { LIVE_MAP_ON } from "../liveMap/liveMapOn";
import { LiveMapScreen } from "../liveMap/LiveMapScreen";
import { useMessagesDoor } from "../messages/messagesDoor";
import { activityName } from "../social/PublicParts";
import { useFollowsDoor } from "../social/followsDoor";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { runControl, subscribeRunControl } from "../navigation/runControl";
import { useSettingsGroup } from "../settings/settingsGroup";
import { LINE_ICONS } from "../sportSigns/lineIcons";
import { SportIcon } from "../sportSigns/SportIcon";
import { ICON_SQUARE } from "../ui/IconSquare";
import { distanceLabel } from "../units/format";
import { timeOfDay } from "../units/timeOfDay";
import { startPlannedAsking } from "../safetyCheckin/openCheckinAsk";
import { LiveViewScreen } from "./LiveViewScreen";
import { PlanLiveSheet } from "./PlanLiveSheet";
import { useLives } from "./useLives";

/** Going on, paused, or finished this hour: its card opens the live. */
export function isGoing(live: LiveItem): boolean {
  return live.share_id !== null && live.state !== "planned" && live.state !== "ended";
}

/** The card's line (texts approved by the user on 2026-11-12): «LIVE ·
 * Run · 3.2 km», «Finished · 42.2 km · 3:28:10», «Live · Sat 09:00 ·
 * Milano Marathon». */
export function liveLine(live: LiveItem, language: Language = appLanguage()): string {
  if (live.state === "finished") {
    return t("Finished · {distance} · {time}", {
      distance: distanceLabel(live.distance_m ?? 0),
      time: clockLabel(live.duration_s ?? 0),
    });
  }
  if (isGoing(live)) {
    return t("LIVE · {sport} · {distance}", {
      sport: activityName(live.activity as RunActivity),
      distance: distanceLabel(live.distance_m ?? 0),
    });
  }
  const at = live.starts_at === null ? null : new Date(live.starts_at);
  return t("Live · {day} {time} · {title}", {
    day: at === null ? "" : at.toLocaleDateString(language, { weekday: "short" }),
    time: at === null ? "" : timeOfDay(at.getTime(), language),
    title: live.title ?? "",
  });
}

/**
 * The «Live» row at the top of the Feed (TASK-468 part B2a, ADR-0381): one's
 * own lives and those of the accounts one follows (the user's choice 7),
 * the going on first. A card going on opens the live in the app; a planned
 * one offers «Remind me» (the push comes with part A2b). Cards one above the
 * other: a row that scrolls sideways would fight the swipe between the
 * Feed's tabs. Above them «Plan a live» (part B2b1, the user's choice 9),
 * and «Start live» on one's own planned live while a recording goes on.
 * First of all «Map», the way to the Live map (TASK-592 part D, the user's
 * choice 2), only while the Live map is on in the app (LIVE_MAP_ON).
 * Nothing without an account.
 */
export function LivesRow({
  active = true,
  fetchFn,
  apiKey,
  liveMap = LIVE_MAP_ON,
}: {
  active?: boolean;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
  /** LIVE_MAP_ON; the tests turn it on. */
  liveMap?: boolean;
}) {
  const { apiUrl, account, openProfile } = useFollowsDoor();
  const messages = useMessagesDoor();
  const session = account.state.status === "signedIn" ? account.state.session : null;
  const token = session?.token ?? null;
  const me = session?.user.public_id ?? null;
  const api = useMemo(
    () =>
      !active || apiUrl === null || token === null
        ? null
        : { baseUrl: apiUrl, token, fetchFn, key: apiKey },
    [active, apiKey, apiUrl, fetchFn, token],
  );
  const { lives, remind, refresh } = useLives(api);
  const [watching, setWatching] = useState<LiveItem | null>(null);
  const [planning, setPlanning] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  // «Start live» on one's own planned live only while a recording goes on
  // (TASK-468 part B2b1): its share sends that recording's points.
  const recording = useSyncExternalStore(
    subscribeRunControl,
    () => runControl().phase !== "idle",
  );
  const planFace = useSettingsGroup();

  if (api === null || apiUrl === null || token === null) {
    return null;
  }
  const start = (live: LiveItem) => {
    if (live.planned_live_id !== null) {
      void startPlannedAsking(api, live.planned_live_id, null, {
        title: live.title ?? "",
        audience: live.audience_feed,
      }).then(refresh);
    }
  };
  return (
    <View style={styles.row} testID="lives-row">
      {liveMap && <LiveMapButton onPress={() => setMapOpen(true)} />}
      {/* The user's choice 9: «Plan a live» in the Feed, above its lives;
          a row in a card of its own, as a group of «Settings», with the
          Feed's sand square (TASK-523 F2, the user's choice 20). */}
      <View style={planFace} testID="lives-plan-card">
        <Tap
          style={styles.plan}
          onPress={() => setPlanning(true)}
          accessibilityRole="button"
          accessibilityLabel={t("Plan a live")}
          testID="lives-plan"
        >
          <View
            style={styles.square}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            testID="lives-plan-square"
          >
            <SportIcon
              source={LINE_ICONS.calendar}
              size={PLAN_ICON}
              tint={color.background}
            />
          </View>
          <Text style={styles.planText} numberOfLines={1}>
            {t("Plan a live")}
          </Text>
          <Text style={styles.planArrow}>›</Text>
        </Tap>
      </View>
      {lives.map((live) => {
        const going = isGoing(live);
        const mine = live.owner.public_id === me;
        return (
          <View key={live.id} style={styles.card}>
            <Tap
              style={styles.main}
              onPress={going ? () => setWatching(live) : undefined}
              disabled={!going}
              accessibilityRole={going ? "button" : undefined}
              accessibilityLabel={`${live.owner.username}, ${liveLine(live)}`}
              testID={`lives-card-${live.id}`}
            >
              <View style={styles.title}>
                {live.state === "live" && <View style={styles.dot} />}
                <Text style={styles.name} numberOfLines={1}>
                  {live.owner.username}
                </Text>
              </View>
              <Text style={styles.line} numberOfLines={1}>
                {liveLine(live)}
              </Text>
            </Tap>
            {mine && live.can_start && recording && (
              <Tap
                style={[styles.remind, styles.reminded]}
                onPress={() => start(live)}
                accessibilityRole="button"
                testID={`lives-start-${live.id}`}
              >
                <Text style={[styles.remindText, styles.remindedText]}>
                  {t("Start live")}
                </Text>
              </Tap>
            )}
            {live.state === "planned" && !mine && (
              <Tap
                style={[styles.remind, live.reminded && styles.reminded]}
                onPress={() => remind(live, !live.reminded)}
                accessibilityRole="button"
                accessibilityState={{ selected: live.reminded }}
                accessibilityHint={t("We'll notify you when it starts.")}
                testID={`lives-remind-${live.id}`}
              >
                <Text style={[styles.remindText, live.reminded && styles.remindedText]}>
                  {t("Remind me")}
                </Text>
              </Tap>
            )}
          </View>
        );
      })}
      {planning && (
        <PlanLiveSheet
          api={api}
          onClose={() => setPlanning(false)}
          onPlanned={refresh}
        />
      )}
      {liveMap && mapOpen && (
        <LiveMapScreen
          apiUrl={apiUrl}
          token={token}
          account={account}
          fetchFn={fetchFn}
          apiKey={apiKey}
          onClose={() => setMapOpen(false)}
          // A profile and a conversation open over the app, under the map:
          // the map closes first.
          onProfile={(person) => {
            setMapOpen(false);
            openProfile(person);
          }}
          onMessage={
            messages.unread === null
              ? undefined
              : (person) => {
                  setMapOpen(false);
                  messages.openConversation(person);
                }
          }
        />
      )}
      {watching !== null && watching.share_id !== null && (
        <LiveViewScreen
          shareId={watching.share_id}
          name={watching.owner.username}
          apiUrl={apiUrl}
          token={token}
          fetchFn={fetchFn}
          apiKey={apiKey}
          onClose={() => setWatching(null)}
        />
      )}
    </View>
  );
}

const DOT = 8;
/** The calendar's side in its square. */
const PLAN_ICON = 20;

const styles = StyleSheet.create({
  row: {
    gap: space.sm,
  },
  plan: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  // Filled with the Feed's sand, the sign in the page's colour: 3:1 in
  // every tone (`feed/FeedColours.test.ts`).
  square: {
    width: ICON_SQUARE,
    height: ICON_SQUARE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: color.section.feed,
  },
  planText: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  planArrow: {
    color: color.textMuted,
    fontSize: fontSize.title,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.hairline,
    backgroundColor: color.surface,
  },
  main: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingVertical: space.sm,
  },
  title: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: color.error,
  },
  name: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  line: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  remind: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  reminded: {
    borderColor: color.text,
    backgroundColor: color.text,
  },
  remindText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  remindedText: {
    color: color.background,
  },
});
