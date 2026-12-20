import type { SkiBoardRow, SkiResortBoard } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { seasonOf } from "../api/skiSeason";
import { t, tPlural } from "../i18n";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { color, font, fontWeight, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { tintOver } from "../ui/tint";
import { METRES_PER_FOOT } from "../units/format";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import { grouped } from "./ResortWeather";

/** «18,200 m», «59,711 ft»: the metres skied down. */
export function verticalLabel(metres: number, units: Units): string {
  return units === "mi"
    ? `${grouped(metres / METRES_PER_FOOT)} ft`
    : `${grouped(metres)} m`;
}

/** «7 days · 18,200 m» */
export function rowLine(row: SkiBoardRow, units: Units): string {
  return `${tPlural(row.days, "{count} day@@ski", "{count} days@@ski")} · ${verticalLabel(
    row.vertical_m,
    units,
  )}`;
}

type Props = {
  resortId: string;
  /** Today, on the phone's clock: the tests give theirs. */
  today?: Date;
};

/**
 * «Season leaderboard» on a resort's page (TASK-549 part F3, ADR-0433):
 * oneself and whom one follows, by the metres skied down there this season
 * on published days (GET /ski-resorts/{id}/board), one's own row marked.
 * Only to read. Nothing with nobody signed in, without an answer, or
 * without a row.
 */
export function ResortBoard({ resortId, today = new Date() }: Props) {
  const { skiResortBoardOf } = useDrawingsDoor();
  const units = useUnits();
  const { from, to } = seasonOf(today);
  const [read, setRead] = useState<{
    key: string;
    board: SkiResortBoard | null;
  } | null>(null);
  const key = `${resortId}|${from}|${to}`;
  useEffect(() => {
    if (skiResortBoardOf === undefined) {
      return;
    }
    let live = true;
    void skiResortBoardOf(resortId, from, to).then((board) => {
      if (live) {
        setRead({ key: `${resortId}|${from}|${to}`, board });
      }
    });
    return () => {
      live = false;
    };
  }, [from, resortId, skiResortBoardOf, to]);
  const board = read !== null && read.key === key ? read.board : null;
  if (board === null || board.rows.length === 0) {
    return null;
  }
  return (
    <View style={styles.box} testID="resort-board">
      <Text style={styles.heading} accessibilityRole="header">
        {t("Season leaderboard")}
      </Text>
      {board.rows.map((row) => (
        <View
          key={row.user.public_id}
          style={[styles.row, row.me && styles.me]}
          accessible
          accessibilityLabel={`${row.rank}. ${row.user.username}, ${rowLine(row, units)}`}
          testID={`resort-board-${row.rank}-${row.user.public_id}`}
        >
          <Text style={styles.rank}>{String(row.rank)}</Text>
          <Text style={[styles.name, row.me && styles.meName]} numberOfLines={1}>
            {row.user.username}
          </Text>
          <Text style={styles.line}>{rowLine(row, units)}</Text>
        </View>
      ))}
      <Text style={styles.note}>
        {t("You and whom you follow, on published days.")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.xs,
    marginTop: space.lg,
  },
  heading: {
    ...font.label,
    color: color.textMuted,
    marginBottom: space.xs,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
  },
  me: {
    backgroundColor: tintOver(color.sport.snow, color.background),
  },
  rank: {
    ...font.small,
    width: space.xl,
    color: color.textMuted,
    fontWeight: fontWeight.semibold,
  },
  name: {
    ...font.body,
    flex: 1,
    color: color.text,
  },
  meName: {
    fontWeight: fontWeight.semibold,
  },
  line: {
    ...font.small,
    color: color.textMuted,
  },
  note: {
    ...font.small,
    color: color.textMuted,
    marginTop: space.xs,
  },
});
