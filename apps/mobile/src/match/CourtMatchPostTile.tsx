import type { CourtMatchPost } from "@shaperoute/shared-types";
import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { clockLabel } from "../navigation/freeRun";
import { SportIcon } from "../sportSigns/SportIcon";
import { sportIconOf } from "../sportSigns/sportIcons";
import { color, font, fontSize, fontWeight, radius, space } from "../theme/tokens";
import type { Units } from "../units/units";
import { CourtHeatCells } from "./CourtHeat";
import { hasCourtHeat } from "./courtMap";
import { matchDistanceText } from "./indoorRows";
import { resultWord } from "./MatchPostTile";
import { setsLine } from "./tennisState";

/** The sets as the post shows them, «6-4 3-6 7-6»; null for basketball or a
 * match saved without them. */
export function courtSetsLine(match: Pick<CourtMatchPost, "sets">): string | null {
  return match.sets === null || match.sets.length === 0 ? null : setsLine(match.sets);
}

/** What a screen reader hears of the match: «Luca / Marta 2, Circolo Lago
 * 1, Won. 6-4 3-6 7-6.», or for basketball «Bar Sport 58, Real Stazione
 * 52, Won. Points scored 8.» */
/** The heat map the tile draws: an outdoor match of basketball or tennis
 * with its court and one zone each of the sport's; null otherwise (padel,
 * indoors, an app or a post without them). */
export function courtHeatOf(match: CourtMatchPost): number[] | null {
  return !match.indoor &&
    hasCourtHeat(match.activity) &&
    match.court !== undefined &&
    match.heat !== undefined
    ? match.heat
    : null;
}

export function courtMatchPostLabel(match: CourtMatchPost): string {
  const us = match.team ?? t("Us");
  const them = match.opponent ?? t("Them");
  const sets = courtSetsLine(match);
  return [
    `${us} ${match.score_us}, ${them} ${match.score_them}, ${resultWord(match)}.`,
    ...(sets === null ? [] : [`${sets}.`]),
    ...(match.points === null ? [] : [`${t("Points scored")} ${match.points}.`]),
  ].join(" ");
}

type Props = {
  width: number;
  height: number;
  match: CourtMatchPost;
  /** The run's seconds and metres, as the post has them. */
  durationS: number;
  metres: number;
  units: Units;
};

/**
 * What the post of a basketball, tennis or padel match shows in place of
 * the line (TASK-552 part L, the user's «Sì, così» of 2026-12-17), in the
 * MuW yellow as football's (MatchPostTile.tsx): the score big (the points,
 * or the sets won), the result, the two teams, the player's own «Points
 * scored» of basketball or the sets of tennis and padel, the kilometres
 * («(estimate)» indoors, or the time alone) and, outdoors on a court of
 * basketball or tennis, the half court with its heat map on the right, as
 * football's pitch (part J2's CourtHeatCells). A screen reader hears the
 * card's words and the match's, not the tile's.
 */
export function CourtMatchPostTile({
  width,
  height,
  match,
  durationS,
  metres,
  units,
}: Props) {
  const distance = matchDistanceText(
    { distance_m: metres, duration_s: durationS, indoor: match.indoor },
    units,
  );
  const facts =
    match.indoor && metres <= 0
      ? distance
      : `${distance} · ${clockLabel(durationS * 1000)}`;
  const sets = courtSetsLine(match);
  const heat = courtHeatOf(match);
  return (
    <View
      style={[styles.tile, { width, height }]}
      accessible
      accessibilityLabel={courtMatchPostLabel(match)}
      testID="court-match-post-tile"
    >
      <View style={styles.score}>
        <SportIcon
          source={sportIconOf(match.activity)}
          size={fontSize.title}
          tint={color.onAccent}
        />
        {match.indoor && <Text style={styles.line}>{t("Indoors")}</Text>}
        <Text style={styles.big} testID="court-match-post-score">
          {`${match.score_us} – ${match.score_them}`}
        </Text>
        <Text style={styles.result}>{resultWord(match)}</Text>
        <Text style={styles.line} numberOfLines={1} testID="court-match-post-teams">
          {`${match.team ?? t("Us")} – ${match.opponent ?? t("Them")}`}
        </Text>
        {sets !== null && (
          <Text style={styles.line} numberOfLines={1} testID="court-match-post-sets">
            {sets}
          </Text>
        )}
        {match.points !== null && (
          <View style={styles.points} testID="court-match-post-points">
            <Text style={styles.line}>{t("Points scored")}</Text>
            <Text style={styles.result}>{String(match.points)}</Text>
          </View>
        )}
        <Text style={styles.line} testID="court-match-post-facts">
          {facts}
        </Text>
      </View>
      {heat !== null && hasCourtHeat(match.activity) && (
        <View style={styles.court} testID="court-match-post-court">
          <CourtHeatCells sport={match.activity} cells={heat} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.lg,
    paddingHorizontal: space.lg,
    overflow: "hidden",
    backgroundColor: color.accent,
  },
  score: {
    flexShrink: 1,
    alignItems: "center",
    gap: space.xs,
  },
  court: {
    width: "46%",
    padding: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  big: {
    ...font.display,
    color: color.onAccent,
    fontWeight: fontWeight.medium,
    fontVariant: ["tabular-nums"],
  },
  result: {
    ...font.label,
    color: color.onAccent,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  line: {
    ...font.label,
    color: color.onAccent,
    fontVariant: ["tabular-nums"],
  },
  points: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.sm,
  },
});
