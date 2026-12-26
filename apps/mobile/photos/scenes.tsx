import type { ReactElement } from "react";
import { StyleSheet, Text, View } from "react-native";

import { BodyFigure } from "../src/figure/BodyFigure";
import { MOTIONS } from "../src/pilates/motions";
import { color } from "../src/theme/tokens";

/** Each pilates figure, still, one on a photo (TASK-676 part C). */
export const scenes: Readonly<Record<string, () => ReactElement>> = Object.fromEntries(
  Object.entries(MOTIONS).map(([name, pose]) => [
    name,
    () => (
      <View style={styles.page}>
        <BodyFigure pose={pose} height={260} still />
        <Text style={styles.name}>{name}</Text>
      </View>
    ),
  ]),
);

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: "center", alignItems: "center", gap: 32 },
  name: { color: color.text, fontSize: 20 },
});
