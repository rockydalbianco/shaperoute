import { Image, type ImageSourcePropType, StyleSheet, Text } from "react-native";

import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { buttonGlass } from "../ui/buttonGlass";
import { Tap } from "../ui/Tap";
import { useGlassMode } from "../ui/useGlassMode";

type Props = {
  /** The word on it, already in the app's language. */
  label: string;
  /** A line sign of `assets/ui/`, beside the word. */
  icon: ImageSourcePropType;
  onPress: () => void;
  testID?: string;
};

/**
 * The big button that marks a place with one tap (TASK-693 part A2, for
 * TASK-687 too): yellow, large enough for wet fingers and a moving boat,
 * found at a glance over the map. What it marks, its word and its sign are
 * of who uses it: nothing here knows of a sport. With large text it grows,
 * and its word goes on more lines.
 */
export function MarkButton({ label, icon, onPress, testID }: Props) {
  const mode = useGlassMode();
  return (
    <Tap
      style={[styles.button, buttonGlass(mode, "primary")]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
    >
      <Image
        source={icon}
        style={styles.icon}
        tintColor={color.onAccent}
        accessible={false}
      />
      <Text style={styles.label}>{label}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TAP_SIZE + space.xl + space.xs,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    // Dark, so that the yellow is found on a light map too.
    borderWidth: 1,
    borderColor: color.onAccent,
    backgroundColor: color.accent,
  },
  icon: {
    width: space.xxl,
    height: space.xxl,
  },
  label: {
    flexShrink: 1,
    color: color.onAccent,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
});
