import type { SnowType } from "@shaperoute/shared-types";
import { SKI_GEAR_MAX, SNOW_TYPES } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { t, tLater } from "../i18n";
import { SkiDayNotes } from "../skimode/SkiDayNotes";
import { color, font, fontWeight, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { flushGear, loadGear, loadSnow, saveGearSoon, saveSnow } from "./skiDayStore";
import { SnowBurst } from "./SnowBurst";
import { SnowSign } from "./SnowSign";
import { glassRaise } from "../ui/glassRaise";
import { useGlassMode } from "../ui/useGlassMode";

/** The five snows, in the order of the choice (the user's, 2026-11-07). */
export const SNOW_LABELS: Readonly<Record<SnowType, string>> = {
  powder: tLater("Powder"),
  groomed: tLater("Groomed"),
  icy: tLater("Icy"),
  spring: tLater("Spring"),
  heavy: tLater("Heavy"),
};

/**
 * At the end of a day on the snow (TASK-406 part D2, ADR-0338): «How was the
 * snow?», one of five or none, and «Your gear», free text remembered for
 * the next day (the user's choices, questions 2 and 3). Kept on the phone as
 * they change; «Save» sends them with the day. With `colour` (TASK-523 part
 * G2) each snow has its sign beside its word (`SnowSign`, the user's «Un
 * segno in ogni neve»), the snow chosen is filled with the sport's colour,
 * and as it is chosen its sign moves and its own little animation plays
 * around it (`SnowBurst`, the user's «Una per neve», 2026-12-03); without
 * it, as before (the snow of a day, of a resort). With the day's key, its
 * rating and its après-ski under the snow, kept on the phone only (TASK-549
 * part E).
 */
export function DayChoices({
  colour,
  dayKey,
}: {
  colour?: string;
  /** The day's key (`activityKey` of its first fix): with it, its rating
   * and après-ski under the snow (TASK-549 part E, ADR-0433). */
  dayKey?: string;
} = {}) {
  // The chip stands out of the glass (TASK-469 A7c).
  const chipRaise = glassRaise(useGlassMode());
  const [snow, setSnow] = useState<SnowType | null>(loadSnow);
  const [gear, setGear] = useState(loadGear);
  // Leaving the day, the gear written last is kept at once.
  useEffect(() => flushGear, []);
  // How many snows were chosen here: each choice plays its animation anew.
  const [chosenTimes, setChosenTimes] = useState(0);
  return (
    <View style={styles.choices} testID="day-choices">
      <Text style={styles.label} accessibilityRole="header">
        {t("How was the snow?")}
      </Text>
      <View style={styles.chips}>
        {SNOW_TYPES.map((type) => {
          const chosen = snow === type;
          return (
            <Pressable
              key={type}
              style={[
                styles.chip,
                chipRaise,
                colour !== undefined && styles.chipWithSign,
                chosen &&
                  (colour === undefined
                    ? styles.chosen
                    : { borderColor: colour, backgroundColor: colour, zIndex: 1 }),
              ]}
              onPress={() => {
                const next = chosen ? null : type;
                setSnow(next);
                saveSnow(next);
                if (next !== null) {
                  setChosenTimes((times) => times + 1);
                }
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: chosen }}
              testID={`snow-${type}`}
            >
              {colour !== undefined && (
                <SnowSign
                  key={chosen ? chosenTimes : 0}
                  snow={type}
                  tint={chosen ? color.background : color.text}
                  moving={chosen && chosenTimes > 0}
                />
              )}
              <Text
                style={[
                  styles.chipText,
                  chosen && styles.chosenText,
                  chosen && colour !== undefined && styles.chosenOnColour,
                ]}
              >
                {t(SNOW_LABELS[type])}
              </Text>
              {chosen && colour !== undefined && chosenTimes > 0 && (
                <SnowBurst key={chosenTimes} snow={type} colour={colour} />
              )}
            </Pressable>
          );
        })}
      </View>
      {dayKey !== undefined && <SkiDayNotes dayKey={dayKey} colour={colour} />}
      <Text style={styles.label}>{t("Your gear")}</Text>
      <TextInput
        style={styles.input}
        value={gear}
        onChangeText={(text) => {
          setGear(text);
          saveGearSoon(text);
        }}
        onBlur={flushGear}
        placeholder={t("Ski or snowboard, brand and model")}
        placeholderTextColor={color.textMuted}
        accessibilityLabel={t("Your gear")}
        maxLength={SKI_GEAR_MAX}
        returnKeyType="done"
        testID="day-gear"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  choices: {
    gap: space.sm,
  },
  label: {
    ...font.small,
    fontWeight: fontWeight.semibold,
    color: color.textMuted,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  chip: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  // The sign beside the word (TASK-523 part G2).
  chipWithSign: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  chosen: {
    borderColor: color.text,
    backgroundColor: color.text,
  },
  chipText: {
    ...font.body,
    color: color.text,
  },
  chosenText: {
    color: color.surface,
    fontWeight: fontWeight.semibold,
  },
  // On the sport's colour, the page's: as the sign in its square.
  chosenOnColour: {
    color: color.background,
  },
  input: {
    ...font.body,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    color: color.text,
  },
});
