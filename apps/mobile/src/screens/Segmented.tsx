import { useLayoutEffect, useRef, useState } from "react";
import {
  Animated,
  type LayoutChangeEvent,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";

import { BLACK_YELLOW_ON } from "../theme/blackYellow";
import {
  color,
  fontWeight,
  glass,
  type GlassColors,
  MIN_TAP_SIZE,
  type Palette,
  radius,
  space,
} from "../theme/tokens";
import { fadeTo, springTo } from "../ui/motion";
import { contrastOf } from "../ui/tint";
import { type GlassMode, useGlassMode } from "../ui/useGlassMode";
import { useReduceMotion } from "../ui/useReduceMotion";

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** The track: on the screen's background it wants a surface to show. */
  style?: StyleProp<ViewStyle>;
  /** Every label on one line, smaller when it does not fit (TASK-508): for
   * a track of many choices, where one label on two lines among the others
   * on one reads as a mistake. Left out, a long label takes two lines. */
  oneLine?: boolean;
  /** The entries open the pages of a section, they are not a choice in a
   * form (TASK-666 part G2, ADR-0485, the user's choice 9): in the
   * black-and-yellow look the one on screen is the yellow pill with dark
   * words, as the selector of «Profile». Left out, or with the look off,
   * the track is as every other. */
  pageTabs?: boolean;
};

/** How small a label on one line may get before it is cut. */
export const ONE_LINE_MIN_SCALE = 0.7;

/** Where the choice `index` of `count` begins in a track `width` wide. */
export function segmentX(index: number, count: number, width: number): number {
  return space.xs + index * (segmentWidth(count, width) + space.xs);
}

/** How wide one choice is in a track `width` wide: they share it. */
export function segmentWidth(count: number, width: number): number {
  const n = Math.max(count, 1);
  return (width - 2 * space.xs - (n - 1) * space.xs) / n;
}

/** A line drawn inside the edge, so it never moves what the track holds. */
function edge(of: string) {
  return {
    inset: true,
    offsetX: 0,
    offsetY: 0,
    blurRadius: 0,
    spreadDistance: 1,
    color: of,
  };
}

/**
 * The track of the choices in `mode` (TASK-469 A3, ADR-0383): a capsule of
 * glass laid in the page, not floating: the veiled background with its rim
 * and the light on top, no shadow cast. With «Reduce Transparency» the
 * background as before, opaque, with a thin edge; with «Increase Contrast»
 * the edge is `borderStrong`. A caller's own background still wins.
 */
export function segmentTrackFace(
  mode: GlassMode,
  colors: GlassColors = glass,
  palette: Palette = color,
): ViewStyle {
  if (mode === "glass") {
    return {
      backgroundColor: colors.fill,
      boxShadow: [
        edge(colors.rim),
        { inset: true, offsetX: 0, offsetY: 1, blurRadius: 0, color: colors.rimTop },
      ],
    };
  }
  return {
    backgroundColor: palette.background,
    boxShadow: [edge(mode === "contrast" ? palette.borderStrong : palette.border)],
  };
}

/**
 * The pill under the choice in `mode`: a lighter surface edged in
 * `borderStrong` (found in sunlight, TASK-086), never yellow. On the glass
 * it stands out of the track: a line of light on top and a short shadow.
 * Opaque modes keep it flat.
 */
export function segmentPillFace(
  mode: GlassMode,
  colors: GlassColors = glass,
  palette: Palette = color,
): ViewStyle {
  const flat: ViewStyle = {
    backgroundColor: palette.surfaceRaised,
    borderWidth: 1,
    borderColor: palette.borderStrong,
  };
  if (mode !== "glass") {
    return flat;
  }
  return {
    ...flat,
    boxShadow: [
      { offsetX: 0, offsetY: 2, blurRadius: 6, color: colors.shadow },
      { inset: true, offsetX: 0, offsetY: 1, blurRadius: 0, color: colors.rimTop },
    ],
  };
}

/** How much the yellow must stand out from the ground to be its own edge:
 * the rule of the kit's yellow pill (`PILL_EDGE_CONTRAST` of
 * `ui/PillButton`, which this file cannot import: its glass comes from
 * here). `SegmentedPageTabs.test.tsx` holds the two together. */
