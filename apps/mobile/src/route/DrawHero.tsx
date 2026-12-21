import type { Activity, OutlinePoint, Shape } from "@shaperoute/shared-types";
import { useEffect, useMemo, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { shapeName as shapeTitle } from "../i18n/shapeNames";
import { profileOf } from "../sports";
import { color, font, fontWeight, space } from "../theme/tokens";
import { distanceLabel } from "../units/format";
import { useUnits } from "../units/useUnits";
import { HeroCard } from "../ui/HeroCard";
import { HEART } from "../ui/outlines";
import { useReduceMotion } from "../ui/useReduceMotion";
import { segmentsOf } from "./ImagePreview";
import type { ChoiceKind } from "./problems";
import { shapeScale } from "./shapeScale";
import { sizeLabel } from "./ShapePreview";
import { shapeName } from "./shapeWords";
import { shapeOfSport } from "./sportDraw";
import type { ImageState } from "./useImageOutline";

/** How long the pen takes to go round the drawing, once. */
export const HERO_DRAW_MS = 1400;
/** The side of the square the drawing is in, and its line, in points. */
export const HERO_DRAWING = 132;
const HERO_LINE = 3;

/**
 * The choice «Draw» shows (TASK-191, TASK-323, TASK-414): a word or a
 * picture chosen for another sport waits while this one takes none, and a
 * shape the sport does not draw is none. As `RouteChoice` shows it.
 */
export function shownKindOf(kind: ChoiceKind, activity: Activity): ChoiceKind {
  const { noWords = false, noImages = false } = profileOf(activity);
  return (noWords && kind === "word") || (noImages && kind === "image")
    ? "shape"
    : kind;
}

/**
 * Lines of any frame fitted into the square [0, 1], y down, proportions
 * kept and centred; `upward` turns a frame whose y goes up.
 */
export function fitLines(
  lines: readonly (readonly (readonly [number, number])[])[],
  upward = false,
): OutlinePoint[][] {
  const points = lines.flat();
  if (points.length === 0) {
    return [];
  }
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => (upward ? -y : y));
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)];
  const side = Math.max(maxX - minX, maxY - minY, 1e-9);
  const left = minX - (side - (maxX - minX)) / 2;
  const top = minY - (side - (maxY - minY)) / 2;
  return lines.map((line) =>
    line.map(([x, y]): OutlinePoint => [
      (x - left) / side,
      ((upward ? -y : y) - top) / side,
    ]),
  );
}

/** What the card draws and writes: from the choice, or the heart. */
type Drawn = {
  /** Changes when the drawing does: the pen draws it again. */
  key: string;
  lines: OutlinePoint[][];
  /** The word, written big in place of a drawing. */
  word?: string;
  title?: string;
  facts?: string;
  /** For a screen reader; none: a picture it passes by. */
  label?: string;
};

function drawnOf(
  kind: ChoiceKind,
  shape: Shape | null,
  wordText: string,
  image: ImageState,
  distanceM: number | null,
  units: ReturnType<typeof useUnits>,
): Drawn {
  const distance = distanceM === null ? undefined : distanceLabel(distanceM, units);
  if (kind === "shape" && shape !== null) {
    const scale = shapeScale(shape, distanceM ?? 1000);
    const size =
      distanceM === null ? undefined : sizeLabel(scale.widthM, scale.heightM, units);
    return {
      key: `shape:${shape}`,
      lines: scale.lines,
      title: shapeTitle(shape),
      facts: size === undefined ? undefined : `≈ ${size}`,
      label:
        size === undefined
          ? undefined
          : t("{name}, about {size} on the map", { name: shapeName(shape), size }),
    };
  }
  const word = wordText.trim().toUpperCase();
  if (kind === "word" && word.length > 0) {
    return { key: `word:${word}`, lines: [], word, facts: distance };
  }
  if (kind === "image" && image.status === "traced") {
    const { points, strokes = [] } = image.outline;
    return {
      key: `image:${points.length}:${points[0]?.join(",")}:${strokes.length}`,
      lines: fitLines([points, ...strokes], true),
      facts: distance,
    };
  }
  return { key: "heart", lines: fitLines([HEART]) };
}

type Props = {
  kind: ChoiceKind;
  activity: Activity;
  shape: Shape | null;
  wordText: string;
  image: ImageState;
  distanceM: number | null;
};

