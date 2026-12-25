import type { GolfRoundRow } from "@shaperoute/shared-types/src/golf";
import { ScrollView, Text, View } from "react-native";

import { dayLabel } from "../activities/activityText";
import { t } from "../i18n";
import { pageStyles as styles } from "../match/matchPageStyles";
import { matchWeekOf } from "../match/matchStats";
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
import { CountLine } from "./GolfEnd";
import { toParText } from "./golfText";
import { useGolfRounds } from "./useGolfRounds";

type Props = {
  /** «Record your round»: the recording, whose sheet asks the holes. */
  onRecord: () => void;
  today?: Date;
  fetchFn?: typeof fetch;
};

/**
 * «Today», the first page of the golf mode (TASK-552 part C4, ADR-0436), as
 * basketball's (match/BasketToday): «Record your round», the last round
 * with its strokes and score against the par, and this week from Monday.
 * Signed out, the button alone.
 */
export function GolfToday({ onRecord, today = new Date(), fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  const underHeader = useUnderHeader();
  const barRoom = useTabBarRoom();
  const units = useUnits();
  const { from, to } = lastYearOf(today);
  const data = useGolfRounds(from, to, fetchFn);
  const rounds = data?.list?.rounds ?? null;
  return (
    <ScrollView
      {...headerScroll}
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      testID="golf-today"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Today")}
      </Text>
      <Tap
        style={styles.record}
        onPress={onRecord}
        accessibilityRole="button"
        accessibilityLabel={t("Record your round")}
        testID="golf-record"
      >
        <SportIcon activity="golf" size={fontSize.heading} tint={color.onAccent} />
        <Text style={styles.recordText}>{t("Record your round")}</Text>
      </Tap>
      {rounds !== null && rounds.length > 0 && (
        <>
          <LastRound round={rounds[0]} units={units} />
          <GolfWeek rounds={rounds} today={today} units={units} />
        </>
      )}
    </ScrollView>
  );
}

/** «Last round»: its day and course, the strokes and the score against the
 * par, the distance and the time. */
export function LastRound({ round, units }: { round: GolfRoundRow; units: Units }) {
  const { score } = round;
  return (
    <View style={styles.card} testID="golf-last">
      <Text style={styles.cardTitle} accessibilityRole="header">
        {t("Last round")}
      </Text>
      <Text style={styles.muted}>
        {[dayLabel(round.started_at), round.course_name].filter(Boolean).join(" · ")}
      </Text>
      {score !== null && (
        <>
          <View style={styles.tiles}>
            <Tile label={t("Strokes")} value={String(score.strokes)} />
            <Tile
              label={t("Par {number}", { number: score.par })}
              value={toParText(score.to_par)}
            />
          </View>
          <CountLine label={t("Holes played")} count={score.holes_played} />
        </>
      )}
      <View style={styles.tiles}>
        <Tile label={t("Distance")} value={runDistanceLabel(round.distance_m, units)} />
        <Tile label={t("Time")} value={durationText(round.duration_s)} />
      </View>
    </View>
  );
}

/** «This week»: how many rounds from Monday and how far. */
export function GolfWeek({
  rounds,
  today,
  units,
}: {
  rounds: readonly GolfRoundRow[];
  today: Date;
  units: Units;
}) {
  const days = matchWeekOf(rounds, today);
  const count = days.reduce((sum, day) => sum + day.count, 0);
  const metres = days.reduce((sum, day) => sum + day.metres, 0);
  const distance = runDistanceLabel(metres, units);
  return (
    <View
      style={styles.card}
      testID="golf-week"
      accessible
      accessibilityLabel={`${t("This week")}, ${t("Rounds played")}: ${count}, ${t("Distance")}: ${distance}`}
    >
      <Text style={styles.cardTitle}>{t("This week")}</Text>
      <CountLine label={t("Rounds played")} count={count} />
      <Tile label={t("Distance")} value={distance} />
    </View>
  );
}
