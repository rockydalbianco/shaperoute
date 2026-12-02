import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { POST_THICKNESSES, type PostThickness } from "../postStyle";
import { thicknessName } from "./shareEditor";

type Props = {
  thickness: PostThickness;
  onChange: (thickness: PostThickness) => void;
};

/** How thick each choice draws its sample, in points. */
const SAMPLE: Record<PostThickness, number> = { thin: 2, medium: 4, thick: 7 };

/**
 * «Line» of the poster (TASK-529, ADR-0425): three thicknesses, each with a
 * sample of itself; «Medium» is the line the post always had.
 */
export function LinePanel({ thickness, onChange }: Props) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" testID="share-panel-line">
      {POST_THICKNESSES.map((one) => {
        const on = one === thickness;
        return (
          <Pressable
            key={one}
            style={[styles.choice, on && styles.choiceOn]}
            onPress={() => onChange(one)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            testID={`share-thickness-${one}`}
          >
            {/* The same box for each sample, so the names line up. */}
            <View style={styles.sampleBox}>
              <View style={[styles.sample, { height: SAMPLE[one] }]} />
            </View>
            <Text style={[styles.name, on && styles.nameOn]}>{thicknessName(one)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: space.sm,
  },
  choice: {
    flex: 1,
    minHeight: MIN_TAP_SIZE + space.lg,
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  choiceOn: {
    backgroundColor: color.surfaceRaised,
  },
  sampleBox: {
    height: SAMPLE.thick,
    justifyContent: "center",
  },
  sample: {
    width: 40,
    borderRadius: radius.pill,
    backgroundColor: color.text,
  },
  name: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.medium,
  },
  nameOn: {
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
});
