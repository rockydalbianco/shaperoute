import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import type { MyTakeoff } from "./myTakeoffs";

type Props = {
  /** «My takeoffs», in the order they were added. */
  list: readonly MyTakeoff[];
  /** The takeoff whose card is open, drawn as chosen. */
  chosen: number | null;
  onPick: (takeoff: MyTakeoff) => void;
};

/**
 * The row of «My takeoffs» over the map of takeoffs (TASK-639 part B, the
 * user's choices of 2026-12-22): only their names (choice 4), in the order
 * they were added (choice 3), sliding sideways when they do not fit; none
 * at all without a kept takeoff (choice 5). A tap takes the map to the
 * takeoff and opens its card, with the forecast wind of TASK-609.
 */
export function MyTakeoffsRow({ list, chosen, onPick }: Props) {
  if (list.length === 0) {
    return null;
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityLabel={t("My takeoffs")}
      testID="my-takeoffs-row"
    >
      {list.map((takeoff) => {
        const on = takeoff.id === chosen;
        return (
          <Pressable
            key={takeoff.id}
            style={[styles.pill, on && styles.pillOn]}
            onPress={() => onPick(takeoff)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            testID={`my-takeoff-${takeoff.id}`}
          >
            <Text style={[styles.name, on && styles.nameOn]} numberOfLines={1}>
              {takeoff.name ?? t("Unnamed takeoff")}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: space.sm,
    paddingHorizontal: space.md,
  },
  pill: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
    maxWidth: 220,
  },
  pillOn: {
    backgroundColor: color.text,
    borderColor: color.text,
  },
  name: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  nameOn: {
    color: color.background,
  },
});
