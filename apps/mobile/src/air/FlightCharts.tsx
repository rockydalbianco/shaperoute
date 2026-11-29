import { useMemo, useState } from "react";
import {
  type GestureResponderEvent,
  type LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { t } from "../i18n";
import { color, fontSize, fontWeight, radius, space, vario } from "../theme/tokens";
import type { ChartSample } from "./flightAnalysis";
import {
  altitudeText,
  clockText,
  type FlightUnits,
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
export const MAX_COLUMNS = 120;
export const CHART_HEIGHT = 72;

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
  /** Columns rise from the lowest number (the altitude), or from zero:
   * the vario up and down, the speed up. */
  fromZero: boolean;
  colourOf: (value: number) => string;
  cursor: number;
  /** The highest and the lowest number, with their unit. */
  top: string;
  bottom: string;
  testID: string;
};

function Chart({
  values,
  fromZero,
  colourOf,
  cursor,
  top,
  bottom,
  testID,
}: ChartProps) {
  const range = rangeOf(values, fromZero);
  if (range === null) {
    return null;
  }
  const span = range.high - range.low;
  const zero = fromZero ? (range.high / span) * CHART_HEIGHT : CHART_HEIGHT;
  return (
    // Not a target: the finger's place is read on the charts' frame.
    <View style={styles.chart} pointerEvents="none" testID={testID}>
      <View style={styles.plot}>
        {fromZero && <View style={[styles.zero, { top: zero }]} />}
        {values.map((value, i) => {
          if (value === null || !Number.isFinite(value)) {
            return <View key={i} style={styles.column} />;
          }
          // The vario from zero up or down; the others from the lowest.
          const height = fromZero
            ? (Math.abs(value) / span) * CHART_HEIGHT
            : Math.max(1, ((value - range.low) / span) * CHART_HEIGHT * 0.9 + 4);
          const offset = fromZero ? (value >= 0 ? zero - height : zero) : null;
          return (
            <View key={i} style={styles.column}>
              <View
                style={[
                  styles.bar,
                  { height: Math.max(1, height), backgroundColor: colourOf(value) },
                  offset === null
                    ? styles.atBottom
                    : { position: "absolute", top: offset },
                ]}
              />
            </View>
          );
        })}
        {cursor >= 0 && (
          <View
            style={[
              styles.cursor,
              { left: `${((cursor + 0.5) / values.length) * 100}%` as `${number}%` },
            ]}
            testID={`${testID}-cursor`}
          />
        )}
      </View>
      <View style={styles.scale}>
        <Text style={styles.scaleText}>{top}</Text>
        <Text style={styles.scaleText}>{bottom}</Text>
      </View>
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
      <Text style={styles.readout} testID="flight-charts-readout">
        {at === null
          ? " "
          : [
              clockText(at.atMs),
              `${altitudeText(at.altM, units.altitude)} ${altUnit}`,
              `${varioText(at.varioMps, units.vario)} ${varioUnit}`,
              `${speedText(at.speedMps, units.speed)} ${speedUnitLabel}`,
            ].join(" · ")}
      </Text>
      <View
        style={styles.touch}
        onLayout={(event: LayoutChangeEvent) =>
          setWidth(event.nativeEvent.layout.width - SCALE_WIDTH - space.sm)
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
          fromZero={false}
          colourOf={() => color.accent}
          cursor={cursor}
          top={`${altitudeText(altEnds?.high ?? null, units.altitude)} ${altUnit}`}
          bottom={`${altitudeText(altEnds?.low ?? null, units.altitude)} ${altUnit}`}
          testID="chart-altitude"
        />
        <Chart
          values={climb}
          fromZero
          colourOf={varioColour}
          cursor={cursor}
          top={`${varioText(Math.max(0, climbEnds?.high ?? 0), units.vario)} ${varioUnit}`}
          bottom={`${varioText(Math.min(0, climbEnds?.low ?? 0), units.vario)} ${varioUnit}`}
          testID="chart-vario"
        />
        <Chart
          values={speed}
          fromZero
          colourOf={() => color.textMuted}
          cursor={cursor}
          top={`${speedText(speedEnds?.high ?? null, units.speed)} ${speedUnitLabel}`}
          bottom={`${speedText(Math.min(0, speedEnds?.low ?? 0), units.speed)} ${speedUnitLabel}`}
          testID="chart-speed"
        />
      </View>
      <View style={styles.times}>
        <Text style={styles.scaleText}>{clockText(columns[0].atMs)}</Text>
        <Text style={styles.scaleText}>
          {clockText(columns[columns.length - 1].atMs)}
        </Text>
      </View>
    </View>
  );
}

/** The numbers at the right of each chart. */
const SCALE_WIDTH = 64;

const styles = StyleSheet.create({
  charts: {
    gap: space.xs,
  },
  heading: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  readout: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  touch: {
    gap: space.sm,
  },
  chart: {
    flexDirection: "row",
    gap: space.sm,
  },
  plot: {
    flex: 1,
    height: CHART_HEIGHT,
    flexDirection: "row",
    overflow: "hidden",
    borderRadius: radius.sm,
    backgroundColor: color.surfaceRaised,
  },
  column: {
    flex: 1,
    height: CHART_HEIGHT,
  },
  bar: {
    width: "100%",
  },
  atBottom: {
    position: "absolute",
    bottom: 0,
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
    width: 2,
    marginLeft: -1,
    backgroundColor: color.text,
  },
  scale: {
    width: SCALE_WIDTH,
    justifyContent: "space-between",
  },
  scaleText: {
    color: color.textMuted,
    fontSize: fontSize.detail,
    fontVariant: ["tabular-nums"],
  },
  times: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginRight: SCALE_WIDTH + space.sm,
  },
});
