import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import { color, font, fontSize, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { Hairline } from "../ui/Hairline";
import { Tap } from "../ui/Tap";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import type { LocalDay } from "./localDay";
import {
  amountIn,
  amountText,
  dayMl,
  glassesOn,
  glassText,
  shareOfTarget,
  type Water,
  waterUnit,
} from "./water";
import { WaterSheet } from "./WaterSheet";
import { addGlass, removeGlass, saveWaterChoice, useWater } from "./waterStore";

/** The little figure beside «Water», as the meals have theirs: a picture
 * only. */
const FIGURE = "💧";

/** On the button that takes a glass away: a sign, the same in every
 * language; its label says it in words. */
const LESS = "−";

/** The bar under the total: the colour of the sports on the water. */
const BAR = color.liveMap.water;

/** «1250 ml», «1250 of 2000 ml», or «—» for a day with no glass and no
 * target: an empty day is not a day of no water. */
export function waterTotalText(water: Water, day: LocalDay, units: Units): string {
  const ml = dayMl(water, day);
  if (water.target !== null) {
    return t("{done} of {target} {unit}", {
      done: amountIn(ml, units),
      target: amountIn(water.target, units),
      unit: waterUnit(units),
    });
  }
  return glassesOn(water, day) === 0 ? "—" : amountText(ml, units);
}

type Props = { day: LocalDay };

/**
 * «Water» under the meals of the diary (TASK-611): «+ 1 glass» and «−»,
 * the day's total, and a thin bar only when the user wrote a target. A tap
 * on the name opens the sheet of the glass and of the target. Nothing here
 * says how much to drink.
 */
export function WaterCard({ day }: Props) {
  const water = useWater();
  const units = useUnits();
  const [open, setOpen] = useState(false);
  const total = waterTotalText(water, day, units);
  const share = shareOfTarget(dayMl(water, day), water.target);
  const none = glassesOn(water, day) === 0;
  const title = t("Water");
  return (
    <View style={styles.card} testID="water-card">
      <Tap
        style={styles.head}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${total}`}
        testID="water-open"
      >
        <View style={styles.named}>
          <Text
            style={styles.figure}
            importantForAccessibility="no"
            accessibilityElementsHidden
          >
            {FIGURE}
          </Text>
          <Text style={styles.title}>{title}</Text>
        </View>
        <Text style={styles.total} testID="water-total">
          {`${total} ›`}
        </Text>
      </Tap>
      {share !== null && (
        <View
          style={styles.track}
          importantForAccessibility="no"
          accessibilityElementsHidden
          testID="water-bar"
        >
          <View
            style={[styles.fill, { width: `${share * 100}%` }]}
            testID="water-bar-fill"
          />
        </View>
      )}
      <Hairline />
      <View style={styles.buttons}>
        <Tap
          style={[styles.less, none && gymStyles.disabled]}
          onPress={() => removeGlass(day)}
          disabled={none}
          accessibilityRole="button"
          accessibilityLabel={t("Remove a glass")}
          accessibilityState={{ disabled: none }}
          testID="water-less"
        >
          <Text style={gymStyles.buttonText}>{LESS}</Text>
        </Tap>
        <Tap
          style={styles.more}
          onPress={() => addGlass(day, units)}
          accessibilityRole="button"
          accessibilityLabel={t("Add a glass of {size}", {
            size: glassText(water.glass, units),
          })}
          testID="water-more"
        >
          <Text style={gymStyles.buttonText}>{t("+ 1 glass")}</Text>
        </Tap>
      </View>
      <WaterSheet
        visible={open}
        glass={water.glass}
        target={water.target}
        units={units}
        onSave={(glass, target) => {
          saveWaterChoice(glass, target);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  head: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  named: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    flexShrink: 1,
  },
  figure: {
    fontSize: fontSize.body,
  },
  title: {
    ...font.cardTitle,
    color: color.text,
  },
  total: {
    ...font.small,
    color: color.textMuted,
  },
  track: {
    height: 4,
    marginBottom: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: BAR,
  },
  buttons: {
    flexDirection: "row",
    gap: space.sm,
    paddingVertical: space.sm,
  },
  less: {
    ...gymStyles.button,
    flex: 0,
    minWidth: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
  },
  more: {
    ...gymStyles.button,
  },
});
