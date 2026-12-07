import type { MatchPost } from "@shaperoute/shared-types";
import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { clockLabel } from "../navigation/freeRun";
import { SportIcon } from "../sportSigns/SportIcon";
import { sportIconOf } from "../sportSigns/sportIcons";
import { color, font, fontSize, fontWeight, radius, space } from "../theme/tokens";
import type { Units } from "../units/units";
import { matchDistanceText } from "./indoorRows";
import { PitchHeatCells } from "./PitchHeat";

/** The ball before each goal: a sign, the same in every language. */
const BALL = "⚽";

/** «Won», «Lost», «Tied»: the result the score says. */
export function resultWord(match: Pick<MatchPost, "score_us" | "score_them">): string {
  return match.score_us > match.score_them
    ? t("Won")
    : match.score_us < match.score_them
      ? t("Lost")
      : t("Tied");
}

/** «⚽ 24' ⚽»: each of the player's goals with its minute; one added at
 * the end has none. Empty for none. */
export function goalsLine(goals: readonly (number | null)[]): string {
  return goals
    .map((minute) => (minute === null ? BALL : `${BALL} ${minute}'`))
    .join("  ");
}

/** What a screen reader hears of the match: «Bar Sport 4, Real Stazione
 * 2, Won. Goal 24', Goal.» */
export function matchPostLabel(match: MatchPost): string {
  const us = match.team ?? t("Us");
  const them = match.opponent ?? t("Them");
  const goals = match.goals.map((minute) =>
    minute === null ? t("Goal") : `${t("Goal")} ${minute}'`,
  );
  return [
    `${us} ${match.score_us}, ${them} ${match.score_them}, ${resultWord(match)}.`,
    ...(goals.length === 0 ? [] : [`${goals.join(", ")}.`]),
  ].join(" ");
}

type Props = {
  width: number;
  height: number;
  match: MatchPost;
  /** The run's seconds and metres, as the post has them. */
  durationS: number;
  metres: number;
  units: Units;
};

/**
 * What the post of a football or five-a-side match shows in place of the
 * line (TASK-552 part G1, part 0 choice 11), in the MuW yellow as the
 * tiles of a swim in a pool and a match indoors: the score big, the two
 * teams, the result, the player's goals with their minute, the kilometres
 * («(estimate)» indoors, or the time alone) and, outdoors, the pitch with
 * where the player was. A screen reader hears the card's words and the
 * match's, not the tile's.
 */
export function MatchPostTile({
  width,
  height,
  match,
  durationS,
  metres,
  units,
}: Props) {
  const pitch = !match.indoor && match.pitch !== null && match.heat !== null;
  const distance = matchDistanceText(
    { distance_m: metres, duration_s: durationS, indoor: match.indoor },
    units,
  );
  const facts =
    match.indoor && metres <= 0
      ? distance
      : `${distance} · ${clockLabel(durationS * 1000)}`;
  const goals = goalsLine(match.goals);
  return (
    <View
      style={[styles.tile, { width, height }]}
      accessible
      accessibilityLabel={matchPostLabel(match)}
      testID="match-post-tile"
    >
      <View style={styles.score}>
        <SportIcon
          source={sportIconOf(match.activity)}
          size={fontSize.title}
          tint={color.onAccent}
        />
        {match.indoor && <Text style={styles.line}>{t("Indoors")}</Text>}
        <Text style={styles.big} testID="match-post-score">
          {`${match.score_us} – ${match.score_them}`}
        </Text>
        <Text style={styles.result}>{resultWord(match)}</Text>
        <Text style={styles.line} numberOfLines={1} testID="match-post-teams">
          {`${match.team ?? t("Us")} – ${match.opponent ?? t("Them")}`}
        </Text>
        {goals !== "" && (
          <Text style={styles.line} numberOfLines={1} testID="match-post-goals">
            {goals}
          </Text>
        )}
        <Text style={styles.line} testID="match-post-facts">
          {facts}
        </Text>
      </View>
      {pitch && match.pitch !== null && match.heat !== null && (
        <View style={styles.pitch} testID="match-post-pitch">
          <PitchHeatCells pitch={match.pitch} cells={match.heat} />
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
  },
  line: {
    ...font.label,
    color: color.onAccent,
    fontVariant: ["tabular-nums"],
  },
  pitch: {
    width: "46%",
    padding: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
});
