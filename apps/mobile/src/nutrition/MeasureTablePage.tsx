import { useState } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { MONTHS } from "../activities/activityText";
import { weightIn, weightLabel, weightUnit } from "../body/bodyUnits";
import { lengthIn, lengthLabel, lengthUnit, signedLength } from "../body/lengthUnits";
import { measuresPaused } from "../body/measureMonthOn";
import {
  type Month,
  monthRows,
  monthSummary,
  type MonthRow,
  type Period,
  PERIODS,
  type Series,
  seriesInUse,
} from "../body/measureMonths";
import { useMeasurements } from "../body/useMeasurements";
import { useWeighIns } from "../body/useWeighIns";
import { decimal, t, tPlural } from "../i18n";
import { color, font, space } from "../theme/tokens";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import { type LocalDay, monthOf } from "./localDay";
import { measureName } from "./measureText";
import { Choices, weightStyles } from "./weightParts";
import { signedWeight } from "./weightText";

/**
 * «Monthly table» (TASK-674 part C, the user's choices 5 and 6 of
 * 2026-12-23): over it the summary for 3, 6 or 12 months or all; under it
 * one row a month, the latest first, a column for the weight and for each
 * measurement in use, and under each value, small, its change from the
 * month before. Only numbers, in neutral colours: no green or red, no
 * judgement, no index. While the measurements are paused (TASK-673) the
 * summary and the changes do not show; the values stay.
 */

function seriesName(series: Series): string {
  return series === "weight" ? t("Weight") : measureName(series);
}

function seriesUnit(series: Series, units: Units): string {
  return series === "weight" ? weightUnit(units) : lengthUnit(units);
}

function tenth(value: number): string {
  return Number.isInteger(value) ? String(value) : decimal(value, 1);
}

/** A value as a cell shows it, its unit in the column's head: «92,5». */
function bare(series: Series, value: number, units: Units): string {
  return tenth(series === "weight" ? weightIn(value, units) : lengthIn(value, units));
}

/** A value with its unit: «92,5 cm». */
function full(series: Series, value: number, units: Units): string {
  return series === "weight" ? weightLabel(value, units) : lengthLabel(value, units);
}

/** A change with its sign and unit: «−0,5 cm». */
function signed(series: Series, change: number, units: Units): string {
  return series === "weight"
    ? signedWeight(change, units)
    : signedLength(change, units);
}

/** A change as a cell shows it, without its unit: «−0,5». */
function signedBare(series: Series, change: number, units: Units): string {
  const unit = ` ${seriesUnit(series, units)}`;
  const text = signed(series, change, units);
  return text.endsWith(unit) ? text.slice(0, -unit.length) : text;
}

/** «Dec 2026». */
export function monthLabel(month: Month): string {
  const [year, number] = month.split("-").map(Number);
  return `${t(MONTHS[number - 1] ?? "")} ${year}`;
}

/** A cell for a screen reader (text 11): «Waist, Dec 2026: 88.5 cm, −0.5 cm
 * from the month before», or without the change. */
function cellLabel(series: Series, row: MonthRow, units: Units): string {
  const value = row.values[series];
  if (value === undefined) {
    return `${seriesName(series)}, ${monthLabel(row.month)}: —`;
  }
  const change = row.changes[series];
  if (change === undefined) {
    return `${seriesName(series)}, ${monthLabel(row.month)}: ${full(series, value, units)}`;
  }
  return t("{name}, {month}: {value}, {change} from the month before", {
    name: seriesName(series),
    month: monthLabel(row.month),
    value: full(series, value, units),
    change: signed(series, change, units),
  });
}

/** The table's sizes at the phone's normal text size. */
const ROW_HEIGHT = 48;
const HEAD_HEIGHT = 60;
const MONTH_WIDTH = 84;
const CELL_WIDTH = 72;

