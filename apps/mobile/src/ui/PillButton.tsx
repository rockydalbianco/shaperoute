import { type ReactNode } from "react";
import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from "react-native";

import {
  font,
  fontWeight,
  MIN_TAP_SIZE,
  type Palette,
  paletteIn,
  radius,
  space,
  tone,
} from "../theme/tokens";
import { buttonGlass } from "./buttonGlass";
import { Tap } from "./Tap";
import { contrastOf, inkOn } from "./tint";
import { useGlassMode } from "./useGlassMode";

/**
 * The buttons of the black-and-yellow look, from the one thing to do on a
 * page to the one to think twice about.
 */
export type PillKind = "primary" | "secondary" | "neutral" | "danger";

/** What a button that cannot be pressed keeps of its light. */
export const PILL_OFF_OPACITY = 0.4;

/** What a shape needs to be found on its ground: 3:1. */
export const PILL_EDGE_CONTRAST = 3;

type PillColours = {
  /** Its ground; null where the page or the card shows through. */
  readonly fill: string | null;
  /** Its 1 pt edge. */
  readonly edge: string;
  /** Its words, and its icon. */
  readonly ink: string;
};

/**
 * The colours of a button in `palette`, the look's:
 *
 * - `primary`: the brand yellow, full, with the dark words that read on it.
 *   Where the yellow stands out of the page by itself, the dark tone, its
 *   edge is the yellow too. Where it does not, the light tone (1.5:1 on
 *   white), the dark of its words edges it, as the route's line has its
 *   dark casing there (`routeCasingOf`);
 * - `secondary`: the look's yellow as an outline, and as the words where the
 *   tone lets a section's colour be read as words (`inkOn`); the text's
 *   colour where it does not, the light tone at its brighter steps;
 * - `neutral`: the raised grey with the `borderStrong` edge every control
 *   keeps to be found in sunlight (TASK-086);
 * - `danger`: red words, the neutral edge, never a fill. On the page or on a
 *   card, where the red keeps 4.5:1; not on a raised ground.
 */
export function pillColours(kind: PillKind, palette: Palette): PillColours {
  switch (kind) {
    case "primary": {
      const found = [palette.background, palette.surface].every(
        (under) => contrastOf(palette.accent, under) >= PILL_EDGE_CONTRAST,
      );
      return {
        fill: palette.accent,
        edge: found ? palette.accent : palette.onAccent,
        ink: palette.onAccent,
      };
    }
    case "secondary": {
      const yellow = palette.section.feed;
      return { fill: null, edge: yellow, ink: inkOn(yellow, palette.text, palette) };
    }
    case "danger":
      return { fill: null, edge: palette.borderStrong, ink: palette.error };
    default:
      return {
        fill: palette.surfaceRaised,
        edge: palette.borderStrong,
        ink: palette.text,
      };
  }
}

/**
 * The look's colours in the tone the app is shown in. The buttons are the
 * look's own, so they take its yellow whatever the switch says
 * (`../theme/blackYellow`): no page shows them while it is off.
 */
const LOOK = paletteIn(tone, true);

/** The colour of a button's words, for the icon beside them. */
export function pillInk(kind: PillKind): string {
  return pillColours(kind, LOOK).ink;
}

type Props = {
  kind: PillKind;
  /** The words on it, already in the app's language. */
  label: string;
  onPress: () => void;
  /** An icon before the words, drawn in `pillInk(kind)`. */
  icon?: ReactNode;
  /** It is there and cannot be pressed: dimmed, and said so to screen readers. */
  disabled?: boolean;
  /** What pressing it does, where the words alone do not say it. */
  accessibilityHint?: string;
  /** What screen readers are told in place of the words, where the page
   * names the button more fully than its face («Save to My activities»). */
  accessibilityLabel?: string;
  /** Its place in a row: as wide as its words unless told. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * A button of the black-and-yellow look (TASK-666 part B, ADR-0485; the
 * board «I pulsanti» the user approved on 2026-12-22): a pill, as high as a
 * finger needs, with one line of words in the middle. One `primary` on a
 * page says what there is to do; `secondary` is the second useful thing;
 * everything else is `neutral`; `danger` throws something away.
 *
 * It answers the finger as every control (`Tap`). In the glass look the
 * yellow one takes the light and the short shadow and keeps its yellow, the
 * neutral one is laid glass (`buttonGlass`); the two outlined ones stay
 * flat, the page showing through them.
 */
export function PillButton({
  kind,
  label,
  onPress,
  icon,
  disabled = false,
  accessibilityHint,
  accessibilityLabel,
  style,
  testID,
}: Props) {
  const mode = useGlassMode();
  const colours = pillColours(kind, LOOK);
  const glassFace =
    kind === "primary"
      ? buttonGlass(mode, "primary")
      : kind === "neutral"
        ? buttonGlass(mode, "plain")
        : null;
  return (
    // The press of `Tap` owns the pill's own opacity, so the frame around
    // it dims the whole button, its yellow too, while it cannot be pressed.
    <View
      style={[disabled && styles.off, style]}
      testID={testID === undefined ? undefined : `${testID}-frame`}
    >
      <Tap
        style={[
          styles.pill,
          { borderColor: colours.edge },
          colours.fill !== null && { backgroundColor: colours.fill },
          glassFace,
        ]}
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        // The words say it, or the fuller name the page gives: an icon
        // beside them is not read.
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled }}
        accessibilityHint={accessibilityHint}
        testID={testID}
      >
        {icon}
        <Text
          style={[
            styles.label,
            kind === "primary" && styles.strong,
            { color: colours.ink },
          ]}
        >
          {label}
        </Text>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    // As high as its frame, where a row stretches it beside a taller one.
    flexGrow: 1,
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    paddingHorizontal: space.xl,
    // Room for a second line, where a language or a large text needs it.
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  off: {
    opacity: PILL_OFF_OPACITY,
  },
  label: {
    ...font.body,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
    flexShrink: 1,
  },
  // The one thing to do is written heavier than the rest.
  strong: {
    fontWeight: fontWeight.bold,
  },
});
