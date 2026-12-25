import { StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { t } from "../../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { tintOver } from "../../ui/tint";
import { intakeOf } from "../intake";
import { type LocalDay, weekdayOf, weekOf } from "../localDay";
import { kcalLabel } from "../MealCard";
import { weekdayName } from "../PlanView";
import { clampShare, Ring } from "../Ring";
import { useDaysEnergy } from "../useDayEnergy";
import { useNutrition } from "../useNutrition";
import { wordDay } from "../weightParts";
import { DAY_YELLOW_INK } from "./dayLook";
import { targetOn } from "./dayTarget";

/** The ring of a day and its line, in points. */
const RING = 40;
const STROKE = 4;

/** The ring on a page `width` wide: on a narrow phone it is smaller, so that
 * two of them do not touch. */
export function dayRing(width: number): number {
  const place = Math.floor((width - 2 * space.lg) / 7);
  return Math.min(RING, place - space.xs - 2);
}

/** «Today» stands over its ring where the word fits a seventh of the page
 * («Oggi», «Heute»); in French it is as long as two days, and the day keeps
 * its own name. */
const TODAY_FITS = 6;

/**
 * How far round the ring of a day goes, 0 to 1: what was eaten of the
 * user's own target; with none, of what the body used (an estimate). Empty
 * for a day with nothing written, and never more than whole: a day over the
 * target is a full ring, not a mark against it.
 */
export function dayShare(
  eatenKcal: number | null,
  targetKcal: number | null,
  usedKcal: number | null,
): number {
  const whole = targetKcal ?? usedKcal;
  return eatenKcal === null || whole === null || whole <= 0
    ? 0
    : clampShare(eatenKcal / whole);
}

/** «Mon»; «Today» on today, where it fits. */
function nameOf(day: LocalDay, today: LocalDay): string {
  const word = t("Today");
  return day === today && word.length <= TODAY_FITS
    ? word
    : weekdayName(weekdayOf(day));
}

type Props = {
  /** The day the diary is on: its week is shown, and it is marked. */
  day: LocalDay;
  today: LocalDay;
  now: Date;
  onDay: (day: LocalDay) => void;
};

/**
 * The week over the new «Diary» (TASK-694, rule 1): Monday to Sunday, a day
 * to a green ring, and a touch takes the diary to that day. The ring is
 * never of another colour, however much was eaten: it says how much is
 * written, not how well it went. The days after today cannot be opened.
 *
 * It does not ask for the pages of activities it misses: the week at the
 * foot of the page does (`WeekStrip.tsx`), and two readers would ask twice.
 */
export function WeekDays({ day, today, now, onDay }: Props) {
  const nutrition = useNutrition();
  const ring = dayRing(useWindowDimensions().width);
  const week = weekOf(day);
  const energies = useDaysEnergy(week, now, false);
  return (
    <View style={styles.week} testID="diary-days">
      {week.map((each, index) => {
        const later = each > today;
        const chosen = each === day;
        const eaten = intakeOf(nutrition.mealsOn(each))?.kcal ?? null;
        const used = later ? null : (energies[index].used?.used ?? null);
        const target = targetOn(each, energies[index], nutrition.settings).kcal;
        const share = later ? 0 : dayShare(eaten, target, used);
        const words = wordDay(each, today);
        const said = later
          ? words
          : [
              each === today ? `${t("Today")}, ${words}` : words,
              `${t("Eaten")} ${eaten === null ? "—" : kcalLabel(eaten)}`,
              target === null
                ? `${t("Used (est.)")} ${used === null ? "—" : kcalLabel(used)}`
                : `${t("My daily target")} ${kcalLabel(target)}`,
            ].join(", ");
        return (
          <Tap
            key={each}
            style={[styles.day, chosen && styles.chosen, later && styles.later]}
            onPress={() => onDay(each)}
            disabled={later}
            accessibilityRole="button"
            accessibilityLabel={said}
            accessibilityState={{ disabled: later, selected: chosen }}
            testID={`diary-days-${each}`}
          >
            <Text
              style={[
                styles.name,
                each === today && styles.today,
                chosen && styles.chosenName,
              ]}
              // Seven of them share the page: a large text grows as far as
              // its place, and the day in words is over the week.
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.5}
            >
              {nameOf(each, today)}
            </Text>
            <View>
              <Ring
                size={ring}
                stroke={STROKE}
                share={share}
                colour={color.food}
                track={color.border}
                testID={`diary-days-${each}-ring`}
              />
              <View
                style={[StyleSheet.absoluteFill, styles.middle]}
                pointerEvents="none"
              >
                <Text
                  style={styles.number}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.5}
                >
                  {Number(each.slice(8))}
                </Text>
              </View>
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  week: {
    flexDirection: "row",
  },
  day: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    gap: space.xs,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
  },
  // The veil of the yellow, and the name heavier and in its colour: not the
  // colour alone.
  chosen: {
    backgroundColor: tintOver(color.accent, color.background),
  },
  later: {
    opacity: 0.4,
  },
  name: {
    maxWidth: "100%",
    paddingHorizontal: space.xs / 2,
    fontSize: fontSize.detail,
    color: color.textMuted,
  },
  today: {
    fontWeight: fontWeight.semibold,
    color: color.text,
  },
  chosenName: {
    fontWeight: fontWeight.bold,
    color: DAY_YELLOW_INK,
  },
  // Inside the ring's line, so that a large text stops before it.
  middle: {
    margin: STROKE + 1,
    alignItems: "center",
    justifyContent: "center",
  },
  number: {
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
    color: color.text,
  },
});
