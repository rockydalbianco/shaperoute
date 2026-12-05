import {
  MATCH_EVENT_KINDS,
  MATCH_HEAT_COLUMNS,
  MATCH_HEAT_ROWS,
  type Match,
  type MatchEvent,
} from "@shaperoute/shared-types";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { t, tLater } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { EVENT_LABELS, EVENT_SIGNS } from "./MatchLive";
import type { Result } from "./matchState";
import { PitchHeatCells } from "./PitchHeat";

/**
 * The «Match» page of an activity of football or five-a-side (TASK-552 part
 * B5e, ADR-0436; the user's choice of 2026-12-05): opened from its card, as
 * a flight's «Flight analysis». The match as saved: the final score and its
 * result, the goals, assists and cards with their minute, and «Where you
 * played», the heat map kept with it at the end (part B5d) on its pitch.
 * A match saved without a heat map shows none.
 */

// As at the end of the match (MatchEnd.tsx), without loading that card.
const RESULT_LABELS: Record<Result, string> = {
  won: tLater("Won"),
  lost: tLater("Lost"),
  tied: tLater("Tied"),
};

type Props = {
  visible: boolean;
  onClose: () => void;
  match: Match;
};

function resultOf(match: Match): Result {
  return match.score_us > match.score_them
    ? "won"
    : match.score_us < match.score_them
      ? "lost"
      : "tied";
}

/** The minute of a tap, counted as the match counts it: the second half
 * goes on from the first one's minutes. Null for one without its time. */
export function minuteOfSaved(match: Match, event: MatchEvent): number | null {
  if (event.half === null || event.second === null) {
    return null;
  }
  const inHalf = Math.floor(event.second / 60) + 1;
  if (event.half === 1) {
    return inHalf;
  }
  const first = match.halves[0];
  return (first ? Math.floor((first.to_s - first.from_s) / 60) : 0) + inHalf;
}

/** The heat map kept with the match, when it is one: a number of seconds
 * for each zone, and its pitch. */
export function keptHeat(match: Match): number[] | null {
  const heat = match.heat;
  return match.pitch &&
    Array.isArray(heat) &&
    heat.length === MATCH_HEAT_COLUMNS * MATCH_HEAT_ROWS &&
    heat.every((seconds) => Number.isFinite(seconds) && seconds >= 0)
    ? heat
    : null;
}

export function MatchPage({ visible, onClose, match }: Props) {
  const insets = useSafeAreaInsets();
  const heat = keptHeat(match);
  const timed = match.events.flatMap((event) => {
    const minute = minuteOfSaved(match, event);
    return minute === null ? [] : [{ event, minute }];
  });
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      supportedOrientations={["portrait"]}
    >
      <View style={[styles.page, { paddingTop: insets.top }]} testID="match-page">
        <View style={styles.bar}>
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            {t("Match")}
          </Text>
          <Pressable
            style={styles.done}
            onPress={onClose}
            accessibilityRole="button"
            hitSlop={space.sm}
            testID="match-page-done"
          >
            <Text style={styles.doneText}>{t("Done")}</Text>
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + space.xl },
          ]}
        >
          <Text style={styles.label}>{t("Final score")}</Text>
          <View style={styles.score}>
            <Side label={match.team ?? t("Us")} value={match.score_us} />
            <Text style={styles.dash}>–</Text>
            <Side label={match.opponent ?? t("Them")} value={match.score_them} />
          </View>
          <Text style={styles.result} testID="match-page-result">
            {t(RESULT_LABELS[resultOf(match)])}
          </Text>
          {MATCH_EVENT_KINDS.map((kind) => (
            <View key={kind} style={styles.counter}>
              <Text style={styles.counterLabel}>
                {EVENT_SIGNS[kind]} {t(EVENT_LABELS[kind])}
              </Text>
              <Text style={styles.counterValue} testID={`match-page-${kind}`}>
                {match.events.filter((event) => event.kind === kind).length}
              </Text>
            </View>
          ))}
          {timed.length > 0 && (
            <Text style={styles.taps} testID="match-page-taps">
              {timed
                .map(
                  ({ event, minute }) =>
                    `${EVENT_SIGNS[event.kind]} ${t(EVENT_LABELS[event.kind])} ${minute}'`,
                )
                .join(" · ")}
            </Text>
          )}
          {match.pitch && heat && <PitchHeatCells pitch={match.pitch} cells={heat} />}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Side({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.side}>
      <Text style={styles.sideLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.sideValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  done: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  doneText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  content: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  score: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.lg,
  },
  side: {
    flex: 1,
    alignItems: "center",
    gap: space.xs,
  },
  sideLabel: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  sideValue: {
    color: color.text,
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
  },
  dash: {
    color: color.textMuted,
    fontSize: fontSize.title,
  },
  result: {
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  counter: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: MIN_TAP_SIZE,
  },
  counterLabel: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
  },
  counterValue: {
    minWidth: space.xl,
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  taps: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
