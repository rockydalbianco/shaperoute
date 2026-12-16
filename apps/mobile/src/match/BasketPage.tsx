import type { CourtMatchList, CourtMatchRow } from "@shaperoute/shared-types";
import { ScrollView, Text, View } from "react-native";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { dayLabel } from "../activities/activityText";
import { t } from "../i18n";
import { Tile } from "../screens/RunPanel";
import { useHeaderScroll, useUnderHeader } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import { space } from "../theme/tokens";
import { Hairline } from "../ui/Hairline";
import { runDistanceLabel } from "../units/format";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import { matchDistanceText } from "./indoorRows";
import { RESULT_LABELS } from "./MatchEnd";
import { Row } from "./MatchesPage";
import { pageStyles as styles } from "./matchPageStyles";
import { matchLine, matchSeasonOf, rowResultOf } from "./matchStats";
import { useCourtMatches } from "./useCourtMatches";

type Props = {
  /** Today, on the phone's clock: the tests give theirs. */
  today?: Date;
  /** For the tests: the API asked with this. */
  fetchFn?: typeof fetch;
};

/**
 * «Matches», the page of basketball (TASK-552 part D2b, ADR-0436), as
 * football's (MatchesPage): the season's totals (from August to July, as
 * football's), «Your best» and the matches, the latest first; a touch on
 * one opens its activity.
 */
export function BasketPage({ today = new Date(), fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  const underHeader = useUnderHeader();
  const barRoom = useTabBarRoom();
  const units = useUnits();
  const activities = useActivitiesDoor();
  const { from, to, years } = matchSeasonOf(today);
  const data = useCourtMatches("basketball", from, to, fetchFn);
  const list = data?.list ?? null;
  const open = (id: string) => activities.open({ id });
  return (
    <ScrollView
      {...headerScroll}
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      testID="basket-page"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Matches")}
      </Text>
      {data === null ? (
        <Text style={styles.empty}>{t("Log in to count your activities.")}</Text>
      ) : list === null ? null : (
        <>
          <BasketSeason list={list} years={years} units={units} />
          <BasketBests list={list} units={units} onOpen={open} />
          {list.matches.length > 0 && (
            <AllBasket matches={list.matches} units={units} onOpen={open} />
          )}
        </>
      )}
    </ScrollView>
  );
}

/** «Season 2026/27»: the matches played, the wins, the player's points and
 * the kilometres. */
export function BasketSeason({
  list,
  years,
  units,
}: {
  list: CourtMatchList;
  years: string;
  units: Units;
}) {
  const { totals } = list;
  return (
    <View style={styles.card} testID="basket-season">
      <Text style={styles.label} accessibilityRole="header">
        {t("Season {years}", { years })}
      </Text>
      <View style={styles.tiles}>
        <Tile label={t("Matches played")} value={String(totals.played)} />
        <Tile label={t("Wins")} value={String(totals.wins)} />
      </View>
      <View style={styles.tiles}>
        <Tile label={t("Points scored")} value={String(totals.points ?? 0)} />
        <Tile
          label={t("Distance")}
          value={runDistanceLabel(totals.distance_m, units)}
        />
      </View>
    </View>
  );
}

type OpenProps = { units: Units; onOpen: (id: string) => void };

/** «Your best»: the most points in a match and the most kilometres, each
 * opening its match; nothing before the first one. */
export function BasketBests({
  list,
  units,
  onOpen,
}: OpenProps & { list: CourtMatchList }) {
  const { points, distance } = list.records;
  if (points === null && distance === null) {
    return null;
  }
  const dayOf = (id: string) => {
    const match = list.matches.find((one) => one.id === id);
    return match === undefined ? null : dayLabel(match.started_at);
  };
  return (
    <View style={styles.card} testID="basket-bests">
      <Text style={styles.cardTitle} accessibilityRole="header">
        {t("Your best")}
      </Text>
      {points !== null && (
        <Row
          label={t("Points scored")}
          detail={dayOf(points.id)}
          value={String(points.value)}
          onPress={() => onOpen(points.id)}
          testID="basket-best-points"
        />
      )}
      {points !== null && distance !== null && <Hairline />}
      {distance !== null && (
        <Row
          label={t("Distance")}
          detail={dayOf(distance.id)}
          value={runDistanceLabel(distance.value, units)}
          onPress={() => onOpen(distance.id)}
          testID="basket-best-distance"
        />
      )}
    </View>
  );
}

/** The matches, the latest first: the teams and the score, or the day;
 * under it the day and the result; the kilometres. */
export function AllBasket({
  matches,
  units,
  onOpen,
}: OpenProps & { matches: readonly CourtMatchRow[] }) {
  return (
    <View style={styles.card} testID="basket-all">
      {matches.map((match, i) => {
        const line = matchLine(match);
        const day = dayLabel(match.started_at);
        const result = rowResultOf(match);
        const detail = [line === null ? null : day, result && t(RESULT_LABELS[result])]
          .filter((part): part is string => part !== null && part !== "")
          .join(" · ");
        return (
          <View key={match.id}>
            {i > 0 && <Hairline />}
            <Row
              label={line ?? day}
              detail={detail === "" ? null : detail}
              value={matchDistanceText(match, units)}
              onPress={() => onOpen(match.id)}
              testID={`basket-row-${match.id}`}
            />
          </View>
        );
      })}
    </View>
  );
}
