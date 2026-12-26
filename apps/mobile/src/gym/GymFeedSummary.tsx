import type { GymExercises, GymSet } from "@shaperoute/shared-types";
import { useRef } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { weightLabel } from "../body/bodyUnits";
import { t } from "../i18n";
import type { Language } from "../i18n/languages";
import { durationLabel } from "../screens/FinishScreen";
import { GYM } from "../sports/gym";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { useInWindow } from "../ui/useInWindow";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import { ExerciseFigureBox } from "./ExerciseFigureBox";
import { type ExerciseRow, rowsOf, setLabel } from "./ExerciseList";
import { MuscleMap } from "./MuscleMap";
import { workedBy } from "./NextWorkout";
import { weightHelps } from "./weightHelps";

/** How many exercises the summary shows before «+ N more». */
export const SUMMARY_EXERCISES = 5;

/** Lucide's chevron (ISC), the back button's, turned down or up. */
const ARROW = require("../../assets/ui/icons/chevron-left.png");
/** The side of the arrow of «+ N more». */
const ARROW_SIDE = 20;

/** The height of the body with the muscles worked. */
const BODY_HEIGHT = 120;

/** The height of a page of a workout's post with photos: 4:5, so a
 * photo standing up shows whole (TASK-620). */
export function gymPageHeight(width: number): number {
  return Math.round(width * 1.25);
}

/** The height of a photo's page of a workout's post: the photo's own on
 * the page's width, whole, at most 4:5 and at least a square's three
 * quarters; 4:5 for a photo with no size (TASK-620 part C). */
export function gymPhotoHeight(
  width: number,
  photoWidth: number,
  photoHeight: number,
): number {
  const tallest = gymPageHeight(width);
  if (!(photoWidth > 0) || !(photoHeight > 0)) {
    return tallest;
  }
  const own = Math.round((width * photoHeight) / photoWidth);
  return Math.min(tallest, Math.max(Math.round(width * 0.75), own));
}

/** The kilograms moved: the weight of each set with a load by its reps
 * (as `liftedKg` of the end of a workout, on the sets the API gives). */
export function liftedOf(sets: readonly GymSet[]): number {
  return sets.reduce(
    (total, set) =>
      set.kind === "load" && !weightHelps(set.exercise)
        ? total + (set.load_kg ?? 0) * (set.reps ?? 0)
        : total,
    0,
  );
}

/** The best set of an exercise: the heaviest (the one with the least help on
 * a machine that helps), then the most reps, the longest, the furthest; the first of equals. Null with one set alone. */
export function bestSetIndex(sets: readonly GymSet[]): number | null {
  if (sets.length < 2) {
    return null;
  }
  const score = (set: GymSet) => [
    (set.load_kg ?? 0) * (weightHelps(set.exercise) ? -1 : 1),
    set.reps ?? 0,
    set.distance_m ?? 0,
    set.duration_s ?? 0,
  ];
  let best = 0;
  sets.forEach((set, i) => {
    const a = score(set);
    const b = score(sets[best] as GymSet);
    for (let k = 0; k < a.length; k += 1) {
      if ((a[k] as number) !== (b[k] as number)) {
        if ((a[k] as number) > (b[k] as number)) {
          best = i;
        }
        return;
      }
    }
  });
  return best;
}

/** «+ 1 more», «+ {n} more». */
export function moreLabel(more: number): string {
  return more === 1 ? t("+ 1 more") : t("+ {n} more", { n: String(more) });
}

type Props = {
  width: number;
  /** At least this tall: the page of a post with photos is 4:5. */
  minHeight: number;
  /** One page among photos: room at the top for the page counter. */
  paged?: boolean;
  durationS: number;
  /** The exercises of the post; null while they come, when its owner
   * hides them, for an example. */
  exercises: GymExercises | null;
  /** Its energy, «184 kcal»; null when it is not known. */
  kcal: string | null;
  /** Its average heart rate (TASK-385 G); null when it is not shown. */
  heartBpm: number | null;
  language: Language;
  /** All the exercises are shown, not the first five alone (part D). */
  open?: boolean;
  /** «+ N more» touched; none, it is only words. */
  onToggle?: () => void;
};

/** A screen reader hears the card's words, not these. */
const UNHEARD = {
  accessibilityElementsHidden: true,
  importantForAccessibility: "no-hide-descendants",
} as const;

