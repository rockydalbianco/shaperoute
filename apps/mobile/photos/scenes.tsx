import type { ReactElement } from "react";
import { StyleSheet, Text, View } from "react-native";

import { BodyFigure } from "../src/figure/BodyFigure";
import type { Motion } from "../src/figure/motion";
import { MOTIONS } from "../src/pilates/motions";
import { color, tone } from "../src/theme/tokens";

/** The trial screen of TASK-676 part C (its out/TASK-676/c/schermata):
 * each figure standing still at four moments of its cycle. */
const MOMENTS = [0, 0.25, 0.5, 0.75];
/** Already approved in part P. */
const DONE = new Set(["rollUp", "sideKick", "footwork"]);

const stillAt = (motion: Motion, t: number): Motion => ({
  ...motion,
  id: `${motion.id}-${t}`,
  shown: t,
});

function Figure({ name, motion }: { name: string; motion: Motion }) {
  return (
    <View style={styles.page}>
      <Text style={styles.name}>{`${name} · ${tone.tone}`}</Text>
      {MOMENTS.map((t) => (
        <View key={t} style={styles.row}>
          <Text style={styles.moment}>{t}</Text>
          <BodyFigure pose={stillAt(motion, t)} height={165} still />
        </View>
      ))}
    </View>
  );
}

export const scenes: Readonly<Record<string, () => ReactElement>> = Object.fromEntries(
  Object.entries(MOTIONS)
    .filter(([name]) => !DONE.has(name))
    .map(([name, motion]) => [name, () => <Figure name={name} motion={motion} />]),
);

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: "center", gap: 6, padding: 16 },
  row: { alignItems: "stretch" },
  name: { color: color.text, fontSize: 17, fontWeight: "600" },
  moment: { color: color.text, fontSize: 12 },
});
