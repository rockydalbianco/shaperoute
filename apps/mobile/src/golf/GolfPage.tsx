import type { GolfRoundList, GolfRoundRow } from "@shaperoute/shared-types/src/golf";
import { ScrollView, Text, View } from "react-native";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { dayLabel } from "../activities/activityText";
import { t } from "../i18n";
import { Row } from "../match/MatchesPage";
import { pageStyles as styles } from "../match/matchPageStyles";
import { Tile } from "../screens/RunPanel";
import { useHeaderScroll, useUnderHeader } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import { space } from "../theme/tokens";
import { Hairline } from "../ui/Hairline";
import { runDistanceLabel } from "../units/format";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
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
      <View style={styles.tiles}>
        <Tile label={t("Rounds played")} value={String(totals.rounds)} />
        <Tile label={t("Holes played")} value={String(totals.holes_played)} />
      </View>
      <View style={styles.tiles}>
        <Tile label={t("Birdies or better")} value={String(totals.birdies_or_better)} />
        <Tile label={t("Pars")} value={String(totals.pars)} />
        <Tile label={t("Bogeys")} value={String(totals.bogeys)} />
      </View>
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
      <Row
        label={t("Best round")}
        detail={round === undefined ? null : dayLabel(round.started_at)}
        value={`${best.strokes} (${toParText(best.to_par)})`}
        onPress={() => onOpen(best.id)}
        testID="golf-best"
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
