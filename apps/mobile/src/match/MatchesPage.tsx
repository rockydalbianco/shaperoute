import type { MatchList, MatchRow, MatchSport } from "@shaperoute/shared-types";
import { ScrollView, Text, View } from "react-native";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { dayLabel } from "../activities/activityText";
import { t } from "../i18n";
import { Tile } from "../screens/RunPanel";
import { useHeaderScroll, useUnderHeader } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import { space } from "../theme/tokens";
import { Hairline } from "../ui/Hairline";
import { Tap } from "../ui/Tap";
import { runDistanceLabel } from "../units/format";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import { matchDistanceText } from "./indoorRows";
import { lineupOn } from "./lineup/lineupOn";
import { LineupEntry } from "./lineup/LineupPage";
import { RESULT_LABELS } from "./MatchEnd";
import { pageStyles as styles } from "./matchPageStyles";
import { matchLine, matchSeasonOf, rowResultOf } from "./matchStats";
import { useMatches } from "./useMatches";

type Props = {
  sport: MatchSport;
  /** Today, on the phone's clock: the tests give theirs. */
  today?: Date;
  /** For the tests: the API asked with this. */
  fetchFn?: typeof fetch;
};

/**
 * «Matches», the page of football and five-a-side (TASK-552 part B4b,
 * ADR-0436), as «Outings» (sportmode/OutingsPage): the season's totals
 * (from August to July, the user's choice of 2026-12-04), «Your best» and
 * the matches, the latest first; a touch on one opens its activity. A
 * match indoors (part B6b) has no track to open on the map: its row says
 * its metres «(estimate)», or its time, and opens nothing.
 */
export function MatchesPage({ sport, today = new Date(), fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  const underHeader = useUnderHeader();
  const barRoom = useTabBarRoom();
  const units = useUnits();
  const activities = useActivitiesDoor();
  const { from, to, years } = matchSeasonOf(today);
  const data = useMatches(sport, from, to, fetchFn);
  const list = data?.list ?? null;
  const open = (id: string) => activities.open({ id });
  return (
    <ScrollView
      {...headerScroll}
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      testID="matches-page"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Matches")}
      </Text>
      {lineupOn() && <LineupEntry sport={sport} />}
      {data === null ? (
        <Text style={styles.empty}>{t("Log in to count your activities.")}</Text>
      ) : list === null ? null : (
        <>
          <Season list={list} years={years} units={units} />
          <Bests list={list} units={units} onOpen={open} />
          {list.matches.length > 0 && (
            <AllMatches matches={list.matches} units={units} onOpen={open} />
          )}
        </>
      )}
    </ScrollView>
  );
}

/** «Season 2026/27»: the matches played, the wins, the goals scored and
 * the kilometres. */
export function Season({
  list,
  years,
  units,
}: {
  list: MatchList;
  years: string;
  units: Units;
}) {
  const { totals } = list;
  return (
    <View style={styles.card} testID="matches-season">
      <Text style={styles.label} accessibilityRole="header">
        {t("Season {years}", { years })}
      </Text>
      <View style={styles.tiles}>
        <Tile label={t("Matches played")} value={String(totals.played)} />
        <Tile label={t("Wins")} value={String(totals.wins)} />
      </View>
      <View style={styles.tiles}>
        <Tile label={t("Goals scored")} value={String(totals.goals)} />
        <Tile
          label={t("Distance")}
          value={runDistanceLabel(totals.distance_m, units)}
        />
      </View>
    </View>
  );
}

type OpenProps = { units: Units; onOpen: (id: string) => void };

/** «Your best»: the most goals in a match and the most kilometres, each
 * opening its match; nothing before the first one. */
export function Bests({ list, units, onOpen }: OpenProps & { list: MatchList }) {
  const { goals, distance } = list.records;
  if (goals === null && distance === null) {
    return null;
  }
  const dayOf = (id: string) => {
    const match = list.matches.find((one) => one.id === id);
    return match === undefined ? null : dayLabel(match.started_at);
  };
  const indoorOf = (id: string) =>
    list.matches.find((one) => one.id === id)?.indoor === true;
  return (
    <View style={styles.card} testID="matches-bests">
      <Text style={styles.cardTitle} accessibilityRole="header">
        {t("Your best")}
      </Text>
      {goals !== null && (
        <Row
          label={t("Goals scored")}
          detail={dayOf(goals.id)}
          value={String(goals.value)}
          onPress={indoorOf(goals.id) ? undefined : () => onOpen(goals.id)}
          testID="matches-best-goals"
        />
      )}
      {goals !== null && distance !== null && <Hairline />}
      {distance !== null && (
        <Row
          label={t("Distance")}
          detail={dayOf(distance.id)}
          value={
            indoorOf(distance.id)
              ? t("{distance} (estimate)", {
                  distance: runDistanceLabel(distance.value, units),
                })
              : runDistanceLabel(distance.value, units)
          }
          onPress={indoorOf(distance.id) ? undefined : () => onOpen(distance.id)}
          testID="matches-best-distance"
        />
      )}
    </View>
  );
}

/** The matches, the latest first: the teams and the score, or the day;
 * under it the day and the result; the kilometres. */
export function AllMatches({
  matches,
  units,
  onOpen,
}: OpenProps & { matches: readonly MatchRow[] }) {
  return (
    <View style={styles.card} testID="matches-all">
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
              onPress={match.indoor === true ? undefined : () => onOpen(match.id)}
              testID={`matches-row-${match.id}`}
            />
          </View>
        );
      })}
    </View>
  );
}

type RowProps = {
  label: string;
  detail: string | null;
  value: string;
  /** None for a match indoors: nothing to open on the map (part B6b). */
  onPress?: () => void;
  testID: string;
};

/** The line as it is drawn: a word joiner after the dash of a score, so
 * «2–1» is never split over two lines. */
export function scoresWhole(line: string): string {
  return line.replace(/(\d[–-])(?=\d)/g, "$1\u2060");
}

export function Row({ label, detail, value, onPress, testID }: RowProps) {
  return (
    <Tap
      style={styles.row}
      onPress={onPress}
      disabled={onPress === undefined}
      accessibilityRole={onPress === undefined ? undefined : "button"}
      accessibilityLabel={[label, detail, value].filter(Boolean).join(", ")}
      testID={testID}
    >
      <View style={styles.rowText}>
        {/* As many lines as it needs: long names must not cut the score. */}
        <Text style={styles.rowLabel}>{scoresWhole(label)}</Text>
        {detail !== null && (
          <Text style={styles.muted} numberOfLines={1}>
            {detail}
          </Text>
        )}
      </View>
      <Text style={styles.rowValue}>{value}</Text>
      {onPress !== undefined && (
        <Text style={styles.muted} importantForAccessibility="no">
          ›
        </Text>
      )}
    </Tap>
  );
}