/** An exercise with its figure and its sets, the best one marked. */
function SummaryRow({
  row,
  units,
  still = false,
}: {
  row: ExerciseRow;
  units: Units;
  still?: boolean;
}) {
  const best = bestSetIndex(row.sets);
  return (
    <View style={styles.row} testID="gym-feed-exercise">
      <ExerciseFigureBox exercise={row.sets[0]?.exercise} still={still} />
      <View style={styles.rowText}>
        <Text style={styles.name}>{row.name}</Text>
        <View style={styles.sets}>
          {row.sets.map((set, n) => (
            <Text
              key={n}
              style={[styles.set, n === best && styles.bestSet]}
              testID={n === best ? "gym-feed-best-set" : undefined}
            >
              {setLabel(set, units)}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

/** One of the exercises after the fifth: its figure moves only while it is
 * on the screen, however many there are. */
function OtherRow({ row, units }: { row: ExerciseRow; units: Units }) {
  const place = useRef<View>(null);
  const seen = useInWindow(place);
  return (
    <View ref={place} collapsable={false}>
      <SummaryRow row={row} units={units} still={!seen} />
    </View>
  );
}

/**
 * A workout at the gym in the Feed (TASK-620, ADR-0474, the user's «stile
 * Apple, deve attirare l'attenzione», 2026-12-16): the muscles it worked
 * beside its time, energy, kilograms lifted and heart rate in large
 * coloured numbers, and each exercise with its
 * moving figure and its sets, the best one marked; five, then «+ N more».
 * «+ N more» is a button of its own (part D, the user's «non me li fa
 * vedere», 2026-12-23): the others open under it, and a tap on it again
 * closes them. It stays where it is, under the fifth, so nothing above the
 * finger moves; closed, none of the others is built.
 * It grows with its rows: a long name goes to a new line, never cut.
 * Without its exercises (hidden, an older post, an example) its numbers
 * alone. The levels it reached first are not on the post (the user's
 * choice, 2026-12-22). A screen reader hears the card's words, not these.
 */
export function GymFeedSummary({
  width,
  minHeight,
  paged = false,
  durationS,
  exercises,
  kcal,
  heartBpm,
  language,
  open = false,
  onToggle,
}: Props) {
  const units = useUnits();
  const sets = exercises?.sets ?? [];
  const rows = rowsOf(sets, language);
  const shown = rows.slice(0, SUMMARY_EXERCISES);
  const others = rows.slice(SUMMARY_EXERCISES);
  const more = others.length;
  const worked =
    sets.length === 0
      ? null
      : workedBy(
          rows.map((row) => ({
            exercise: row.sets[0]?.exercise,
            kind: row.sets[0]?.kind ?? "load",
            sets: 1,
          })),
        );
  const lifted = liftedOf(sets);
  const numbers = [
    {
      key: "time",
      label: t("Time"),
      value: durationLabel(durationS * 1000),
      style: styles.time,
    },
    ...(kcal === null
      ? []
      : [{ key: "kcal", label: t("Energy"), value: kcal, style: styles.energy }]),
    ...(lifted > 0
      ? [
          {
            key: "lifted",
            label: t("Lifted"),
            value: weightLabel(lifted, units),
            style: styles.lifted,
          },
        ]
      : []),
    ...(heartBpm === null
      ? []
      : [
          {
            key: "heart",
            label: t("Avg heart rate"),
            value: `${heartBpm} bpm`,
            style: styles.heart,
          },
        ]),
  ];
  return (
    <View
      style={[styles.card, paged && styles.paged, { width, minHeight }]}
      testID="gym-feed-summary"
    >
      <View style={styles.part} {...UNHEARD}>
        <Text style={styles.kind}>{`${GYM.emoji} ${t(GYM.name)}`}</Text>
        <View style={styles.top}>
          {worked === null ? (
            <Text style={styles.emoji}>{GYM.emoji}</Text>
          ) : (
            <MuscleMap
              worked={worked}
              height={BODY_HEIGHT}
              language={language}
              labelled={false}
              testID="gym-feed-muscles"
            />
          )}
          <View style={styles.numbers}>
            {numbers.map((number) => (
              <View key={number.key} testID={`gym-feed-${number.key}`}>
                <Text style={styles.label}>{number.label}</Text>
                <Text style={[styles.value, number.style]}>{number.value}</Text>
              </View>
            ))}
          </View>
        </View>
        {shown.map((row, i) => (
          <SummaryRow key={`${row.name}-${i}`} row={row} units={units} />
        ))}
      </View>
      {more > 0 &&
        (onToggle === undefined ? (
          <Text style={styles.more} testID="gym-feed-more" {...UNHEARD}>
            {moreLabel(more)}
          </Text>
        ) : (
          <Tap
            style={styles.moreButton}
            onPress={onToggle}
            accessibilityRole="button"
            accessibilityLabel={open ? t("Close") : moreLabel(more)}
            accessibilityState={{ expanded: open }}
            testID="gym-feed-more-button"
          >
            {!open && (
              <Text style={styles.more} testID="gym-feed-more">
                {moreLabel(more)}
              </Text>
            )}
            <Image
              source={ARROW}
              style={[styles.arrow, open && styles.arrowUp]}
              accessible={false}
              testID="gym-feed-more-arrow"
            />
          </Tap>
        ))}
      {open && more > 0 && (
        <View style={styles.part} {...UNHEARD}>
          {others.map((row, i) => (
            <OtherRow key={`${row.name}-${i}`} row={row} units={units} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
    backgroundColor: color.surface,
  },
  part: {
    gap: space.md,
  },
  // Under the counter of the pages (FeedPost's, 12 pt from the top).
  paged: {
    paddingTop: space.xxl + space.md,
  },
  kind: {
    ...font.small,
    fontWeight: fontWeight.semibold,
    color: color.readiness.easy,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
  },
  emoji: {
    fontSize: fontSize.display,
  },
  numbers: {
    flex: 1,
    gap: space.sm,
  },
  label: {
    ...font.detail,
    color: color.textMuted,
  },
  value: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.semibold,
  },
  time: {
    color: color.readiness.easy,
  },
  energy: {
    color: color.energy,
  },
  lifted: {
    color: color.readiness.train,
  },
  heart: {
    color: color.readiness.heart,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  rowText: {
    flex: 1,
    gap: space.xs,
  },
  name: {
    ...font.body,
    fontWeight: fontWeight.semibold,
    color: color.text,
  },
  sets: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
  },
  set: {
    ...font.detail,
    color: color.textMuted,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: "hidden",
    backgroundColor: color.surfaceRaised,
  },
  bestSet: {
    color: color.onAccent,
    backgroundColor: color.accent,
    fontWeight: fontWeight.semibold,
  },
  moreButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
    gap: space.xs,
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  arrow: {
    width: ARROW_SIDE,
    height: ARROW_SIDE,
    tintColor: color.readiness.easy,
    transform: [{ rotate: "-90deg" }],
  },
  arrowUp: {
    transform: [{ rotate: "90deg" }],
  },
  more: {
    ...font.small,
    fontWeight: fontWeight.semibold,
    color: color.readiness.easy,
  },
});
