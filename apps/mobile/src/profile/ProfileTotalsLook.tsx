import { StyleSheet, Text, View } from "react-native";

import { color, fontSize, fontWeight, radius, space, tracking } from "../theme/tokens";

export type LookTotalProps = {
  /** What the number is: «Distance». Already in the app's language. */
  label: string;
  /** The number alone: «42.3». */
  value: string;
  /** Its unit, small and quiet after it: «km». */
  unit?: string;
};

/**
 * One of a profile's totals in the black-and-yellow look (TASK-666 part E,
 * ADR-0485; the user's choice of 2026-12-22: titles and numbers bold): its
 * name small and quiet above, the number bold under it, as `ui/StatBlock`
 * has them. In the box the totals have today, and said to a screen reader
 * as today: «Distance, 42.3 km».
 *
 * Not a `StatBlock`: that one stops shrinking at three quarters and is then
 * cut, right for a row of a card. A total stands in a third of the page,
 * where «12345 km» in a large text has little room: it shrinks as far as it
 * needs, as the totals always did, and so does its name. Neither has a
 * fixed line height, which would send every number to its smallest
 * (TASK-474), nor a fixed height: a larger text makes the box taller.
 */
export function LookTotal({ label, value, unit }: LookTotalProps) {
  const said = unit === undefined ? value : `${value} ${unit}`;
  return (
    <View style={styles.total} accessible accessibilityLabel={`${label}, ${said}`}>
      <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {unit !== undefined && <Text style={styles.unit}> {unit}</Text>}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  total: {
    flex: 1,
    alignItems: "center",
    gap: space.xs,
    paddingVertical: space.md,
    paddingHorizontal: space.sm,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  // The size of the app's small text, without its line: it shrinks.
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  value: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    letterSpacing: tracking.title,
    fontVariant: ["tabular-nums"],
  },
  unit: {
    color: color.textMuted,
    fontSize: fontSize.body,
    fontWeight: fontWeight.regular,
    letterSpacing: 0,
  },
});
