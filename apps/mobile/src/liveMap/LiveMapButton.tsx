import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { useSettingsGroup } from "../settings/settingsGroup";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { ICON_SQUARE } from "../ui/IconSquare";
import { Tap } from "../ui/Tap";

/**
 * «Map» in the Feed's «Live» row (TASK-592 part D, ADR-0456; the user's
 * choice 2): the way to the Live map, a row in a card of its own as «Plan a
 * live» under it. Its square has the map's own sign, a dot in its ring, in
 * the colour of who is on the water.
 */
export function LiveMapButton({ onPress }: { onPress: () => void }) {
  const face = useSettingsGroup();
  return (
    <View style={face} testID="lives-map-card">
      <Tap
        style={styles.row}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t("Live map")}
        testID="lives-map"
      >
        <View
          style={styles.square}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          testID="lives-map-square"
        >
          <View style={styles.ring}>
            <View style={styles.dot} />
          </View>
        </View>
        <Text style={styles.text} numberOfLines={1}>
          {t("Map")}
        </Text>
        <Text style={styles.arrow}>›</Text>
      </Tap>
    </View>
  );
}

const RING = 20;
const DOT = 8;

// As «Plan a live» (`../liveShare/LivesRow`): the same row, another square.
const styles = StyleSheet.create({
  row: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  // Filled with the map's colour, the sign in the page's colour: 3:1 in
  // every tone (`theme/liveMapContrast.test.ts`).
  square: {
    width: ICON_SQUARE,
    height: ICON_SQUARE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    backgroundColor: color.liveMap.water,
  },
  ring: {
    width: RING,
    height: RING,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: color.background,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: radius.pill,
    backgroundColor: color.background,
  },
  text: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  arrow: {
    color: color.textMuted,
    fontSize: fontSize.title,
  },
});
