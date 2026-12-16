import type { CourtMatchRow } from "@shaperoute/shared-types";
import { ScrollView, Text, View } from "react-native";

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
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import { matchDistanceText } from "./indoorRows";
import { RESULT_LABELS } from "./MatchEnd";
import { ThisWeek } from "./MatchesToday";
import { pageStyles as styles } from "./matchPageStyles";
import { rowResultOf } from "./matchStats";
import type { TennisSport } from "./tennisState";
import { TENNIS_LABELS, tennisRowLine } from "./tennisText";
import { useCourtMatches } from "./useCourtMatches";

type Props = {
  sport: TennisSport;
  /** «Record your match»: the recording, whose sheet asks the format. */
  onRecord: () => void;
  /** Today, on the phone's clock: the tests give theirs. */
  today?: Date;
  /** For the tests: the API asked with this. */
  fetchFn?: typeof fetch;
};

/**
 * «Today», the first page of the tennis or padel mode (TASK-552 part H2b,
 * ADR-0436), as basketball's (BasketToday): «Record your match», the last
 * match with its sets, and this week from Monday. Signed out, the button
 * alone; the cards wait for the API and stay away without a match.
 */
export function TennisToday({ sport, onRecord, today = new Date(), fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  const underHeader = useUnderHeader();
  const barRoom = useTabBarRoom();
  const units = useUnits();
  // The last year, not the season, as football's «Today».
  const { from, to } = lastYearOf(today);
  const data = useCourtMatches(sport, from, to, fetchFn);
  const matches = data?.list?.matches ?? null;
  return (
    <ScrollView
      {...headerScroll}
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      testID="tennis-today"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Today")}
      </Text>
      <Tap
        style={styles.record}
        onPress={onRecord}
        accessibilityRole="button"
        accessibilityLabel={t("Record your match")}
        testID="tennis-record"
      >
        <SportIcon activity={sport} size={fontSize.heading} tint={color.onAccent} />
        <Text style={styles.recordText}>{t("Record your match")}</Text>
      </Tap>
      {matches !== null && matches.length > 0 && (
        <>
          <LastTennis match={matches[0]} units={units} />
          <ThisWeek matches={matches} today={today} units={units} />
        </>
      )}
    </ScrollView>
  );
}

/** «Last match»: its day, the names with the sets won and each set, the
 * result, then the aces, the distance and the time. A run whose match was
 * never sent shows its day and its numbers. */
export function LastTennis({ match, units }: { match: CourtMatchRow; units: Units }) {
  const line = tennisRowLine(match);
  const result = rowResultOf(match);
  return (
    <View style={styles.card} testID="tennis-last-match">
      <Text style={styles.cardTitle} accessibilityRole="header">
        {t("Last match")}
      </Text>
      <Text style={styles.muted}>{dayLabel(match.started_at)}</Text>
      {line !== null && (
        <Text style={styles.line} testID="tennis-last-line">
          {line}
        </Text>
      )}
      {result !== null && (
        <Text style={styles.label} testID="tennis-last-result">
          {t(RESULT_LABELS[result])}
        </Text>
      )}
      <View style={styles.tiles}>
        <Tile label={t(TENNIS_LABELS.ace)} value={String(match.taps.ace ?? 0)} />
        {(match.indoor !== true || match.distance_m > 0) && (
          <Tile label={t("Distance")} value={matchDistanceText(match, units)} />
        )}
        <Tile label={t("Time")} value={durationText(match.duration_s)} />
      </View>
    </View>
  );
}