export function MeasureTable({ today }: { today: LocalDay }) {
  const weighIns = useWeighIns();
  const measurements = useMeasurements();
  const units = useUnits();
  // The phone's text size: rows and columns grow with it, nothing is cut.
  const { fontScale } = useWindowDimensions();
  const scale = Math.max(1, fontScale);
  const rowHeight = Math.ceil(ROW_HEIGHT * scale);
  const headHeight = Math.ceil(HEAD_HEIGHT * scale);
  const monthWidth = Math.ceil(MONTH_WIDTH * scale);
  const cellWidth = Math.ceil(CELL_WIDTH * scale);
  const [period, setPeriod] = useState<Period>(6);
  const paused = measuresPaused();
  const rows = monthRows(weighIns.entries, measurements, paused);
  const columns = seriesInUse(rows);
  const summary = monthSummary(rows, period, monthOf(today), paused);

  // The periods are 3, 6 and 12 months, never one: the same text for both.
  const periodLabel = (key: Period): string =>
    key === "all" ? t("All@@weight") : tPlural(key, "{count} months", "{count} months");

  return (
    <View style={styles.page} testID="measure-table">
      <Text style={weightStyles.title} accessibilityRole="header">
        {t("Monthly table")}
      </Text>
      {rows.length === 0 ? (
        <Text style={weightStyles.muted} testID="measure-table-none">
          {t("The table starts with your first measurements.")}
        </Text>
      ) : (
        <>
          {!paused && (
            <View style={styles.summary} testID="measure-summary">
              <Text style={weightStyles.section} accessibilityRole="header">
                {t("Summary")}
              </Text>
              <Choices
                options={PERIODS.map((key) => ({
                  key: String(key),
                  label: periodLabel(key),
                }))}
                on={String(period)}
                onChoose={(key) =>
                  setPeriod(key === "all" ? "all" : (Number(key) as Period))
                }
                testID="measure-period"
              />
              {summary === null ? (
                <Text style={weightStyles.muted} testID="measure-summary-none">
                  {t("The summary starts with your second month.")}
                </Text>
              ) : (
                <>
                  <View style={styles.summaryHead}>
                    <Text style={[styles.headText, styles.summaryName]} />
                    <Text style={[styles.headText, styles.summaryCell]}>
                      {t("Change")}
                    </Text>
                    <Text style={[styles.headText, styles.summaryCell]}>
                      {t("Per month")}
                    </Text>
                  </View>
                  {summary.map((line) => (
                    <View
                      key={line.series}
                      style={styles.summaryRow}
                      accessible
                      testID={`measure-summary-${line.series}`}
                    >
                      <View style={styles.summaryName}>
                        <Text style={weightStyles.text}>{seriesName(line.series)}</Text>
                        <Text style={weightStyles.muted}>
                          {t("From {from} to {to}", {
                            from: bare(line.series, line.from.value, units),
                            to: full(line.series, line.to.value, units),
                          })}
                        </Text>
                      </View>
                      <Text style={[weightStyles.text, styles.summaryCell]}>
                        {signed(line.series, line.change, units)}
                      </Text>
                      <Text style={[weightStyles.text, styles.summaryCell]}>
                        {line.perMonth === null
                          ? "—"
                          : signed(line.series, line.perMonth, units)}
                      </Text>
                    </View>
                  ))}
                </>
              )}
            </View>
          )}
          {/* The month's column stays; the others slide sideways. Each row
              is as tall on both sides, grown with the phone's text size. */}
          <View style={styles.table} testID="measure-table-grid">
            <View>
              <View
                style={[styles.tableRow, { height: headHeight, width: monthWidth }]}
              >
                <Text style={styles.headText}>{t("Month")}</Text>
              </View>
              {rows.map((row) => (
                <View
                  key={row.month}
                  style={[styles.tableRow, { height: rowHeight, width: monthWidth }]}
                  testID={`measure-month-${row.month}`}
                >
                  <Text style={weightStyles.text}>{monthLabel(row.month)}</Text>
                </View>
              ))}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              testID="measure-table-slide"
            >
              <View>
                <View style={[styles.slideRow, { height: headHeight }]}>
                  {columns.map((series) => (
                    <View key={series} style={[styles.cell, { width: cellWidth }]}>
                      <Text style={[styles.headText, styles.right]}>
                        {seriesName(series)}
                      </Text>
                      <Text style={styles.small}>{seriesUnit(series, units)}</Text>
                    </View>
                  ))}
                </View>
                {rows.map((row) => (
                  <View
                    key={row.month}
                    style={[styles.slideRow, { height: rowHeight }]}
                  >
                    {columns.map((series) => {
                      const value = row.values[series];
                      const change = row.changes[series];
                      return (
                        <View
                          key={series}
                          style={[styles.cell, { width: cellWidth }]}
                          accessible
                          accessibilityLabel={cellLabel(series, row, units)}
                          testID={`measure-cell-${row.month}-${series}`}
                        >
                          <Text style={weightStyles.text}>
                            {value === undefined ? "—" : bare(series, value, units)}
                          </Text>
                          {change !== undefined && (
                            <Text style={styles.small}>
                              {signedBare(series, change, units)}
                            </Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: space.md,
  },
  summary: {
    gap: space.sm,
  },
  summaryHead: {
    flexDirection: "row",
    gap: space.sm,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.xs,
    borderTopWidth: 1,
    borderTopColor: color.border,
  },
  summaryName: {
    flex: 1,
  },
  summaryCell: {
    width: 72,
    textAlign: "right",
  },
  table: {
    flexDirection: "row",
  },
  tableRow: {
    justifyContent: "center",
    borderTopWidth: 1,
    borderTopColor: color.border,
  },
  slideRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: color.border,
  },
  cell: {
    alignItems: "flex-end",
    justifyContent: "center",
    paddingLeft: space.sm,
  },
  right: {
    textAlign: "right",
  },
  headText: {
    ...font.small,
    color: color.textMuted,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
});
