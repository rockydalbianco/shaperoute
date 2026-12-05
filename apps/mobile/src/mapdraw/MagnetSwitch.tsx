import { StyleSheet, Text, View } from "react-native";

import { t, tLater } from "../i18n";
import { Segmented } from "../screens/Segmented";
import { color, fontSize, fontWeight, space } from "../theme/tokens";
import { type Magnet, type MagnetChoice, MAGNETS } from "./magnet";

// Translated where shown, with t().
const LABELS: Record<Magnet, string> = {
  faithful: tLater("Faithful@@magnet"),
  normal: tLater("Normal@@magnet"),
  roads: tLater("Roads@@magnet"),
};

/**
 * «Magnet: Faithful | Normal | Roads» under the map of «Draw on the map»
 * (TASK-347 part E1, ADR-0300): how tightly the roads keep to the drawing.
 * There only while the figure is asked anchored; a new position anchors
 * the drawing again.
 */
export function MagnetSwitch({ magnet, setMagnet }: MagnetChoice) {
  return (
    <View style={styles.row} testID="map-magnet">
      <Text style={styles.label}>{t("Magnet")}</Text>
      <View style={styles.choices}>
        <Segmented
          options={MAGNETS.map((value) => ({ value, label: t(LABELS[value]) }))}
          value={magnet}
          onChange={setMagnet}
          oneLine
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  choices: {
    flex: 1,
  },
});