/**
 * The large card at the top of «Draw» (TASK-523 part D, ADR-0417; the
 * user's choice of 2026-12-02): what is chosen, drawn by the pen in the
 * colour of «Draw» as a run draws it, with how big it comes out — a shape
 * of the catalogue, the outline of a picture, a word in its letters (the
 * phone has no geometry of the letters). Drawn again when the choice
 * changes, not when only the distance does. Nothing chosen yet: the heart,
 * as on «Sign up». No yellow route and no score: there is no route yet. With
 * «Reduce Motion» the drawing is whole at once.
 */
export function DrawHero({ kind, activity, shape, wordText, image, distanceM }: Props) {
  const units = useUnits();
  const shown = shownKindOf(kind, activity);
  const drawn = drawnOf(
    shown,
    shapeOfSport(shape, activity),
    wordText,
    image,
    distanceM,
    units,
  );
  const still = useReduceMotion();
  const [pen] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) {
      pen.setValue(1);
      return undefined;
    }
    pen.setValue(0);
    const drawing = Animated.timing(pen, {
      toValue: 1,
      duration: HERO_DRAW_MS,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });
    drawing.start();
    return () => drawing.stop();
  }, [drawn.key, pen, still]);
  const inner = HERO_DRAWING - 2 * space.md;
  const segments = useMemo(
    () => drawn.lines.flatMap((line) => segmentsOf(line, inner, inner, HERO_LINE)),
    // The lines change only with the key; the distance does not move them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [drawn.key, inner],
  );
  const count = segments.length;
  const hasWords = drawn.title !== undefined || drawn.facts !== undefined;
  return (
    <HeroCard colour={color.section.draw} style={styles.card} testID="draw-hero">
      <View
        style={[styles.row, !hasWords && styles.alone]}
        accessible={drawn.label !== undefined}
        accessibilityRole={drawn.label !== undefined ? "image" : undefined}
        accessibilityLabel={drawn.label}
        importantForAccessibility={
          drawn.label !== undefined ? "yes" : "no-hide-descendants"
        }
        accessibilityElementsHidden={drawn.label === undefined}
      >
        <View style={styles.drawing} testID="draw-hero-drawing">
          {/* Two streets, so the square reads as a piece of map. */}
          <View style={[styles.street, styles.streetAcross]} />
          <View style={[styles.street, styles.streetDown]} />
          {drawn.word !== undefined ? (
            <Text
              style={styles.word}
              numberOfLines={1}
              adjustsFontSizeToFit
              testID="draw-hero-word"
            >
              {drawn.word}
            </Text>
          ) : (
            <View style={styles.lines}>
              {segments.map((segment, index) => (
                <Animated.View
                  key={index}
                  style={[
                    styles.side,
                    {
                      left: segment.left,
                      top: segment.top,
                      width: segment.length,
                      transform: [{ rotate: `${segment.angle}rad` }],
                      opacity: pen.interpolate({
                        inputRange: [index / count, (index + 1) / count],
                        outputRange: [0, 1],
                        extrapolate: "clamp",
                      }),
                    },
                  ]}
                  testID="draw-hero-side"
                />
              ))}
            </View>
          )}
        </View>
        {hasWords && (
          <View style={styles.facts}>
            {drawn.title !== undefined && (
              <Text style={styles.title} numberOfLines={2}>
                {drawn.title}
              </Text>
            )}
            {drawn.facts !== undefined && (
              <Text style={styles.size} testID="draw-hero-facts">
                {drawn.facts}
              </Text>
            )}
          </View>
        )}
      </View>
    </HeroCard>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space.lg,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
  },
  alone: {
    justifyContent: "center",
  },
  drawing: {
    width: HERO_DRAWING,
    height: HERO_DRAWING,
    alignItems: "center",
    justifyContent: "center",
  },
  street: {
    position: "absolute",
    backgroundColor: color.border,
  },
  streetAcross: {
    left: 0,
    right: 0,
    top: "38%",
    height: 1,
  },
  streetDown: {
    top: 0,
    bottom: 0,
    left: "62%",
    width: 1,
  },
  lines: {
    position: "absolute",
    left: space.md,
    top: space.md,
    right: space.md,
    bottom: space.md,
  },
  side: {
    position: "absolute",
    height: HERO_LINE,
    borderRadius: HERO_LINE / 2,
    backgroundColor: color.section.draw,
  },
  word: {
    ...font.title,
    paddingHorizontal: space.sm,
    color: color.section.draw,
    fontWeight: fontWeight.bold,
  },
  facts: {
    flex: 1,
    gap: space.xs,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  size: {
    ...font.body,
    color: color.textMuted,
  },
});