export const PAGE_PILL_EDGE_CONTRAST = 3;

/**
 * The pill under the entry on screen of a track of pages, in the
 * black-and-yellow look (TASK-666 part G2, ADR-0485): the yellow of the
 * kit's yellow pill. Where the yellow does not stand out from the page, in
 * the light tone, a dark edge draws it. On the glass it stands out of the
 * track as the other pill does.
 */
export function segmentPagePillFace(
  mode: GlassMode,
  colors: GlassColors = glass,
  palette: Palette = color,
): ViewStyle {
  const found = [palette.background, palette.surface].every(
    (under) => contrastOf(palette.accent, under) >= PAGE_PILL_EDGE_CONTRAST,
  );
  return {
    ...segmentPillFace(mode, colors, palette),
    backgroundColor: palette.accent,
    borderColor: found ? palette.accent : palette.onAccent,
  };
}

/**
 * How much of the entry `index` the pill covers while it is at `x`: all of
 * it when it stands under it, none of it one entry away. Null for a track
 * too narrow to hold its entries.
 */
export function segmentCoverRange(index: number, count: number, width: number) {
  const step = segmentWidth(count, width) + space.xs;
  if (!(step > 0)) {
    return null;
  }
  const under = segmentX(index, count, width);
  return {
    inputRange: [under - step, under, under + step],
    outputRange: [0, 1, 0],
    extrapolate: "clamp" as const,
  };
}

/**
 * One choice out of a few, side by side: the start (TASK-054), shape or word
 * (TASK-057). Touching the chosen one again still calls `onChange`: "My
 * position" asks the GPS again with it.
 *
 * The choice is a pill that slides to the new one on the spring `glide`
 * (TASK-469 A2, ADR-0383, the look «Capsula»): it never passes its mark,
 * and a touch while it travels sends it on from where it is. With «Reduce
 * Motion» it fades in where it goes. Until the track has been measured the
 * chosen one wears the pill itself, so there is never a frame without it.
 * The track is glass and the pill stands out of it (A3): `segmentTrackFace`,
 * `segmentPillFace`, which follow «Reduce Transparency» and «Increase
 * Contrast».
 *
 * A track of pages (`pageTabs`) in the black-and-yellow look has a yellow
 * pill, `segmentPagePillFace`, and the words over it are dark: each entry
 * is written twice, in the text's colour and in the yellow's ink, and the
 * two cross as the pill passes, so the words are readable all the way.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  style,
  oneLine = false,
  pageTabs = false,
}: Props<T>) {
  const still = useReduceMotion();
  const mode = useGlassMode();
  // Read while it draws, as every page of the look does.
  const yellow = pageTabs && BLACK_YELLOW_ON;
  const pillFace = yellow ? segmentPagePillFace(mode) : segmentPillFace(mode);
  const [width, setWidth] = useState(0);
  const count = options.length;
  const index = Math.max(
    options.findIndex((option) => option.value === value),
    0,
  );
  const [x] = useState(() => new Animated.Value(0));
  const [shown] = useState(() => new Animated.Value(1));
  // Where the pill stands or goes, in points; null until it is placed.
  const placed = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (width <= 0) {
      return;
    }
    const to = segmentX(index, count, width);
    if (placed.current === null) {
      // The first place, or a track that changed width: no travel.
      x.setValue(to);
      placed.current = to;
      return;
    }
    if (placed.current === to) {
      return;
    }
    placed.current = to;
    if (still) {
      x.setValue(to);
      shown.setValue(0);
      fadeTo(shown, 1).start();
      return;
    }
    springTo(x, to, "glide").start();
  }, [index, count, width, still, x, shown]);

  function measured(event: LayoutChangeEvent) {
    const next = event.nativeEvent.layout.width;
    if (next !== width) {
      placed.current = null;
      setWidth(next);
    }
  }

  const sliding = width > 0;
  return (
    <View
      testID="segmented"
      style={[styles.modes, segmentTrackFace(mode), style]}
      onLayout={measured}
    >
      {sliding && (
        <Animated.View
          testID="segment-pill"
          pointerEvents="none"
          style={[
            styles.pill,
            pillFace,
            {
              width: segmentWidth(count, width),
              opacity: shown,
              transform: [{ translateX: x }],
            },
          ]}
        />
      )}
      {options.map((option, at) => {
        const selected = option.value === value;
        if (yellow) {
          const range = sliding ? segmentCoverRange(at, count, width) : null;
          return (
            <Pressable
              key={option.value}
              style={[styles.mode, selected && !sliding && pillFace]}
              onPress={() => onChange(option.value)}
              accessibilityRole="button"
              // Written twice below: said once.
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
            >
              <PageLabel
                label={option.label}
                selected={selected}
                oneLine={oneLine}
                // Under the pill as far as it covers the entry, and as far
                // as it is there («Reduce Motion» fades it in).
                covered={
                  range === null
                    ? selected
                      ? 1
                      : 0
                    : Animated.multiply(x.interpolate(range), shown)
                }
                testID={`segment-ink-${option.value}`}
              />
            </Pressable>
          );
        }
        return (
          <Pressable
            key={option.value}
            style={[styles.mode, selected && !sliding && pillFace]}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <Text
              style={[
                styles.modeText,
                selected && styles.modeTextSelected,
                oneLine && styles.modeTextOneLine,
              ]}
              {...(oneLine && ONE_LINE)}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type PageLabelProps = {
  label: string;
  selected: boolean;
  oneLine: boolean;
  /** How much of the entry the yellow pill covers, 0 to 1. */
  covered: number | Animated.AnimatedInterpolation<number | string>;
  testID: string;
};

