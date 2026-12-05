import { Image, StyleSheet } from "react-native";

import { t } from "../i18n";
import { color, MIN_TAP_SIZE } from "../theme/tokens";
import { RoundIconButton } from "./CloseButton";
import { Tap } from "./Tap";
import { useGlassMode } from "./useGlassMode";

/** Lucide's chevron (ISC), white and tinted here (TASK-540). */
const BACK_SIGN = require("../../assets/ui/icons/chevron-left.png");

/** The side of the chevron, in points. */
export const BACK_SIGN_SIDE = 22;

type Props = {
  onPress: () => void;
  testID?: string;
};

/**
 * The way back of a page opened over another (TASK-540, O22, the user's
 * choice of 2026-12-04): a line «‹», no word, 44 points to touch, at the
 * top left. A screen reader says «Back». What comes up from below closes
 * with `CloseButton` instead.
 *
 * On the glass (TASK-561, ADR-0441, direction B) it is a circle of glass
 * around the chevron, as the ✕ and the header's buttons: real glass where
 * the phone draws it. With «Reduce Transparency» or «Increase Contrast» the
 * bare chevron, as before.
 */
export function BackButton({ onPress, testID }: Props) {
  const mode = useGlassMode();
  if (mode === "glass") {
    return (
      <RoundIconButton
        sign={BACK_SIGN}
        label={t("Back")}
        onPress={onPress}
        testID={testID}
      />
    );
  }
  return (
    <Tap
      style={styles.back}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t("Back")}
      testID={testID}
    >
      <Image
        source={BACK_SIGN}
        style={styles.sign}
        accessibilityIgnoresInvertColors
        testID={testID && `${testID}-sign`}
      />
    </Tap>
  );
}

const styles = StyleSheet.create({
  back: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  sign: {
    width: BACK_SIGN_SIDE,
    height: BACK_SIGN_SIDE,
    tintColor: color.text,
  },
});
