import {
  Image,
  type ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { selectionFeel } from "../haptics/haptics";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  type Palette,
  radius,
  space,
} from "../theme/tokens";
import { ICON_SQUARE, IconSquare } from "../ui/IconSquare";
import { contrastOf, tintOver } from "../ui/tint";

/** What «Draw» can draw, and «Freehand», which opens the map to draw on. */
export type KindCard = "freehand" | "shape" | "word" | "image";

/** The line signs of the cards: Lucide, as the bar's (`assets/ui/icons/`). */
const KIND_ICONS: Record<KindCard, ImageSourcePropType> = {
  freehand: require("../../assets/ui/icons/pencil.png"),
  shape: require("../../assets/ui/icons/heart.png"),
  word: require("../../assets/ui/icons/type.png"),
  image: require("../../assets/ui/icons/images.png"),
};

/** The side of a card's icon, in points. */
const KIND_ICON = 20;
/** How tall a card is at least: its square over its name. */
const KIND_HEIGHT = MIN_TAP_SIZE * 2;

/** The colour of a sign on a square filled with `colour`: the darker or
 * lighter of the page's text and background, whichever stands out more. */
export function inkOnFilled(
  colour: string,
  palette: Pick<Palette, "background" | "text"> = color,
): string {
  return contrastOf(palette.background, colour) >= contrastOf(palette.text, colour)
    ? palette.background
    : palette.text;
}

type Props<T extends string> = {
  /** The choices with their names in the app's language, in order. */
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/**
 * «WHAT YOU DRAW» as cards, two to a row (TASK-523 part D, ADR-0417; the
 * user's choice of 2026-12-02), in place of the pill switch: each with its
 * square in the colour of «Draw» over its name, in the middle as a shape's
 * tile below, so a name on two lines («A mano libera») stays centred
 * (TASK-508). The one chosen has the
 * colour's border and its square filled. As the pills of `Segmented`, each
 * is a button read with its name and said selected; no label of its own,
 * since the word's field below is called «Word» already.
 */
export function DrawKinds<T extends string>({ options, value, onChange }: Props<T>) {
  const draw = color.section.draw;
  return (
    <View style={styles.grid} testID="draw-kinds">
      {options.map((option) => {
        const selected = option.value === value;
        const ink = selected ? inkOnFilled(draw) : draw;
        const sign = (
          <Image
            source={KIND_ICONS[option.value as KindCard]}
            style={[styles.icon, { tintColor: ink }]}
            resizeMode="contain"
          />
        );
        return (
          <Pressable
            key={option.value}
            style={({ pressed }) => [
              styles.card,
              selected && styles.selected,
              pressed && styles.pressed,
            ]}
            onPress={() => {
              selectionFeel();
              onChange(option.value);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            testID={`draw-kind-${option.value}`}
          >
            {selected ? (
              <View
                style={[styles.filled, { backgroundColor: draw }]}
                importantForAccessibility="no-hide-descendants"
                accessibilityElementsHidden
                testID={`draw-kind-${option.value}-filled`}
              >
                {sign}
              </View>
            ) : (
              <IconSquare colour={draw}>{sign}</IconSquare>
            )}
            <Text style={styles.name} numberOfLines={2}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  card: {
    flexBasis: "45%",
    flexGrow: 1,
    minHeight: KIND_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    padding: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  selected: {
    borderWidth: 2,
    borderColor: color.section.draw,
    backgroundColor: tintOver(color.section.draw, color.surface),
  },
  pressed: {
    opacity: 0.85,
  },
  filled: {
    width: ICON_SQUARE,
    height: ICON_SQUARE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
  },
  icon: {
    width: KIND_ICON,
    height: KIND_ICON,
  },
  name: {
    alignSelf: "stretch",
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
