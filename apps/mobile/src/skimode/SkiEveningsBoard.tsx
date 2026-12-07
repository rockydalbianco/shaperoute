import type {
  SkiEveningsBoard as Board,
  SkiEveningsRow,
} from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { decimal, t, tPlural } from "../i18n";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { color, font, fontWeight, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { tintOver } from "../ui/tint";

/** «4 evenings · ★ 4.5»; without a rating, the evenings alone. The
 * average as the season's tile writes it (SkiSeason). */
export function eveningsLine(row: SkiEveningsRow): string {
  const evenings = tPlural(row.evenings, "{count} evening", "{count} evenings");
  return row.average_rating === null
    ? evenings
    : `${evenings} · ★ ${decimal(row.average_rating)}`;
}

/** «4 evenings, Average rating 4.5»: what VoiceOver reads of a row. */
function eveningsSaid(row: SkiEveningsRow): string {
  const evenings = tPlural(row.evenings, "{count} evening", "{count} evenings");
  return row.average_rating === null
    ? evenings
    : `${evenings}, ${t("Average rating")} ${decimal(row.average_rating)}`;
}

type Props = {
  /** The season's days, as YYYY-MM-DD. */
  from: string;
  to: string;
  /** Grows when the board is worth asking again: the shares just sent. */
  turn?: number;
};

/**
 * «Evenings leaderboard» at the end of «Days» (TASK-549 part G, ADR-0433):
 * oneself and whom one follows, by the evenings of après-ski and the
 * average rating of the days shared with «Share rating and après-ski», on
 * the published days one may open (GET /me/ski-evenings-board), one's own
 * row marked as on a resort's board (ResortBoard). Only the sums, never a
 * day's notes. Says so when nobody shared yet, or when it did not load.
 */
export function SkiEveningsBoard({ from, to, turn = 0 }: Props) {
  const { skiEveningsBoardOf } = useDrawingsDoor();
  const key = `${from}|${to}|${turn}`;
  const [read, setRead] = useState<{
    key: string;
    board: Board | "failed";
  } | null>(null);
  const [again, setAgain] = useState(0);
  useEffect(() => {
    if (skiEveningsBoardOf === undefined) {
      return;
    }
    let live = true;
    void skiEveningsBoardOf(from, to).then((board) => {
      if (live) {
        setRead({ key: `${from}|${to}|${turn}`, board: board ?? "failed" });
      }
    });
    return () => {
      live = false;
    };
  }, [again, from, skiEveningsBoardOf, to, turn]);
  if (skiEveningsBoardOf === undefined) {
    return null;
  }
  const board = read !== null && read.key === key ? read.board : null;
  return (
    <View style={styles.box} testID="evenings-board">
      <Text style={styles.heading} accessibilityRole="header">
        {t("Evenings leaderboard")}
      </Text>
      {board === null ? null : board === "failed" ? (
        <Pressable
          style={styles.again}
          onPress={() => {
            setRead(null);
            setAgain((n) => n + 1);
          }}
          accessibilityRole="button"
          testID="evenings-board-again"
        >
          <Text style={styles.note}>{t("The leaderboard could not load.")}</Text>
          <Text style={styles.againText}>{t("Try again")}</Text>
        </Pressable>
      ) : board.rows.length === 0 ? (
        <Text style={styles.note}>{t("No shared evenings yet.")}</Text>
      ) : (
        <>
          {board.rows.map((row) => (
            <View
              key={row.user.public_id}
              style={[styles.row, row.me && styles.me]}
              accessible
              accessibilityLabel={`${row.rank}. ${row.user.username}, ${eveningsSaid(row)}`}
              testID={`evenings-board-${row.rank}-${row.user.public_id}`}
            >
              <Text style={styles.rank}>{String(row.rank)}</Text>
              <Text style={[styles.name, row.me && styles.meName]} numberOfLines={1}>
                {row.user.username}
              </Text>
              <Text style={styles.line}>{eveningsLine(row)}</Text>
            </View>
          ))}
          <Text style={styles.note}>
            {t("You and whom you follow, on published days.")}
          </Text>
        </>
      )}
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
  },
  again: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    gap: space.xs,
  },
  againText: {
    ...font.small,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
});
