import { Image, StyleSheet } from "react-native";

import { color } from "../../theme/tokens";

/** Lucide's chevron (ISC), the back button's, turned. */
const SIGN = require("../../../assets/ui/icons/chevron-left.png");

const TURNS = { left: "0deg", up: "90deg", right: "180deg", down: "-90deg" } as const;

type Props = {
  way: keyof typeof TURNS;
  /** Its side, in points. */
  size: number;
  colour?: string;
};

/** «‹» any way round (TASK-694): the days before and after, a page that
 * opens, a list that opens under its name. A picture only: what it stands
 * on says what it does. */
export function Chevron({ way, size, colour = color.textMuted }: Props) {
  return (
    <Image
      source={SIGN}
      style={[
        styles.sign,
        {
          width: size,
          height: size,
          tintColor: colour,
          transform: [{ rotate: TURNS[way] }],
        },
      ]}
      accessibilityIgnoresInvertColors
      importantForAccessibility="no"
      accessibilityElementsHidden
    />
  );
}

const styles = StyleSheet.create({
  sign: {
    resizeMode: "contain",
  },
});
