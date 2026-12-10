import { Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { trackOf } from "./readinessColours";
import type { Feeling } from "./readinessScore";
import { feelingText } from "./readinessTexts";

/**
 * «How do you feel?» (TASK-603 part B2; the user's choice of 2026-12-09:
 * optional): five faces, one tap; tapping the chosen one again takes it
 * back. The faces are drawn with characters, not colours alone; the chosen
 * one is ringed in the feeling's colour (2026-12-10).
 */

const FACES: readonly { feeling: Feeling; face: string }[] = [
  { feeling: 1, face: "😫" },
  { feeling: 2, face: "😕" },
  { feeling: 3, face: "😐" },
  { feeling: 4, face: "🙂" },
  { feeling: 5, face: "😄" },
];

type Props = {
  feeling: Feeling | null;
  onFeeling: (feeling: Feeling | null) => void;
};

export function FeelingFaces({ feeling, onFeeling }: Props) {
  return (
    <View style={styles.box}>
      <Text style={styles.question}>{t("How do you feel?")}</Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {FACES.map((one) => {
          const chosen = one.feeling === feeling;
          return (
            <Pressable
              key={one.feeling}
              style={({ pressed }) => [
                styles.face,
                chosen && {
                  borderColor: color.readiness.feeling,
                  backgroundColor: trackOf(color.readiness.feeling),
                },
                pressed && styles.pressed,
              ]}
              onPress={() => onFeeling(chosen ? null : one.feeling)}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen }}
              accessibilityLabel={feelingText(one.feeling)}
              testID={`readiness-feeling-${one.feeling}`}
            >
              <Text style={styles.emoji}>{one.face}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
  },
  question: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.medium,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: space.sm,
  },
  face: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
  },
  pressed: {
    opacity: 0.7,
  },
  emoji: {
    fontSize: fontSize.heading,
  },
});
