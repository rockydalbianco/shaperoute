import type { GymHistory } from "@shaperoute/shared-types";
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { t, tPlural } from "../i18n";
import { appLanguage } from "../i18n/language";
import { color, fontWeight, radius, space } from "../theme/tokens";
import type { Units } from "../units/units";
import { historyKey, withWaiting } from "./exerciseHistory";
import { keptHistoriesFor } from "./gymHistoryCache";
import { loadGymOutbox } from "./gymOutbox";
import { gymStyles } from "./gymStyles";
import { newBests } from "./newBest";
import type { Entry } from "./setKinds";
import type { Workout } from "./workout";

/** The most exercises the card names. */
const MAX_LINES = 5;

/**
 * What the phone knows of an exercise before the workout `key`: the history
 * kept when it was chosen, with the account's workouts still waiting to be
 * sent; the files are read once for the whole workout. Null when there is
 * none, or when it has this workout in it already.
 */
function historiesBefore(
  owner: number,
  key: string,
): (entry: Entry) => GymHistory | null {
  const kept = keptHistoriesFor(owner);
  const waiting = loadGymOutbox()
    .filter(
      (item) => item.owner === owner && item.refused === undefined && item.key !== key,
    )
    .map((item) => ({
      key: item.key,
      request: {
        ...item.request,
        sets: (item.request.sets ?? []).filter((set) => set.warmup !== true),
      },
    }));
  return (entry) => {
    const history = kept(historyKey(entry));
    return history === null || history.points.some((point) => point.workout === key)
      ? null
      : withWaiting(history, waiting, entry);
  };
}

/**
 * «New best» at the end of a workout (TASK-664), over its summary: a line
 * for each exercise that beat one of its records (newBest.ts), five at most.
 * It follows the sets as they are corrected. Nothing when nothing was
 * beaten; no sound, and nothing in the post.
 */
export function NewBestCard({
  owner,
  workout,
  units,
}: {
  owner: number;
  workout: Workout;
  units: Units;
}) {
  const language = appLanguage();
  const { key, sets } = workout;
  const bests = useMemo(
    () => newBests(sets, historiesBefore(owner, key), units, language),
    [owner, key, sets, units, language],
  );
  if (bests.length === 0) {
    return null;
  }
  const title = tPlural(bests.length, "New best", "New bests");
  const more = bests.length - MAX_LINES;
  return (
    <View style={styles.card} testID="gym-new-best">
      <Text
        style={[gymStyles.text, styles.strong]}
        accessibilityRole="header"
        accessibilityLabel={title}
      >
        {`🏆 ${title}`}
      </Text>
      {bests.slice(0, MAX_LINES).map((best) => (
        <View
          key={best.key}
          accessible
          accessibilityLabel={`${best.name}, ${best.what}, ${best.value}`}
          testID="gym-new-best-line"
        >
          <Text style={gymStyles.text}>{best.name}</Text>
          <Text style={gymStyles.muted}>
            {`${best.what} `}
            <Text style={styles.value}>{best.value}</Text>
          </Text>
        </View>
      ))}
      {more > 0 && (
        <Text style={gymStyles.muted} testID="gym-new-best-more">
          {more === 1 ? t("+ 1 more") : t("+ {n} more", { n: String(more) })}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  strong: {
    fontWeight: fontWeight.semibold,
  },
  value: {
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
});
