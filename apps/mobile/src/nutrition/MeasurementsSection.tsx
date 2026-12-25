import { Text, View } from "react-native";

import { measureMonthSwitchedOn } from "../body/measureReminder";
import { MEASURES, type Measure, measureStats } from "../body/measurements";
import { useMeasurements } from "../body/useMeasurements";
import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import { Tap } from "../ui/Tap";
import { useUnits } from "../units/useUnits";
import { MeasureReminderSwitch } from "./MeasureReminderSwitch";
import { measureName, measureRowLabel, measureRowValue } from "./measureText";
import { weightStyles as styles } from "./weightParts";

type Props = {
  onAdd: () => void;
  onOpen: (measure: Measure) => void;
  /** «Monthly table» (TASK-674 part C); the link shows only when on. */
  onTable?: () => void;
};

/**
 * «Measurements» on the weight page (TASK-624 part B, the user's choice 3):
 * a row for each measurement written, with the latest and its change from
 * the first, that opens its page; and «Add measurements» for the five at
 * once. No goal, no «ideal».
 */
export function MeasurementsSection({ onAdd, onOpen, onTable }: Props) {
  const measurements = useMeasurements();
  const units = useUnits();
  const rows = MEASURES.flatMap((measure) => {
    const stats = measureStats(measurements, measure);
    return stats === null ? [] : [{ measure, stats }];
  });

  return (
    <View testID="measurements">
      <Text style={styles.section} accessibilityRole="header">
        {t("Measurements")}
      </Text>
      {rows.length === 0 && (
        <Text style={styles.muted} testID="measurements-none">
          {t("No measurements yet")}
        </Text>
      )}
      {rows.map(({ measure, stats }) => (
        <Tap
          key={measure}
          style={styles.row}
          onPress={() => onOpen(measure)}
          accessibilityRole="button"
          accessibilityLabel={measureRowLabel(measure, stats, units)}
          testID={`measure-row-${measure}`}
        >
          <Text style={styles.text}>{measureName(measure)}</Text>
          <Text style={styles.muted}>{`${measureRowValue(stats, units)} ›`}</Text>
        </Tap>
      ))}
      <Tap
        style={[gymStyles.button, styles.wide, styles.chart]}
        onPress={onAdd}
        accessibilityRole="button"
        testID="measurements-add"
      >
        <Text style={gymStyles.buttonText}>{t("Add measurements")}</Text>
      </Tap>
      {onTable !== undefined && measureMonthSwitchedOn() && (
        <Tap
          style={styles.row}
          onPress={onTable}
          accessibilityRole="button"
          testID="measurements-table"
        >
          <Text style={styles.text}>{t("Monthly table")}</Text>
          <Text style={styles.muted}>›</Text>
        </Tap>
      )}
      {/* «Remind me every month» (TASK-674 part A); nothing while off. */}
      <MeasureReminderSwitch />
    </View>
  );
}
