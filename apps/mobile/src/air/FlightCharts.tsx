import { useMemo, useState } from "react";
import {
  type GestureResponderEvent,
  type LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { t } from "../i18n";
import {
  color,
  font,
  fontSize,
  fontWeight,
  radius,
  space,
  vario,
} from "../theme/tokens";
import type { ChartSample } from "./flightAnalysis";
import {
  altitudeText,
  clockText,
  type FlightUnits,
  NO_VALUE,
  speedText,
  UNIT_LABEL,
  varioText,
} from "./flightUnits";

/**
 * The charts of «Flight analysis» (TASK-479 part F3b, ADR-0388 addition
 * F): the altitude, the vario and the speed of the flight over its time,
 * one under the other, drawn with Views (no drawing library). A finger on
 * any of them moves one cursor over the three, and the line over them says
 * the time and the three numbers there. The cursor is the page's: the map
 * of the replay (F3c) moves with it.
 */

/** At most this many columns a chart: a phone is some 350 points wide. */
export const MAX_COLUMNS = 140;
export const CHART_HEIGHT = 64;

/** A vario column's colour: the stops of the flight map (`vario`). */
export function varioColour(mps: number): string {
  if (mps >= 2) {
    return vario.climbStrong;
  }
  if (mps >= 0.5) {
    return vario.climb;
  }
  if (mps > -0.5) {
    return vario.level;
  }
  return mps > -2 ? vario.sink : vario.sinkStrong;
}

/** The samples grouped into at most `most` columns, the mean of each. */
export function columnsOf(
  samples: readonly ChartSample[],
  most: number = MAX_COLUMNS,
): ChartSample[] {
  if (samples.length <= most) {
    return [...samples];
  }
  const size = samples.length / most;
  return Array.from({ length: most }, (_, i) => {
    const group = samples.slice(Math.floor(i * size), Math.floor((i + 1) * size));
    const mean = (pick: (one: ChartSample) => number | null): number | null => {
      const known = group
        .map(pick)
        .filter((v): v is number => v !== null && Number.isFinite(v));
      return known.length === 0
        ? null
        : known.reduce((a, b) => a + b, 0) / known.length;
    };
    return {
      atMs: group[Math.floor(group.length / 2)].atMs,
      altM: mean((one) => one.altM),
      varioMps: mean((one) => one.varioMps),
      speedMps: mean((one) => one.speedMps),
    };
  });
}

/** The sample nearest to `atMs`; -1 without samples. */
export function nearestIndex(samples: readonly ChartSample[], atMs: number): number {
  let best = -1;
  let gap = Infinity;
  samples.forEach((one, i) => {
    const d = Math.abs(one.atMs - atMs);
    if (d < gap) {
      gap = d;
      best = i;
    }
  });
  return best;
}

type Range = { low: number; high: number };

function rangeOf(values: (number | null)[], withZero: boolean): Range | null {
  const known = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (known.length === 0) {
    return null;
  }
  let low = Math.min(...known);
  let high = Math.max(...known);
  if (withZero) {
    low = Math.min(low, 0);
    high = Math.max(high, 0);
  }
  return high - low < 1e-6 ? { low: low - 1, high: high + 1 } : { low, high };
}

type ChartProps = {
  values: (number | null)[];
  /** «area»: a line with its area under it, from the lowest number (the
   * altitude) or from zero (the speed); «bars»: up and down from zero (the
   * vario). */
  look: "area" | "bars";
  fromZero: boolean;
  colourOf: (value: number) => string;
  cursor: number;
  /** The highest and the lowest number, with their unit. */
  top: string;
  bottom: string;
  height: number;
  testID: string;
};

/** The area under a line: this much of its colour. */
export const AREA_OPACITY = 0.22;
/** The line over an area. */
const LINE_WIDTH = 2;
const DOT = 10;

function Chart({
  values,
  look,
  fromZero,
  colourOf,
  cursor,
  top,
  bottom,
  height,
  testID,
}: ChartProps) {
  const range = rangeOf(values, fromZero);
  if (range === null) {
    return null;
  }
  // Room over the highest and under the lowest, for the dot and the line.
  const pad = DOT / 2;
  const inner = height - pad * 2;
  const span = range.high - range.low;
  const yOf = (value: number) => pad + ((range.high - value) / span) * inner;
  const zero = fromZero ? yOf(0) : height;
  const base = fromZero ? zero : height;
  const at = cursor >= 0 ? values[cursor] : null;
  const atY = at === null || at === undefined || !Number.isFinite(at) ? null : yOf(at);
  return (
    // Not a target: the finger's place is read on the charts' frame.
    <View style={[styles.plot, { height }]} pointerEvents="none" testID={testID}>
      {[pad, height / 2, height - pad].map((y) => (
        <View key={y} style={[styles.grid, { top: y }]} />
      ))}
      {fromZero && <View style={[styles.zero, { top: zero }]} />}
      {values.map((value, i) => {
        if (value === null || !Number.isFinite(value)) {
          return <View key={i} style={styles.column} />;
        }
        const y = yOf(value);
        const before = i > 0 ? values[i - 1] : null;
        const previous =
          before === null || before === undefined || !Number.isFinite(before)
            ? y
            : yOf(before);
        const colour = colourOf(value);
        if (look === "bars") {
          const barTop = Math.min(y, zero);
          return (
            <View key={i} style={styles.column}>
              <View
                style={[
                  styles.bar,
                  {
                    top: barTop,
                    height: Math.max(1.5, Math.abs(zero - y)),
                    backgroundColor: colour,
                  },
                ]}
              />
            </View>
          );
        }
        return (
          <View key={i} style={styles.column}>
            <View
              style={[
                styles.area,
                { top: y, height: Math.max(0, base - y), backgroundColor: colour },
              ]}
            />
            {/* The line joins this column to the one before: no gap
                where it climbs or sinks. */}
            <View
              style={[
                styles.line,
                {
                  top: Math.min(y, previous) - LINE_WIDTH / 2,
                  height: Math.abs(y - previous) + LINE_WIDTH,
                  backgroundColor: colour,
                },
              ]}
            />
          </View>
        );
      })}
      <Text style={[styles.scaleText, styles.scaleTop]}>{top}</Text>
      <Text style={[styles.scaleText, styles.scaleBottom]}>{bottom}</Text>
      {cursor >= 0 && (
        <View
          style={[
            styles.cursor,
            { left: `${((cursor + 0.5) / values.length) * 100}%` as `${number}%` },
          ]}
          testID={`${testID}-cursor`}
        >
          {atY !== null && at !== null && at !== undefined && (
            <View
              style={[styles.dot, { top: atY - DOT / 2, borderColor: colourOf(at) }]}
            />
          )}
        </View>
      )}
    </View>
  );
}

/** One number of the cursor's line: a dot of its chart's colour, the
 * number large, its unit small. */
function Reading({ dot, value, unit }: { dot: string; value: string; unit: string }) {
  return (
    <View style={styles.reading}>
      <View style={[styles.readingDot, { backgroundColor: dot }]} />
      <Text style={styles.readingValue}>{value}</Text>
      <Text style={styles.readingUnit}>{unit}</Text>
    </View>
  );
}

type Props = {
  samples: readonly ChartSample[];
  units: FlightUnits;
  /** The time under the cursor; null: none yet. */
  cursorMs: number | null;
  onCursor: (atMs: number) => void;
};

export function FlightCharts({ samples, units, cursorMs, onCursor }: Props) {
  const columns = useMemo(() => columnsOf(samples), [samples]);
  const [width, setWidth] = useState(0);
  if (columns.length < 2) {
    return null;
  }
  const cursor = cursorMs === null ? -1 : nearestIndex(columns, cursorMs);
  const at = cursor >= 0 ? columns[cursor] : null;
  const alt = columns.map((one) => one.altM);
  const climb = columns.map((one) => one.varioMps);
  const speed = columns.map((one) => one.speedMps);
  const ends = (values: (number | null)[]) => {
    const known = values.filter((v): v is number => v !== null && Number.isFinite(v));
    return known.length === 0
      ? null
      : { low: Math.min(...known), high: Math.max(...known) };
  };
  const altEnds = ends(alt);
  const climbEnds = ends(climb);
  const speedEnds = ends(speed);
  const altUnit = UNIT_LABEL[units.altitude];
  const varioUnit = UNIT_LABEL[units.vario];
  const speedUnitLabel = UNIT_LABEL[units.speed];
  const first = columns[0].atMs;
  const last = columns[columns.length - 1].atMs;

  function touch(event: GestureResponderEvent) {
    if (width <= 0) {
      return;
    }
    const x = Math.min(Math.max(event.nativeEvent.locationX, 0), width - 1);
    const index = Math.min(
      columns.length - 1,
      Math.floor((x / width) * columns.length),
    );
    onCursor(columns[index].atMs);
  }

  return (
    <View style={styles.charts} testID="flight-charts">
      <Text style={styles.heading} accessibilityRole="header">
        {t("Altitude · Vario · Speed")}
      </Text>
      <View
        style={styles.readout}
        testID="flight-charts-readout"
        accessible
        accessibilityLabel={
          at === null
            ? undefined
            : [
                clockText(at.atMs),
                `${altitudeText(at.altM, units.altitude)} ${altUnit}`,
                `${varioText(at.varioMps, units.vario)} ${varioUnit}`,
                `${speedText(at.speedMps, units.speed)} ${speedUnitLabel}`,
              ].join(" · ")
        }
      >
        <Text style={styles.readoutTime}>
          {at === null ? NO_VALUE : clockText(at.atMs)}
        </Text>
        <Reading
          dot={color.accent}
          value={altitudeText(at?.altM ?? null, units.altitude)}
          unit={altUnit}
        />
        <Reading
          dot={
            at?.varioMps === null || at === null
              ? vario.level
              : varioColour(at.varioMps)
          }
          value={varioText(at?.varioMps ?? null, units.vario)}
          unit={varioUnit}
        />
        <Reading
          dot={color.textMuted}
          value={speedText(at?.speedMps ?? null, units.speed)}
          unit={speedUnitLabel}
        />
      </View>
      <View
        style={styles.touch}
        onLayout={(event: LayoutChangeEvent) =>
          setWidth(event.nativeEvent.layout.width)
        }
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={touch}
        onResponderMove={touch}
        testID="flight-charts-touch"
      >
        <Chart
          values={alt}
          look="area"
          fromZero={false}
          colourOf={() => color.accent}
          cursor={cursor}
          top={`${altitudeText(altEnds?.high ?? null, units.altitude)} ${altUnit}`}
          bottom={`${altitudeText(altEnds?.low ?? null, units.altitude)} ${altUnit}`}
          height={ALTITUDE_HEIGHT}
          testID="chart-altitude"
        />
        <Chart
          values={climb}
          look="bars"
          fromZero
          colourOf={varioColour}
          cursor={cursor}
          top={`${varioText(Math.max(0, climbEnds?.high ?? 0), units.vario)} ${varioUnit}`}
          bottom={`${varioText(Math.min(0, climbEnds?.low ?? 0), units.vario)} ${varioUnit}`}
          height={CHART_HEIGHT}
          testID="chart-vario"
        />
        <Chart
          values={speed}
          look="area"
          fromZero
          colourOf={() => color.textMuted}
          cursor={cursor}
          top={`${speedText(speedEnds?.high ?? null, units.speed)} ${speedUnitLabel}`}
          bottom={`${speedText(Math.min(0, speedEnds?.low ?? 0), units.speed)} ${speedUnitLabel}`}
          height={CHART_HEIGHT}
          testID="chart-speed"
        />
      </View>
      <View style={styles.times}>
        <Text style={styles.timeText}>{clockText(first)}</Text>
        <Text style={styles.timeText}>{clockText((first + last) / 2)}</Text>
        <Text style={styles.timeText}>{clockText(last)}</Text>
      </View>
    </View>
  );
}

/** The altitude, the chart people look at first, is the tallest. */
export const ALTITUDE_HEIGHT = 112;

const styles = StyleSheet.create({
  charts: {
    gap: space.md,
  },
  heading: {
    ...font.cardTitle,
    color: color.text,
  },
  readout: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.md,
  },
  readoutTime: {
    ...font.small,
    color: color.textMuted,
    fontVariant: ["tabular-nums"],
  },
  reading: {
    flex: 1,
    flexDirection: "row",
    alignItems: "baseline",
    gap: 4,
  },
  readingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    alignSelf: "center",
  },
  readingValue: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  readingUnit: {
    color: color.textMuted,
    fontSize: fontSize.detail,
  },
  touch: {
    gap: space.lg,
  },
  plot: {
    flexDirection: "row",
  },
  column: {
    flex: 1,
  },
  area: {
    position: "absolute",
    left: 0,
    right: 0,
    opacity: AREA_OPACITY,
  },
  line: {
    position: "absolute",
    left: 0,
    right: 0,
  },
  bar: {
    position: "absolute",
    left: 0.4,
    right: 0.4,
    borderRadius: 1.5,
  },
  grid: {
    position: "absolute",
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: color.border,
    opacity: 0.6,
  },
  zero: {
    position: "absolute",
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: color.borderStrong,
  },
  cursor: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 1.5,
    marginLeft: -0.75,
    backgroundColor: color.text,
  },
  dot: {
    position: "absolute",
    left: -DOT / 2 + 0.75,
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 2.5,
    backgroundColor: color.background,
  },
  scaleText: {
    position: "absolute",
    right: 0,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.sm,
    overflow: "hidden",
    backgroundColor: color.surface,
    color: color.textMuted,
    fontSize: fontSize.label,
    fontVariant: ["tabular-nums"],
  },
  scaleTop: {
    top: -2,
  },
  scaleBottom: {
    bottom: -2,
  },
  times: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  timeText: {
    color: color.textMuted,
    fontSize: fontSize.label,
    fontVariant: ["tabular-nums"],
  },
});
