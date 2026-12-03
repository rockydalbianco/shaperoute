import { Pressable, StyleSheet, Text, View } from "react-native";

import { t, tLater } from "../i18n";
import { color, font, fontWeight, MIN_TAP_SIZE, radius, space } from "../theme/tokens";

/** The sections of a day of skiing: its numbers, its map, its parts. */
export type SkiDaySection = "summary" | "map" | "runs";

/** In English: shown with `t()`. The sections, in their order. */
const SECTIONS: readonly { key: SkiDaySection; label: string }[] = [
  { key: "summary", label: tLater("Summary") },
  { key: "map", label: tLater("Map") },
  { key: "runs", label: tLater("Runs@@ski") },
];

type Props = {
  section: SkiDaySection;
  onSection: (section: SkiDaySection) => void;
  /** The sport's colour (TASK-523 part G2): the one on screen is filled
   * with it, its word in the page's colour. Without it, raised, as before. */
  colour?: string;
};

/**
 * «Summary · Map · Runs» on a day of skiing (TASK-429 part B, ADR-0357): a
 * row of three, the one on screen raised or, with `colour`, filled with it
 * (TASK-523 part G2). «Map» leaves the map to itself.
 */
export function SkiDaySections({ section, onSection, colour }: Props) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {SECTIONS.map(({ key, label }) => {
        const on = key === section;
        return (
          <Pressable
            key={key}
            style={[
              styles.tab,
              on && (colour === undefined ? styles.on : { backgroundColor: colour }),
            ]}
            onPress={() => onSection(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            testID={`ski-day-${key}`}
          >
            <Text
              style={[
                styles.text,
                on && (colour === undefined ? styles.textOn : styles.textOnColour),
              ]}
            >
              {t(label)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: space.xs,
    padding: space.xs,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  tab: {
    flex: 1,
    minHeight: MIN_TAP_SIZE - space.xs,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
  },
  on: {
    backgroundColor: color.background,
  },
  text: {
    ...font.small,
    fontWeight: fontWeight.semibold,
    color: color.textMuted,
  },
  textOn: {
    color: color.text,
  },
  // On the sport's colour, the page's: as the sign in its square.
  textOnColour: {
    color: color.background,
  },
});