/**
 * The words of an entry of a track of pages, in the black-and-yellow look:
 * in the text's colour on the track and in the yellow's ink on the pill,
 * one over the other, each as visible as the ground it is read on. The
 * second is the same words again: screen readers are not told it.
 */
function PageLabel({ label, selected, oneLine, covered, testID }: PageLabelProps) {
  const words = [
    styles.modeText,
    selected && styles.modeTextSelected,
    oneLine && styles.modeTextOneLine,
  ];
  const bare =
    typeof covered === "number"
      ? 1 - covered
      : covered.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  return (
    <View style={oneLine && styles.pageLabelOneLine}>
      <Animated.Text
        style={[words, { opacity: bare }]}
        {...(oneLine && ONE_LINE)}
        testID={`${testID}-bare`}
      >
        {label}
      </Animated.Text>
      <Animated.Text
        style={[words, styles.pageInk, { opacity: covered }]}
        {...(oneLine && ONE_LINE)}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        testID={testID}
      >
        {label}
      </Animated.Text>
    </View>
  );
}

/** One line, as wide as its choice, smaller when the words do not fit. */
const ONE_LINE = {
  numberOfLines: 1,
  adjustsFontSizeToFit: true,
  minimumFontScale: ONE_LINE_MIN_SCALE,
} as const;

const styles = StyleSheet.create({
  modes: {
    flexDirection: "row",
    padding: space.xs,
    gap: space.xs,
    borderRadius: radius.pill,
  },
  mode: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
  },
  // The pill under the choice, as tall as the track's choices; it slides
  // under the words, which stay on top and readable while it travels.
  pill: {
    position: "absolute",
    top: space.xs,
    bottom: space.xs,
    left: 0,
    borderRadius: radius.pill,
  },
  // On two lines when a label does not fit (TASK-340), unless the track
  // asks for one line (TASK-508: «A mano libera» among four).
  // The choices not taken in the text's colour, lighter (TASK-361: in
  // `textMuted` they read as switched off); the one taken is told by its
  // surface, its border and a bolder weight.
  modeText: {
    textAlign: "center",
    color: color.text,
    fontWeight: fontWeight.medium,
  },
  modeTextSelected: {
    fontWeight: fontWeight.bold,
  },
  // As wide as its choice, so the words get smaller against that width
  // and never touch the pill's edge.
  modeTextOneLine: {
    alignSelf: "stretch",
    paddingHorizontal: space.xs,
  },
  // The two writings of an entry of a track of pages, as wide as its
  // choice where the track asks for one line.
  pageLabelOneLine: {
    alignSelf: "stretch",
  },
  // The words in the yellow's ink, exactly over the others.
  pageInk: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    color: color.onAccent,
  },
});
