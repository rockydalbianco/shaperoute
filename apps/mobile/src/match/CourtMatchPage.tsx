import {
  COURT_HEAT_ZONES,
  COURT_POINTS,
  COURT_RULES,
  type CourtEvent,
  type CourtEventKind,
  type CourtMatch,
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
import {
  BASKET_LABELS,
  BASKET_POSITION_LABELS,
  BASKET_SIGNS,
  quarterText,
} from "./basketText";
import { CourtHeatCells } from "./CourtHeat";
import { hasCourtHeat } from "./courtMap";
import type { BasketKind, BasketPosition } from "./basketState";
import {
  FORMAT_TEXT,
  setText,
  SIDE_TEXT,
  TENNIS_LABELS,
  TENNIS_SIGNS,
} from "./tennisText";
import type { PadelSide, TennisKind } from "./tennisState";

/**
 * The «Match» page of an activity of basketball, tennis or padel (TASK-552
 * part D3/H3, ADR-0436), as MatchPage.tsx for football (the user's choice
 * of 2026-12-05): opened from its card. The match as saved on
 * /me/court-matches: the final score and its result, the position, format
 * or side; for basketball the player's own points, the six taps counted and
 * each with its quarter and minute; for tennis and padel the score in sets,
 * the games of each set, the four taps counted and each with its set and
 * minute. A match indoors is shown the same: neither has a map.
 *
 * Part J3: a match of basketball or tennis that keeps its court shows
 * «Where you played», the half court and its zones (CourtHeat.tsx), as
 * the API sends them to an app that says `court_heat` (reads.ts, while
 * COURT_MATCHES_ON); padel never has one.
 */

type Result = "won" | "lost" | "tied";

const RESULT_LABELS: Record<Result, string> = {
  won: tLater("Won"),
  lost: tLater("Lost"),
  tied: tLater("Tied"),
};

type Props = {
  visible: boolean;
  onClose: () => void;
  match: CourtMatch;
};

function resultOf(match: CourtMatch): Result {
  return match.score_us > match.score_them
    ? "won"
    : match.score_us < match.score_them
      ? "lost"
      : "tied";
}

function isBasketKind(kind: CourtEventKind): kind is BasketKind {
  return (COURT_RULES.basketball.kinds as readonly string[]).includes(kind);
}

function isTennisKind(kind: CourtEventKind): kind is TennisKind {
  return (COURT_RULES.tennis.kinds as readonly string[]).includes(kind);
}

/** «🏀 2 points» or «🎯 Ace»; null for a kind this sport does not have. */
export function courtTapLabel(
  match: Pick<CourtMatch, "activity">,
  kind: CourtEventKind,
): string | null {
  if (match.activity === "basketball") {
    return isBasketKind(kind)
      ? `${BASKET_SIGNS[kind]} ${t(BASKET_LABELS[kind])}`
      : null;
  }
  return isTennisKind(kind) ? `${TENNIS_SIGNS[kind]} ${t(TENNIS_LABELS[kind])}` : null;
}

/** «🏀 2 points Q2 3'» or «🎯 Ace Set 1 5'»: the minute counted from its
 * period's beginning, the first minute is 1. Null for a tap added at the
 * end (no period) or of a kind this sport does not have. */
export function courtTapText(
  match: Pick<CourtMatch, "activity">,
  event: CourtEvent,
): string | null {
  const label = courtTapLabel(match, event.kind);
  if (label === null || event.period === null || event.second === null) {
    return null;
  }
  const period =
    match.activity === "basketball" ? quarterText(event.period) : setText(event.period);
  return `${label} ${period} ${Math.floor(event.second / 60) + 1}'`;
}

/** The player's own points of a basketball match, from the taps. */
export function courtOwnPoints(match: Pick<CourtMatch, "events">): number {
  return match.events.reduce(
    (sum, event) =>
      sum +
      (event.kind in COURT_POINTS
        ? COURT_POINTS[event.kind as keyof typeof COURT_POINTS]
        : 0),
    0,
  );
}

/** The position, format or side, in words; null with none chosen. */
export function courtRoleText(
  match: Pick<CourtMatch, "activity" | "format" | "position">,
): string | null {
  if (match.activity === "basketball") {
    return match.position !== null && match.position in BASKET_POSITION_LABELS
      ? t(BASKET_POSITION_LABELS[match.position as BasketPosition])
      : null;
  }
  if (match.activity === "padel") {
    return match.position !== null && match.position in SIDE_TEXT
      ? t(SIDE_TEXT[match.position as PadelSide])
      : null;
  }
  return match.format !== null ? t(FORMAT_TEXT[match.format]) : null;
}

export function CourtMatchPage({ visible, onClose, match }: Props) {
  const insets = useSafeAreaInsets();
  const basket = match.activity === "basketball";
  const kinds: readonly CourtEventKind[] = COURT_RULES[match.activity].kinds;
  const role = courtRoleText(match);
  const taps = match.events
    .map((event) => courtTapText(match, event))
    .filter((text): text is string => text !== null);
  const sets = basket ? [] : (match.sets ?? []);
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      supportedOrientations={["portrait"]}
    >
      <View style={[styles.page, { paddingTop: insets.top }]} testID="court-match-page">
        <View style={styles.bar}>
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            {t("Match")}
          </Text>
          <Pressable
            style={styles.done}
            onPress={onClose}
            accessibilityRole="button"
            hitSlop={space.sm}
            testID="court-match-page-done"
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
          <Text style={styles.result} testID="court-match-page-result">
            {t(RESULT_LABELS[resultOf(match)])}
          </Text>
          {role !== null && (
            <Text style={styles.role} testID="court-match-page-role">
              {role}
            </Text>
          )}
          {basket && (
            <View style={styles.counter}>
              <Text style={styles.counterLabel}>{t("Points scored")}</Text>
              <Text style={styles.counterValue} testID="court-match-page-points">
                {courtOwnPoints(match)}
              </Text>
            </View>
          )}
          {sets.map((set, index) => (
            <View key={index} style={styles.counter}>
              <Text style={styles.counterLabel}>{setText(index + 1)}</Text>
              <Text
                style={styles.counterValue}
                testID={`court-match-page-set-${index + 1}`}
              >
                {`${set.us}–${set.them}`}
              </Text>
            </View>
          ))}
          {kinds.map((kind) => (
            <View key={kind} style={styles.counter}>
              <Text style={styles.counterLabel}>{courtTapLabel(match, kind)}</Text>
              <Text style={styles.counterValue} testID={`court-match-page-${kind}`}>
                {match.events.filter((event) => event.kind === kind).length}
              </Text>
            </View>
          ))}
          {taps.length > 0 && (
            <Text style={styles.taps} testID="court-match-page-taps">
              {taps.join(" · ")}
            </Text>
          )}
          {hasCourtHeat(match.activity) &&
            match.heat?.length === COURT_HEAT_ZONES[match.activity] && (
              <View style={styles.heat}>
                <CourtHeatCells sport={match.activity} cells={match.heat} />
              </View>
            )}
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

// As MatchPage.tsx, so the two pages look the same.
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
  role: {
    textAlign: "center",
    color: color.textMuted,
    fontSize: fontSize.body,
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
  heat: {
    marginTop: space.lg,
  },
});
