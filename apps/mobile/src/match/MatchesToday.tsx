import type { MatchRow, MatchSport } from "@shaperoute/shared-types";
import { ScrollView, Text, View } from "react-native";

import { WEEKDAYS } from "../activities/calendarText";
import { dayLabel } from "../activities/activityText";
import { t } from "../i18n";
import { durationText } from "../route/runTime";
import { Tile } from "../screens/RunPanel";
import { SportIcon } from "../sportSigns/SportIcon";
import { lastYearOf } from "../sportmode/outingText";
import { useHeaderScroll, useUnderHeader } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import { color, fontSize, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { runDistanceLabel } from "../units/format";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import { matchDistanceText } from "./indoorRows";
import { RESULT_LABELS } from "./MatchEnd";
import { BAR_HEIGHT, MIN_BAR, pageStyles as styles } from "./matchPageStyles";
import { matchLine, matchWeekOf, rowResultOf } from "./matchStats";
import { useMatches } from "./useMatches";

type Props = {
  sport: MatchSport;
  /** «Record your match»: the recording, whose sheet asks the teams. */
  onRecord: () => void;
  /** Today, on the phone's clock: the tests give theirs. */
  today?: Date;
  /** For the tests: the API asked with this. */
  fetchFn?: typeof fetch;
};

/**
 * «Today», the first page of the football and five-a-side mode (TASK-552
 * part B4b, ADR-0436), as the «Outings» mode's (sportmode/OutingsToday):
 * «Record your match», the last match and this week from Monday. Signed
 * out, the button alone; the cards wait for the API and stay away without
 * a match.
 */
export function MatchesToday({ sport, onRecord, today = new Date(), fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  const underHeader = useUnderHeader();
  const barRoom = useTabBarRoom();
  const units = useUnits();
  // The last year, not the season (part B7): the last match and the week
  // stay across the 1st of August, as in «Outings» and on the water.
  const { from, to } = lastYearOf(today);
  const data = useMatches(sport, from, to, fetchFn);
  const matches = data?.list?.matches ?? null;
  return (
    <ScrollView
      {...headerScroll}
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      testID="matches-today"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Today")}
      </Text>
      <Tap
        style={styles.record}
        onPress={onRecord}
        accessibilityRole="button"
        accessibilityLabel={t("Record your match")}
        testID="matches-record"
      >
        <SportIcon activity={sport} size={fontSize.heading} tint={color.onAccent} />
        <Text style={styles.recordText}>{t("Record your match")}</Text>
      </Tap>
      {matches !== null && matches.length > 0 && (
        <>
          <LastMatch match={matches[0]} units={units} />
          <ThisWeek matches={matches} today={today} units={units} />
        </>
      )}
    </ScrollView>
  );
}

/** «Last match»: its day, the teams and the score with the result, then
 * the goals, the distance and the time. A run whose match was never sent
 * shows its day and its numbers. */
export function LastMatch({ match, units }: { match: MatchRow; units: Units }) {
  const line = matchLine(match);
  const result = rowResultOf(match);
  return (
    <View style={styles.card} testID="matches-last">
      <Text style={styles.cardTitle} accessibilityRole="header">
        {t("Last match")}
      </Text>
      <Text style={styles.muted}>{dayLabel(match.started_at)}</Text>
      {line !== null && (
        <Text style={styles.line} testID="matches-last-line">
          {line}
        </Text>
      )}
      {result !== null && (
        <Text style={styles.label} testID="matches-last-result">
          {t(RESULT_LABELS[result])}
        </Text>
      )}
      <View style={styles.tiles}>
        <Tile label={t("Goals scored")} value={String(match.goals)} />
        {/* Indoors (part B6b): «(estimate)», or no distance at all. */}
        {(match.indoor !== true || match.distance_m > 0) && (
          <Tile label={t("Distance")} value={matchDistanceText(match, units)} />
        )}
        <Tile label={t("Time")} value={durationText(match.duration_s)} />
      </View>
    </View>
  );
}

type WeekProps = {
  /** A match of basketball has these too (BasketToday). */
  matches: readonly Pick<MatchRow, "started_at" | "distance_m">[];
  today: Date;
  units: Units;
};

/** «This week»: how many matches from Monday and how far, then a bar a
 * day as high as its kilometres. One line for the screen reader: the bars
 * say the same. */
export function ThisWeek({ matches, today, units }: WeekProps) {
  const days = matchWeekOf(matches, today);
  const count = days.reduce((sum, day) => sum + day.count, 0);
  const metres = days.reduce((sum, day) => sum + day.metres, 0);
  const top = Math.max(...days.map((day) => day.metres), 1);
  const distance = runDistanceLabel(metres, units);
  return (
    <View
      style={styles.card}
      testID="matches-week"
      accessible
      accessibilityLabel={`${t("This week")}, ${t("Matches played")}: ${count}, ${t("Distance")}: ${distance}`}
    >
      <Text style={styles.cardTitle}>{t("This week")}</Text>
      <View style={styles.tiles}>
        <Tile label={t("Matches played")} value={String(count)} />
        <Tile label={t("Distance")} value={distance} />
      </View>
      <View style={styles.bars}>
        {days.map((day, i) => (
          <View key={i} style={styles.day}>
            <View style={styles.track}>
              {day.count > 0 && (
                <View
                  testID={`matches-week-bar-${i}`}
                  style={[
                    styles.bar,
                    {
                      height: Math.max(
                        MIN_BAR,
                        Math.round((day.metres / top) * BAR_HEIGHT),
                      ),
                    },
                  ]}
                />
              )}
            </View>
            <Text style={styles.weekday}>
              {t(WEEKDAYS[i]).slice(0, 1).toUpperCase()}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
