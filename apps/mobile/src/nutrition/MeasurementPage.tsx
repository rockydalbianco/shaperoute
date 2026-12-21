import { useState } from "react";
import { Text, View } from "react-native";

import { lengthLabel, lengthUnit } from "../body/lengthUnits";
import {
  type Measure,
  type MeasureMode,
  measureStats,
  measureValueIn,
} from "../body/measurements";
import { useMeasurements } from "../body/useMeasurements";
import { daysBetween, rangeStart, type WeightRange } from "../body/weighIns";
import { t } from "../i18n";
import { Tap } from "../ui/Tap";
import { useUnits } from "../units/useUnits";
import type { LocalDay } from "./localDay";
import { measureBig, measureName } from "./measureText";
import { chartPoints, WeightChart } from "./WeightChart";
import { Choices, weightStyles as styles, wordDay } from "./weightParts";
import { shortDay } from "./weightText";

/** The entries «All measurements» shows at first, and how many more each
 * «Show more» adds, as the weigh-ins (TASK-538). */
export const MEASURES_SHOWN = 30;

type Props = {
  measure: Measure;
  today: LocalDay;
  onEdit: (day: LocalDay) => void;
};

/**
 * The page of one body measurement (TASK-624 part B, the user's choice 3):
 * the latest, or its change from the first; the line over weeks, months or
 * all, as the weight's; and all its entries, each to change or take away.
 * No percent, no goal.
 */
export function MeasurementPage({ measure, today, onEdit }: Props) {
  const measurements = useMeasurements();
  const units = useUnits();
  const [mode, setMode] = useState<MeasureMode>("length");
  const [range, setRange] = useState<WeightRange>("months");
  const [listed, setListed] = useState(MEASURES_SHOWN);
  const stats = measureStats(measurements, measure);
  const entries = measurements[measure];
  const from = rangeStart(range, today);
  const shown = entries.filter((entry) => from === null || entry.day >= from);

  return (
    <View style={styles.body} testID={`measure-page-${measure}`}>
      <Text style={styles.title} accessibilityRole="header">
        {measureName(measure)}
      </Text>
      {stats === null ? (
        <Text style={styles.muted} testID="measure-none">
          {t("No measurements yet")}
        </Text>
      ) : (
        <>
          <View style={styles.hero}>
            <Text style={styles.big} testID="measure-big">
              {measureBig(mode, stats, units)}
            </Text>
            <Text style={styles.muted} testID="measure-sub">
              {t("Since your first measurement, {date}", {
                date: shortDay(stats.start.day, today),
              })}
            </Text>
            {shown.length >= 2 ? (
              <View style={styles.chart}>
                <WeightChart
                  key={`${mode}-${range}`}
                  points={chartPoints(
                    shown.map((entry) => ({
                      at: daysBetween(stats.start.day, entry.day),
                      value: measureValueIn(mode, entry.cm, stats.start.cm),
                    })),
                  )}
                  height={120}
                  dots
                  testID="measure-chart"
                />
              </View>
            ) : (
              <Text style={styles.muted} testID="measure-one">
                {t("One measurement so far: the line starts with the next.")}
              </Text>
            )}
          </View>
          <Choices
            options={[
              { key: "length", label: lengthUnit(units) },
              { key: "change", label: t("Change") },
            ]}
            on={mode}
            onChoose={(key) => setMode(key as MeasureMode)}
            testID="measure-mode"
          />
          <Choices
            options={[
              { key: "weeks", label: t("Weeks") },
              { key: "months", label: t("Months") },
              { key: "all", label: t("All@@weight") },
            ]}
            on={range}
            onChoose={(key) => setRange(key as WeightRange)}
            testID="measure-range"
          />
          <Text style={styles.section} accessibilityRole="header">
            {t("All measurements")}
          </Text>
          {[...entries]
            .reverse()
            .slice(0, listed)
            .map((entry) => (
              <Tap
                key={entry.day}
                style={styles.row}
                onPress={() => onEdit(entry.day)}
                accessibilityRole="button"
                accessibilityLabel={`${wordDay(entry.day, today)}, ${lengthLabel(entry.cm, units)}`}
                testID={`measure-entry-${entry.day}`}
              >
                <Text style={styles.text}>{shortDay(entry.day, today)}</Text>
                <Text style={styles.muted}>{`${lengthLabel(entry.cm, units)} ›`}</Text>
              </Tap>
            ))}
          {entries.length > listed && (
            <Tap
              style={styles.more}
              onPress={() => setListed(listed + MEASURES_SHOWN)}
              accessibilityRole="button"
              testID="measure-more"
            >
              <Text style={styles.moreText}>{t("Show more")}</Text>
            </Tap>
          )}
        </>
      )}
    </View>
  );
}
