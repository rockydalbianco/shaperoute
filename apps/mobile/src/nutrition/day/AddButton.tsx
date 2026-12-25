import { Image, StyleSheet } from "react-native";

import { color, MIN_TAP_SIZE, radius } from "../../theme/tokens";
import { buttonGlass } from "../../ui/buttonGlass";
import { Tap } from "../../ui/Tap";
import { useGlassMode } from "../../ui/useGlassMode";
import { DAY_ICONS } from "./mealIcons";

/** The side of the «+», in points. */
const SIGN = 20;

type Props = {
  /** What it adds, in words: «Add food, Lunch». */
  label: string;
  onPress: () => void;
  testID: string;
};

/** The round «+» of the new «Nutrition» (TASK-694): on a meal, on the water
 * and on the weight, 44 points, grey with the edge every control keeps. The
 * page's one yellow button is the wide «Add food». */
export function AddButton({ label, onPress, testID }: Props) {
  const face = buttonGlass(useGlassMode(), "round");
  return (
    <Tap
      style={[styles.round, face]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
    >
      <Image
        source={DAY_ICONS.add}
        style={styles.sign}
        accessibilityIgnoresInvertColors
      />
    </Tap>
  );
}

const styles = StyleSheet.create({
  round: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  sign: {
    width: SIGN,
    height: SIGN,
    tintColor: color.text,
  },
});
