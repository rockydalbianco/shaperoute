import { type ReactNode, useEffect, useMemo, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";

import { ShapeOutline } from "../game/ShapeOutline";
import { t } from "../i18n";
import { CountUp } from "../nutrition/CountUp";
import { color, fontSize, fontWeight, type Palette, space } from "../theme/tokens";
import { HeroCard } from "../ui/HeroCard";
import { HEART } from "../ui/outlines";
import { contrastOf, tintOver } from "../ui/tint";
import { useReduceMotion } from "../ui/useReduceMotion";

/** How long the pen takes over each of the three figures. */
export const EXPLORE_DRAW_MS = 1200;
/** Between the start of one figure and the next. */
export const EXPLORE_DRAW_STEP_MS = 500;
/** The side of each figure, in points. */
export const EXPLORE_FIGURE = 52;
/** The least a figure's line needs on the card, as any shape (WCAG 2.1). */
const SHAPE_CONTRAST = 3;

type Outline = readonly (readonly [number, number])[];

/** A five-pointed star, from the top point clockwise, closed. */
export const STAR: Outline = star();
/** Three humps of a wave, left to right: an open line, as a word is. */
export const WAVE: Outline = wave();

function round(value: number): number {
  return Math.round(value * 1e4) / 1e4;
}

function star(): Outline {
  const points: (readonly [number, number])[] = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 0.5 : 0.2;
    points.push([round(0.5 + r * Math.cos(angle)), round(0.5 + r * Math.sin(angle))]);
  }
  return [...points, points[0]];
}

function wave(): Outline {
  const points: (readonly [number, number])[] = [];
  for (let i = 0; i <= 36; i += 1) {
    const x = i / 36;
    points.push([round(x), round(0.5 - 0.22 * Math.sin(x * 3 * Math.PI))]);
  }
  return points;
}

const FIGURES = [
  { key: "heart", outline: HEART },
  { key: "star", outline: STAR },
  { key: "wave", outline: WAVE },
] as const;

/**
 * The yellow of the route where it keeps 3:1 on the card, else laid on a
 * line in the dark of words on yellow, as the line of a map is read on a
 * light ground. In the dark tone the yellow is enough.
 */
export function figureCasing(
  palette: Pick<Palette, "accent" | "onAccent" | "surface" | "section"> = color,
): string | null {
  const veil = tintOver(palette.section.explore, palette.surface);
  return contrastOf(palette.accent, veil) >= SHAPE_CONTRAST ? null : palette.onAccent;
}

type Props = {
  /** How many drawings the catalog has; null until it has answered. */
  count: number | null;
  /** In how many cities; null when not known. */
  cities: number | null;
  /** What to say when the catalog has not answered: «Starting within…». */
  fallback: string | null;
  testID?: string;
};

// Marks put where the numbers go, to cut the sentence around them.
const COUNT_MARK = "⁣c⁣";
const CITIES_MARK = "⁣m⁣";

/**
 * The large card at the top of «Explore» (TASK-523 part F1, ADR-0417, the
 * user's choice of 2026-12-02): the veil of the page's cyan, its name, the
 * line under it with the catalog's numbers counting up, and three figures
 * the pen draws in the route's yellow, one after the other, as runs draw
 * them. The words and numbers are the ones the page had; with «Reduce
 * Motion» the figures are whole and the numbers there at once. The figures
 * are a picture, screen readers pass them by.
 */
