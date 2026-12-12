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
import { matchLine, rowResultOf } from "./matchStats";
import { useCourtMatches } from "./useCourtMatches";

type Props = {
  /** «Record your match»: the recording, whose sheet asks the teams. */
  onRecord: () => void;
  /** Today, on the phone's clock: the tests give theirs. */
  today?: Date;
  /** For the tests: the API asked with this. */
  fetchFn?: typeof fetch;
};

/**
 * «Today», the first page of the basketball mode (TASK-552 part D2b,
 * ADR-0436), as football's (MatchesToday): «Record your match», the last
 * match with the player's own points, and this week from Monday. Signed
 * out, the button alone; the cards wait for the API and stay away without
 * a match.
 */
export function BasketToday({ onRecord, today = new Date(), fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  const underHeader = useUnderHeader();
  const barRoom = useTabBarRoom();
  const units = useUnits();
  // The last year, not the season, as football's «Today».
  const { from, to } = lastYearOf(today);
  const data = useCourtMatches("basketball", from, to, fetchFn);
  const matches = data?.list?.matches ?? null;
  return (
    <ScrollView
      {...headerScroll}
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      testID="basket-today"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Today")}
      </Text>
      <Tap
        style={styles.record}
        onPress={onRecord}
        accessibilityRole="button"
        accessibilityLabel={t("Record your match")}
        testID="basket-record"
      >
        <SportIcon
          activity="basketball"
          size={fontSize.heading}
          tint={color.onAccent}
        />
        <Text style={styles.recordText}>{t("Record your match")}</Text>
      </Tap>
      {matches !== null && matches.length > 0 && (
        <>
          <LastBasket match={matches[0]} units={units} />
          <ThisWeek matches={matches} today={today} units={units} />
        </>
      )}
    </ScrollView>
  );
}

/** «Last match»: its day, the teams and the score with the result, then
 * the player's points, the distance and the time. A run whose match was
 * never sent shows its day and its numbers. */
export function LastBasket({ match, units }: { match: CourtMatchRow; units: Units }) {
  const line = matchLine(match);
  const result = rowResultOf(match);
  return (
    <View style={styles.card} testID="basket-last">
      <Text style={styles.cardTitle} accessibilityRole="header">
        {t("Last match")}
      </Text>
      <Text style={styles.muted}>{dayLabel(match.started_at)}</Text>
      {line !== null && (
        <Text style={styles.line} testID="basket-last-line">
          {line}
        </Text>
      )}
      {result !== null && (
        <Text style={styles.label} testID="basket-last-result">
          {t(RESULT_LABELS[result])}
        </Text>
      )}
      <View style={styles.tiles}>
        <Tile label={t("Points scored")} value={String(match.points ?? 0)} />
        {(match.indoor !== true || match.distance_m > 0) && (
          <Tile label={t("Distance")} value={matchDistanceText(match, units)} />
        )}
        <Tile label={t("Time")} value={durationText(match.duration_s)} />
      </View>
    </View>
  );
}
