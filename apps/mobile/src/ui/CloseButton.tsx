import { Image, type ImageSourcePropType, StyleSheet } from "react-native";

import { t } from "../i18n";
import { color, MIN_TAP_SIZE, radius } from "../theme/tokens";
import { Tap } from "./Tap";

/** Lucide's line signs (ISC), white and tinted here (TASK-540). */
const CLOSE_SIGN = require("../../assets/ui/icons/x.png");
export const PLAY_SIGN = require("../../assets/ui/icons/play.png");
export const PAUSE_SIGN = require("../../assets/ui/icons/pause.png");

/** The side of a line sign inside a round button, in points. */
export const ROUND_SIGN = 22;

type RoundProps = {
  /** The line sign: one of `assets/ui/icons/`. */
  sign: ImageSourcePropType;
  /** What a screen reader says: the action, not the drawing. */
  label: string;
  onPress: () => void;
  testID?: string;
};

/**
 * A round button with a line sign (TASK-540, O22): 44 points, the raised
 * surface, the sign in the text colour. The ✕ of a sheet and the play and
 * pause of a timer are this, so they are the same size everywhere.
 */
export function RoundIconButton({ sign, label, onPress, testID }: RoundProps) {
  return (
    <Tap
      style={styles.round}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
    >
      <Image
        source={sign}
        style={styles.sign}
        accessibilityIgnoresInvertColors
        testID={testID && `${testID}-sign`}
      />
    </Tap>
  );
}

type Props = {
  onPress: () => void;
  testID?: string;
};

/**
 * The «✕» of what comes up from below (TASK-540, O22, the user's choice of
 * 2026-12-04): a sheet or a page that slides up closes with this, a page
 * opened over another goes back with `BackButton`.
 */
export function CloseButton({ onPress, testID }: Props) {
  return (
    <RoundIconButton
      sign={CLOSE_SIGN}
      label={t("Close")}
      onPress={onPress}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  round: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  sign: {
    width: ROUND_SIGN,
    height: ROUND_SIGN,
    tintColor: color.text,
  },
});
