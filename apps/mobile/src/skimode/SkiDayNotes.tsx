import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { ApresSki } from "../ski/ApresSki";
import { countDrink, rate, useDayNotes } from "../ski/dayNotesStore";
import { DayRating } from "../ski/DayRating";
import { color, font, space } from "../theme/tokens";

type Props = {
  /** The day's key (`activityKey`), as GET /me/ski-days gives it. */
  dayKey: string;
  /** The sport's colour for what is chosen. */
  colour?: string;
  /** «Rating and après-ski» over it: in a day opened from «Days»; at the
   * end of a day the choices above have their own. */
  titled?: boolean;
};

/**
 * The rating and the après-ski of a day (TASK-549 part E, ADR-0433), at its
 * end and in the day opened from «Days», where they can be changed later.
 * Kept on this phone only, and the line under them says so.
 */
export function SkiDayNotes({ dayKey, colour, titled = false }: Props) {
  const [notes, change] = useDayNotes(dayKey);
  return (
    <View style={styles.box} testID="ski-day-notes">
      {titled && (
        <Text style={styles.title} accessibilityRole="header">
          {t("Rating and après-ski")}
        </Text>
      )}
      <DayRating
        rating={notes.rating}
        onRate={(stars) => change(rate(notes, stars))}
        colour={colour}
      />
      <ApresSki
        notes={notes}
        onApres={(apres) => change({ ...notes, apres })}
        onDrink={(drink, by) => change(countDrink(notes, drink, by))}
        colour={colour}
      />
      <Text style={styles.only}>{t("Only on this phone: nobody else sees it.")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.md,
  },
  title: {
    ...font.label,
    color: color.textMuted,
  },
  only: {
    ...font.small,
    color: color.textMuted,
  },
});
