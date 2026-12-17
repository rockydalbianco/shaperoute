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
import { matchSeasonOf, rowResultOf } from "./matchStats";
import type { TennisSport } from "./tennisState";
import { TENNIS_LABELS, tennisRowLine } from "./tennisText";
import { useCourtMatches } from "./useCourtMatches";

type Props = {
  sport: TennisSport;
  /** Today, on the phone's clock: the tests give theirs. */
  today?: Date;
  /** For the tests: the API asked with this. */
  fetchFn?: typeof fetch;
};

/**
 * «Matches», the page of tennis or padel (TASK-552 part H2b, ADR-0436), as
 * basketball's (BasketPage): the season's totals (from August to July, as
 * football's), «Your best» and the matches with their sets, the latest
 * first; a touch on one opens its activity.
 */
export function TennisPage({ sport, today = new Date(), fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  const underHeader = useUnderHeader();
  const barRoom = useTabBarRoom();
  const units = useUnits();
  const activities = useActivitiesDoor();
  const { from, to, years } = matchSeasonOf(today);
  const data = useCourtMatches(sport, from, to, fetchFn);
  const list = data?.list ?? null;
  const open = (id: string) => activities.open({ id });
  return (
    <ScrollView
      {...headerScroll}
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      testID="tennis-page"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Matches")}
      </Text>
      {data === null ? (
        <Text style={styles.empty}>{t("Log in to count your activities.")}</Text>
      ) : list === null ? null : (
        <>
          <TennisSeason list={list} years={years} units={units} />
          <TennisBest list={list} units={units} onOpen={open} />
          {list.matches.length > 0 && (
            <AllTennis matches={list.matches} units={units} onOpen={open} />
          )}
        </>
      )}
    </ScrollView>
  );
}

/** «Season 2026/27»: the matches played, the wins, the aces and the
 * kilometres. */
export function TennisSeason({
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
    <View style={styles.card} testID="tennis-season">
      <Text style={styles.label} accessibilityRole="header">
        {t("Season {years}", { years })}
      </Text>
      <View style={styles.tiles}>
        <Tile label={t("Matches played")} value={String(totals.played)} />
        <Tile label={t("Wins")} value={String(totals.wins)} />
      </View>
      <View style={styles.tiles}>
        <Tile label={t(TENNIS_LABELS.ace)} value={String(totals.taps.ace ?? 0)} />
        <Tile
          label={t("Distance")}
          value={runDistanceLabel(totals.distance_m, units)}
        />
      </View>
    </View>
  );
}

type OpenProps = { units: Units; onOpen: (id: string) => void };

/** «Your best»: the most kilometres in a match, opening it; nothing before
 * the first one. */
export function TennisBest({
  list,
  units,
  onOpen,
}: OpenProps & { list: CourtMatchList }) {
  const { distance } = list.records;
  if (distance === null) {
    return null;
  }
  const match = list.matches.find((one) => one.id === distance.id);
  return (
    <View style={styles.card} testID="tennis-bests">
      <Text style={styles.cardTitle} accessibilityRole="header">
        {t("Your best")}
      </Text>
      <Row
        label={t("Distance")}
        detail={match === undefined ? null : dayLabel(match.started_at)}
        value={runDistanceLabel(distance.value, units)}
        onPress={() => onOpen(distance.id)}
        testID="tennis-best-distance"
      />
    </View>
  );
}

/** The matches, the latest first: the names, the sets won and each set, or
 * the day; under it the day and the result; the kilometres. */
export function AllTennis({
  matches,
  units,
  onOpen,
}: OpenProps & { matches: readonly CourtMatchRow[] }) {
  return (
    <View style={styles.card} testID="tennis-all">
      {matches.map((match, i) => {
        const line = tennisRowLine(match);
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
              testID={`tennis-row-${match.id}`}
            />
          </View>
        );
      })}
    </View>
  );
}
