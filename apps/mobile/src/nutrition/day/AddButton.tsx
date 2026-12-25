import { Image, StyleSheet } from "react-native";

import { color, MIN_TAP_SIZE, radius } from "../../theme/tokens";
import { buttonGlass } from "../../ui/buttonGlass";
import { Tap } from "../../ui/Tap";
import { inkOn, tintOver } from "../../ui/tint";
import { useGlassMode } from "../../ui/useGlassMode";
import { DAY_ICONS } from "./mealIcons";

/** The side of the «+», in points. */
const SIGN = 20;

type Props = {
  /** What it adds, in words: «Add food, Lunch»; once added, what it takes
   * away: «Remove Pasta, cooked». */
  label: string;
  onPress: () => void;
  /** What it adds is there: a «✓» on the green of the food. */
  added?: boolean;
  testID: string;
};

/** The round «+» of the new «Nutrition» (TASK-694): on a meal, on the water
 * and on the weight, 44 points, grey with the edge every control keeps. The
 * page's one yellow button is the wide «Add food». Beside a food of «Add
 * food» it becomes a «✓» once the food is in the meal (rule 12). */
export function AddButton({ label, onPress, added = false, testID }: Props) {
  const face = buttonGlass(useGlassMode(), "round");
  return (
    <Tap
      style={[styles.round, face, added && styles.added]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
    >
      <Image
        source={added ? DAY_ICONS.added : DAY_ICONS.add}
        style={[styles.sign, added && styles.addedSign]}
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
  added: {
    borderColor: color.food,
    backgroundColor: tintOver(color.food, color.surface),
  },
  sign: {
    width: SIGN,
    height: SIGN,
    tintColor: color.text,
  },
  addedSign: {
    tintColor: inkOn(color.food, color.text),
  },
});
