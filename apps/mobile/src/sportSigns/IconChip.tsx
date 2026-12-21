import type { ImageSourcePropType } from "react-native";
import { StyleSheet, Text } from "react-native";

import { color, font, fontSize, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { glassRaise } from "../ui/glassRaise";
import { Tap } from "../ui/Tap";
import { useGlassMode } from "../ui/useGlassMode";
import { SportIcon } from "./SportIcon";

type Props = {
  label: string;
  /** The line sign before the words (TASK-510), a white PNG. */
  source: ImageSourcePropType;
  selected: boolean;
  onPress: () => void;
  testID?: string;
  /** How tests find the sign: «gear-icon-helmet». */
  iconTestID?: string;
};

/**
 * `FilterChip` (search/FilterChip.tsx, TASK-344) with a line sign before
 * its words (TASK-510): the same outline, the route's yellow when on, the
 * sign in the words' colour. A file of its own so that the chip of the
 * search stays as it is.
 */
export function IconChip({
  label,
  source,
  selected,
  onPress,
  testID,
  iconTestID,
}: Props) {
  const mode = useGlassMode();
  return (
    <Tap
      style={[styles.chip, glassRaise(mode), selected && styles.selected]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      testID={testID}
    >
      <SportIcon
        source={source}
        size={fontSize.small}
        tint={selected ? color.onAccent : color.text}
        testID={iconTestID}
      />
      <Text style={[styles.label, selected && styles.selectedLabel]} numberOfLines={1}>
        {label}
      </Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: MIN_TAP_SIZE - space.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
  },
  selected: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  label: {
    ...font.small,
    color: color.text,
    flexShrink: 1,
  },
  selectedLabel: {
    color: color.onAccent,
  },
});
