import { Pressable, StyleSheet, Text, View } from "react-native";

import { t, tPlural } from "../i18n";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  space,
} from "../theme/tokens";
import { MAX_RATING } from "./dayNotesStore";

const STARS = Array.from({ length: MAX_RATING }, (_, at) => at + 1);

/** «★★★★☆» for a rating; nothing without. */
export function starsText(rating: number | null): string {
  return rating === null
    ? ""
    : "★".repeat(rating) + "☆".repeat(Math.max(0, MAX_RATING - rating));
}

/** «4 stars of 5», or «No rating». */
export function ratingLabel(rating: number | null): string {
  return rating === null
    ? t("No rating")
    : tPlural(rating, "{count} star of 5", "{count} stars of 5");
}

type Props = {
  rating: number | null;
  /** A star touched: the same as the rating takes it away. */
  onRate: (stars: number) => void;
  /** The sport's colour for the stars given; the text's without. */
  colour?: string;
};

/**
 * «Rate the day» (TASK-549 part E, ADR-0433): one to five stars, a touch on
 * the star given takes the rating away. Kept on the phone only
 * (`dayNotesStore`).
 */
export function DayRating({ rating, onRate, colour = color.text }: Props) {
  return (
    <View style={styles.box} testID="day-rating">
      <Text style={styles.label} accessibilityRole="header">
        {t("Rate the day")}
      </Text>
      <View style={styles.stars} accessibilityLabel={ratingLabel(rating)}>
        {STARS.map((stars) => {
          const given = rating !== null && stars <= rating;
          return (
            <Pressable
              key={stars}
              style={styles.star}
              onPress={() => onRate(stars)}
              accessibilityRole="button"
              accessibilityLabel={tPlural(
                stars,
                "{count} star of 5",
                "{count} stars of 5",
              )}
              accessibilityState={{ selected: rating === stars }}
              hitSlop={space.xs}
              testID={`day-rating-${stars}`}
            >
              <Text
                style={[styles.starText, { color: given ? colour : color.textMuted }]}
              >
                {given ? "★" : "☆"}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
  },
  label: {
    ...font.small,
    fontWeight: fontWeight.semibold,
    color: color.textMuted,
  },
  stars: {
    flexDirection: "row",
    gap: space.xs,
  },
  star: {
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  starText: {
    fontSize: fontSize.title,
  },
});
