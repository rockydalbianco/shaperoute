import { StyleSheet, View } from "react-native";

import { SportIcon } from "../sportSigns/SportIcon";
import { sportIconOf } from "../sportSigns/sportIcons";
import { color, fontSize } from "../theme/tokens";

/**
 * What a match indoors shows in place of the line in «My activities»
 * (TASK-552 part B6b), as a swim in a pool (pool/PoolTile.tsx): the MuW
 * yellow with the sport's sign, since indoors there is no track to draw. A
 * screen reader hears the row's words, not the tile's.
 */
export function IndoorTile({
  activity,
  width,
  height,
}: {
  activity: string | undefined;
  width: number;
  height: number;
}) {
  return (
    <View
      style={[styles.tile, { width, height }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="indoor-tile"
    >
      <SportIcon
        source={sportIconOf(activity)}
        size={fontSize.title}
        tint={color.onAccent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.accent,
  },
});