export function ExploreHero({
  count,
  cities,
  fallback,
  testID = "explore-hero",
}: Props) {
  const still = useReduceMotion();
  const [drawn] = useState(() => FIGURES.map(() => new Animated.Value(0)));
  useEffect(() => {
    if (still) {
      drawn.forEach((value) => value.setValue(1));
      return undefined;
    }
    const drawing = Animated.stagger(
      EXPLORE_DRAW_STEP_MS,
      drawn.map((value) =>
        Animated.timing(value, {
          toValue: 1,
          duration: EXPLORE_DRAW_MS,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ),
    );
    drawing.start();
    return () => drawing.stop();
  }, [drawn, still]);
  const casing = useMemo(() => figureCasing(), []);

  return (
    <HeroCard colour={color.section.explore} style={styles.card} testID={testID}>
      <View
        style={styles.figures}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        pointerEvents="none"
        testID={`${testID}-figures`}
      >
        {FIGURES.map((figure, i) => (
          <View key={figure.key} style={styles.figure}>
            {casing !== null && (
              <View style={StyleSheet.absoluteFill}>
                <ShapeOutline
                  outline={figure.outline}
                  size={EXPLORE_FIGURE}
                  color={casing}
                  thickness={6}
                  draw={drawn[i]}
                />
              </View>
            )}
            <ShapeOutline
              outline={figure.outline}
              size={EXPLORE_FIGURE}
              color={color.accent}
              thickness={3}
              draw={drawn[i]}
              testID={`${testID}-${figure.key}`}
            />
          </View>
        ))}
      </View>
      <Text style={styles.title} accessibilityRole="header" testID="explore-title">
        {t("Explore")}
      </Text>
      <Subtitle count={count} cities={cities} fallback={fallback} />
    </HeroCard>
  );
}

/** The sentence under the title, with `values` where the numbers go: «1
 * drawing in 1 city», «12 drawings in 1 city · the nearest first», and no
 * «the nearest first» for a single drawing (TASK-571 part D2, texts the user
 * approved on 2026-12-05). The real numbers choose it, not the ones counting. */
function sentence(
  count: number,
  cities: number | null,
  values: { count: number | string; cities: number | string },
): string {
  if (cities !== null) {
    if (count === 1 && cities === 1) {
      return t("{count} drawing in {cities} city", values);
    }
    if (cities === 1) {
      return t("{count} drawings in {cities} city · the nearest first", values);
    }
    return t("{count} drawings in {cities} cities · the nearest first", values);
  }
  return count === 1
    ? t("{count} drawing", values)
    : t("{count} drawings · the nearest first", values);
}

function Subtitle({ count, cities, fallback }: Omit<Props, "testID">) {
  if (count !== null) {
    const said = sentence(count, cities, { count, cities: cities ?? "" });
    const marked = sentence(count, cities, { count: COUNT_MARK, cities: CITIES_MARK });
    return <Counting marked={marked} said={said} numbers={{ count, cities }} />;
  }
  if (fallback !== null) {
    return (
      <Text style={styles.subtitle} testID="explore-subtitle">
        {fallback}
      </Text>
    );
  }
  return null;
}

/** The sentence with its numbers counting where the marks are. */
function Counting({
  marked,
  said,
  numbers,
}: {
  marked: string;
  said: string;
  numbers: { count: number; cities: number | null };
}) {
  const parts: ReactNode[] = marked
    .split(new RegExp(`(${COUNT_MARK}|${CITIES_MARK})`))
    .filter((part) => part !== "")
    .map((part, i) =>
      part === COUNT_MARK ? (
        <CountUp key={i} value={numbers.count} style={styles.number} />
      ) : part === CITIES_MARK ? (
        <CountUp key={i} value={numbers.cities} style={styles.number} />
      ) : (
        part
      ),
    );
  return (
    <Text style={styles.subtitle} accessibilityLabel={said} testID="explore-subtitle">
      {parts}
    </Text>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 3 * EXPLORE_FIGURE,
    justifyContent: "flex-end",
    gap: space.xs,
  },
  figures: {
    position: "absolute",
    top: space.md,
    right: space.md,
    flexDirection: "row",
    gap: space.xs,
  },
  figure: {
    width: EXPLORE_FIGURE,
    height: EXPLORE_FIGURE,
  },
  title: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
  subtitle: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  number: {
    color: color.text,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
});
