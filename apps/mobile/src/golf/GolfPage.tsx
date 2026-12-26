import type { GolfRoundList, GolfRoundRow } from "@shaperoute/shared-types/src/golf";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { dayLabel } from "../activities/activityText";
import { t } from "../i18n";
import { Row } from "../match/MatchesPage";
import { pageStyles as styles } from "../match/matchPageStyles";
import { Tile } from "../screens/RunPanel";
import { useHeaderScroll, useUnderHeader } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { Hairline } from "../ui/Hairline";
import { Tap } from "../ui/Tap";
import { runDistanceLabel } from "../units/format";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import { golfColours, GolfResultBar } from "./GolfColors";
import { CountLine } from "./GolfEnd";
import { averageToParText, HOLE_COUNT_LABELS, toParText } from "./golfText";
import { golfYearOf, useGolfRounds } from "./useGolfRounds";

type Props = { today?: Date; fetchFn?: typeof fetch };

/**
 * «Rounds», the page of golf (TASK-552 part C4, ADR-0436), as basketball's
 * «Matches» (match/BasketPage): the year's totals (the calendar year, the
 * user's choice of 2026-12-17), «Best round» and «Average to par», and the
 * rounds, the latest first; a touch on one opens its activity.
 */
export function GolfPage({ today = new Date(), fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  const underHeader = useUnderHeader();
  const barRoom = useTabBarRoom();
  const units = useUnits();
  const activities = useActivitiesDoor();
  const { from, to, years } = golfYearOf(today);
  const data = useGolfRounds(from, to, fetchFn);
  const list = data?.list ?? null;
  const open = (id: string) => activities.open({ id });
  return (
    <ScrollView
      {...headerScroll}
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      testID="golf-page"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Rounds")}
      </Text>
      {data === null ? (
        <Text style={styles.empty}>{t("Log in to count your activities.")}</Text>
      ) : list === null ? null : (
        <>
          <GolfYear list={list} years={years} units={units} />
          <GolfBests list={list} onOpen={open} />
          {list.rounds.length > 0 && (
            <AllRounds rounds={list.rounds} units={units} onOpen={open} />
          )}
        </>
      )}
    </ScrollView>
  );
}

/** «Season 2026»: the rounds, the holes played, the birdies, pars and
 * bogeys, and the kilometres. */
export function GolfYear({
  list,
  years,
  units,
}: {
  list: GolfRoundList;
  years: string;
  units: Units;
}) {
  const { totals } = list;
  return (
    <View style={styles.card} testID="golf-year">
      <Text style={styles.label} accessibilityRole="header">
        {t("Season {years}", { years })}
      </Text>
      <CountLine label={t("Rounds played")} count={totals.rounds} />
      <CountLine label={t("Holes played")} count={totals.holes_played} />
      <GolfResultBar
        birdies={totals.birdies_or_better}
        pars={totals.pars}
        bogeys={totals.bogeys}
        played={totals.holes_played}
      />
      <CountLine
        label={t("Birdies or better")}
        count={totals.birdies_or_better}
        colour={golfColours.birdie}
      />
      <CountLine label={t("Pars")} count={totals.pars} colour={golfColours.par} />
      <CountLine label={t("Bogeys")} count={totals.bogeys} colour={golfColours.bogey} />
      <Tile label={t("Distance")} value={runDistanceLabel(totals.distance_m, units)} />
    </View>
  );
}

/** «Best round» (opening it) and «Average to par», of the finished rounds
 * of 18 holes, or of 9 when there is no 18 (the API chooses); nothing
 * before the first one. */
export function GolfBests({
  list,
  onOpen,
}: {
  list: GolfRoundList;
  onOpen: (id: string) => void;
}) {
  const { best, average_to_par: average, holes_count: holes } = list.bests;
  if (best === null) {
    return null;
  }
  const round = list.rounds.find((one) => one.id === best.id);
  return (
    <View style={styles.card} testID="golf-bests">
      <Text style={styles.cardTitle} accessibilityRole="header">
        {holes === null
          ? t("Best round")
          : `${t("Best round")} · ${t(HOLE_COUNT_LABELS[holes])}`}
      </Text>
      <BestRow
        detail={round === undefined ? null : dayLabel(round.started_at)}
        value={`${best.strokes} (${toParText(best.to_par)})`}
        onPress={() => onOpen(best.id)}
      />
      {average !== null && (
        <>
          <Hairline />
          <Row
            label={t("Average to par")}
            detail={null}
            value={averageToParText(average)}
            testID="golf-average"
          />
        </>
      )}
    </View>
  );
}

/** «Best round», a row as the others (match/MatchesPage's `Row`) with its
 * score on the brand's yellow (part C9). */
function BestRow({
  detail,
  value,
  onPress,
}: {
  detail: string | null;
  value: string;
  onPress: () => void;
}) {
  const label = t("Best round");
  return (
    <Tap
      style={styles.row}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[label, detail, value].filter(Boolean).join(", ")}
      testID="golf-best"
    >
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        {detail !== null && <Text style={styles.muted}>{detail}</Text>}
      </View>
      <View style={own.best} testID="golf-best-score">
        <Text style={own.bestText}>{value}</Text>
      </View>
      <Text style={styles.muted} importantForAccessibility="no">
        ›
      </Text>
    </Tap>
  );
}

/** The rounds, the latest first: the course or the day, the score. */
export function AllRounds({
  rounds,
  units,
  onOpen,
}: {
  rounds: readonly GolfRoundRow[];
  units: Units;
  onOpen: (id: string) => void;
}) {
  return (
    <View style={styles.card} testID="golf-all">
      {rounds.map((round, i) => {
        const day = dayLabel(round.started_at);
        const detail =
          round.score === null
            ? round.course_name === null
              ? null
              : day
            : [
                round.course_name === null ? null : day,
                `${round.score.strokes} (${toParText(round.score.to_par)})`,
              ]
                .filter((part): part is string => part !== null)
                .join(" · ");
        return (
          <View key={round.id}>
            {i > 0 && <Hairline />}
            <Row
              label={round.course_name ?? day}
              detail={detail}
              value={runDistanceLabel(round.distance_m, units)}
              onPress={() => onOpen(round.id)}
              testID={`golf-row-${round.id}`}
            />
          </View>
        );
      })}
    </View>
  );
}

const own = StyleSheet.create({
  best: {
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  bestText: {
    color: color.onAccent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
});
