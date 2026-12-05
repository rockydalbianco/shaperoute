import type { WaterSpotSport } from "@shaperoute/shared-types";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { SPOT_SPORTS, sportName } from "./spotText";

/**
 * The four pills over the map of spots (TASK-533 part E, the approved
 * sketch): one sport at a time; a tap on the one that is on turns it off,
 * and the map shows every spot. The pill that is on is filled; the state is
 * also told to screen readers, not by colour alone.
 */
export function SpotsFilter({
  chosen,
  onChoose,
}: {
  chosen: WaterSpotSport | null;
  onChoose: (sport: WaterSpotSport | null) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      testID="spots-filter"
    >
      {SPOT_SPORTS.map((sport) => {
        const on = sport === chosen;
        return (
          <Pressable
            key={sport}
            onPress={() => onChoose(on ? null : sport)}
            style={[styles.pill, on && styles.pillOn]}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            testID={`spots-pill-${sport}${on ? "-on" : ""}`}
          >
            <Text style={[styles.text, on && styles.textOn]}>{sportName(sport)}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: space.sm,
  },
  pill: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
  },
  pillOn: {
    backgroundColor: color.text,
  },
  text: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  textOn: {
    color: color.background,
  },
});
