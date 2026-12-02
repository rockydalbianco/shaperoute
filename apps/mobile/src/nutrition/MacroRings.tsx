import { StyleSheet, Text, View } from "react-native";

import { t, tLater } from "../i18n";
import { color, font, fontWeight, radius, space } from "../theme/tokens";
import { CountUp } from "./CountUp";
import { macroShares } from "./intake";
import type { ServingNumbers } from "./recipeMath";
import { Ring } from "./Ring";

// In English; shown with t() in the app's language.
const NAMES = {
  carbs: tLater("Carbs"),
  fat: tLater("Fat"),
  protein: tLater("Protein"),
} as const;

type Kind = keyof typeof NAMES;
/** The order of the rings, as on the screens the user approved. */
const KINDS: readonly Kind[] = ["carbs", "fat", "protein"];

/** A ring's side and line, in points. */
export const MACRO_RING_SIZE = 84;
const STROKE = 9;

type Props = {
  /** What a serving holds; null for a recipe with no ingredient left. */
  numbers: ServingNumbers | null;
};

/**
 * What a serving of a recipe holds (TASK-489 part L): its calories, which
 * count up to their value, and three rings for carbohydrates, fat and
 * protein, each as far round as its share of the energy the three give.
 * The colours are the diary's bars' (`carbs`, `fat`, `protein`) and none
 * is the good one; each ring has its name and its grams under it, so the
 * colour is never the only sign. With «Reduce Motion» nothing moves
 * (Ring.tsx, CountUp.tsx). Every number is an estimate and says so.
 */
export function MacroRings({ numbers }: Props) {
  const macros = numbers?.macros ?? null;
  const shares = macros === null ? null : macroShares(macros);
  const grams =
    macros === null
      ? null
      : { carbs: macros.carbsG, fat: macros.fatG, protein: macros.proteinG };
  return (
    <View style={styles.card} testID="recipe-numbers">
      <Text style={styles.title} accessibilityRole="header">
        {t("Per serving (est.)")}
      </Text>
      <View
        style={styles.kcal}
        accessible
        accessibilityLabel={numbers === null ? "—" : `${numbers.kcal} kcal`}
      >
        <CountUp
          value={numbers?.kcal ?? null}
          style={styles.number}
          testID="recipe-kcal"
        />
        <Text style={styles.unit}>kcal</Text>
      </View>
      {grams !== null && shares !== null && (
        <View style={styles.rings}>
          {KINDS.map((kind) => (
            <View
              key={kind}
              style={styles.ring}
              accessible
              accessibilityLabel={`${t(NAMES[kind])}, ${grams[kind]} g · ${t(
                "{percent}% of the energy",
                { percent: String(shares[kind]) },
              )}`}
              testID={`recipe-macro-${kind}`}
            >
              <View>
                <Ring
                  size={MACRO_RING_SIZE}
                  stroke={STROKE}
                  share={shares[kind] / 100}
                  colour={color[kind]}
                  track={color.border}
                  testID={`recipe-macro-${kind}-ring`}
                />
                <View style={styles.inside}>
                  <Text style={styles.percent}>{`${shares[kind]}%`}</Text>
                </View>
              </View>
              <Text style={styles.name}>{t(NAMES[kind])}</Text>
              <Text style={styles.grams}>{`${grams[kind]} g`}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  title: {
    ...font.small,
    color: color.textMuted,
  },
  kcal: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.xs,
  },
  number: {
    ...font.display,
    color: color.text,
  },
  unit: {
    ...font.body,
    color: color.textMuted,
  },
  rings: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: space.sm,
    paddingTop: space.xs,
  },
  ring: {
    flex: 1,
    alignItems: "center",
    gap: space.xs,
  },
  inside: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  percent: {
    ...font.small,
    fontWeight: fontWeight.semibold,
    color: color.text,
  },
  name: {
    ...font.small,
    color: color.textMuted,
  },
  grams: {
    ...font.body,
    color: color.text,
  },
});
