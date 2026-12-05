import type { WaterSpotSport } from "@shaperoute/shared-types";
import { Pressable, StyleSheet, Text, View } from "react-native";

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
 * also told to screen readers, not by colour alone. A row that wraps, not
 * one that scrolls: the four fit, and the swipe between the tabs keeps
 * every finger (tabs/TabSwipeOwners.test.ts).
 */
export function SpotsFilter({
  chosen,
  onChoose,
}: {
  chosen: WaterSpotSport | null;
  onChoose: (sport: WaterSpotSport | null) => void;
}) {
  return (
    <View style={styles.row} testID="spots-filter">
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
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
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
