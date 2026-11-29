import type { LatLon } from "@shaperoute/shared-types";
import { type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { activityKey } from "../activities/activityKey";
import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { appUnits } from "../units/units";
import { FlightCharts } from "./FlightCharts";
import { FlightExport } from "./FlightExport";
import { analysisOf, type FlightAnalysis as Analysis } from "./flightAnalysis";
import type { FlightFix } from "./flightArchive";
import { loadFlightPrefs } from "./flightLayout";
import {
  altitudeText,
  clockText,
  distanceText,
  distanceUnit,
  durationText,
  type FlightUnits,
  glideText,
  NO_VALUE,
  speedText,
  UNIT_LABEL,
  varioText,
} from "./flightUnits";
import { type Comparison, compareSameTakeoff, type FlightNumbers } from "./sameTakeoff";
import { type XcScore, xcScoreOf } from "./xcScore";

/**
 * «Flight analysis» (TASK-479 part F3b, ADR-0388 addition F; the user's
 * choice 5 of part 0 of F): a page over the whole screen, from the end of
 * a flight and from a flight of «My activities». From the top: the charts
 * of altitude, vario and speed with one cursor; the «XC score» with its
 * line «Calculated on your phone · not an official score»; «Thermals» and
 * «Glides»; «Same takeoff», when two other flights kept on this phone began
 * within 500 m; «Export IGC» and «Export GPX». The map of the replay comes
 * over the charts in F3c.
 *
 * A flight saved before this version has no copy on the phone, only its
 * points: its XC score alone, and the line that says which flights have
 * the full analysis. Numbers only, never advice.
 */

/** A points-only flight's points, when there are none: one array, so the
 * work is not done again at every render. */
const NO_POINTS: LatLon[] = [];

/** The work on the flight, out of the first frame: the page opens at once. */
type Worked = { analysis: Analysis | null; xc: XcScore | null };

export type Compare = (key: string, fixes: readonly FlightFix[]) => Comparison | null;

const compareOnPhone: Compare = (key, fixes) => compareSameTakeoff(key, fixes);

type Props = {
  visible: boolean;
  onClose: () => void;
  /** The flight kept whole on the phone; null: only `points`. */
  fixes: FlightFix[] | null;
  /** The flight's points, for one without a copy (its XC score). */
  points?: LatLon[];
  /** The pilot's flight units; the phone's choice when absent. */
  units?: FlightUnits;
  /** «Same takeoff» from the flights on the phone, or a test's. */
  compare?: Compare;
};

/** "84.37" points, as the rules round them. */
export function pointsText(points: number | null): string {
  return points === null || !Number.isFinite(points) ? NO_VALUE : points.toFixed(2);
}

/** «FAI triangle · closed · 42.18 km». */
export function xcKindText(xc: XcScore): string {
  const kind =
    xc.kind === "free"
      ? t("Free distance")
      : xc.kind === "flat"
        ? t("Flat triangle")
        : t("FAI triangle");
  return [kind, xc.closed ? t("closed") : null, `${xc.distanceKm.toFixed(2)} km`]
    .filter((part): part is string => part !== null)
    .join(" · ");
}

/** «This flight · Average · Best» as its three heads; the line whole in
 * one head if a language ever writes it otherwise. */
export function comparisonHeads(): string[] {
  const line = t("This flight · Average · Best");
  const parts = line.split(" · ");
  return parts.length === 3 ? parts : [line, "", ""];
}

type TableProps = {
  head: string[];
  rows: string[][];
  testID: string;
};

/** A first column of words or times, then the numbers on the right. */
function Table({ head, rows, testID }: TableProps) {
  return (
    <View style={styles.table} testID={testID}>
      <View style={styles.tableRow}>
        {head.map((cell, i) => (
          <Text
            key={i}
            style={[styles.headCell, i === 0 ? styles.firstCell : styles.numberCell]}
          >
            {cell}
          </Text>
        ))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={styles.tableRow}>
          {row.map((cell, i) => (
            <Text
              key={i}
              style={[styles.cell, i === 0 ? styles.firstCell : styles.numberCell]}
            >
              {cell}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

function Section({
  title,
  testID,
  children,
}: {
  title: string;
  testID: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section} testID={testID}>
      <Text style={styles.heading} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function XcSection({ xc }: { xc: XcScore }) {
  return (
    <Section title={t("XC score")} testID="analysis-xc">
      <Text style={styles.big}>
        {t("{points} pt", { points: pointsText(xc.points) })}
      </Text>
      <Text style={styles.line}>{xcKindText(xc)}</Text>
      <Text style={styles.note}>
        {t("Calculated on your phone · not an official score")}
      </Text>
    </Section>
  );
}

function ThermalsSection({
  analysis,
  units,
}: {
  analysis: Analysis;
  units: FlightUnits;
}) {
  const vario = UNIT_LABEL[units.vario];
  const alt = UNIT_LABEL[units.altitude];
  return (
    <Section title={t("Thermals")} testID="analysis-thermals">
      <Text style={styles.line}>
        {t("{percent} of the time in thermals", {
          percent: `${Math.round(analysis.thermalShare * 100)}%`,
        })}
      </Text>
      <View style={styles.pairs}>
        <View style={styles.pair}>
          <Text style={styles.pairLabel}>{t("Best climb")}</Text>
          <Text style={styles.pairValue}>
            {`${varioText(analysis.bestClimbMps, units.vario)} ${vario}`}
          </Text>
        </View>
        <View style={styles.pair}>
          <Text style={styles.pairLabel}>{t("Max altitude")}</Text>
          <Text style={styles.pairValue}>
            {`${altitudeText(analysis.maxAltM, units.altitude)} ${alt}`}
          </Text>
        </View>
      </View>
      <Table
        testID="analysis-thermals-table"
        head={["", t("Average climb"), t("In · Out")]}
        rows={analysis.thermals.map((one) => [
          `${clockText(one.startMs)} · ${durationText(one.endMs - one.startMs)}`,
          `${varioText(one.avgClimbMps, units.vario)} ${vario}`,
          `${altitudeText(one.entryAltM, units.altitude)} · ${altitudeText(one.exitAltM, units.altitude)} ${alt}`,
        ])}
      />
    </Section>
  );
}

function GlidesSection({
  analysis,
  units,
}: {
  analysis: Analysis;
  units: FlightUnits;
}) {
  const distances = appUnits();
  return (
    <Section title={t("Glides")} testID="analysis-glides">
      <Table
        testID="analysis-glides-table"
        head={["", t("Distance"), t("Speed"), t("Glide ratio")]}
        rows={analysis.glides.map((one) => [
          `${clockText(one.startMs)} · ${durationText(one.endMs - one.startMs)}`,
          `${distanceText(one.distanceM, distances)} ${distanceUnit(one.distanceM, distances)}`,
          `${speedText(one.speedMps, units.speed)} ${UNIT_LABEL[units.speed]}`,
          glideText(one.ld),
        ])}
      />
    </Section>
  );
}

function SameTakeoffSection({
  comparison,
  units,
}: {
  comparison: Comparison;
  units: FlightUnits;
}) {
  const row = (label: string, write: (one: FlightNumbers) => string) => [
    label,
    write(comparison.flight),
    write(comparison.average),
    write(comparison.best),
  ];
  return (
    <Section title={t("Same takeoff")} testID="analysis-same-takeoff">
      <Table
        testID="analysis-same-takeoff-table"
        head={["", ...comparisonHeads()]}
        rows={[
          row(t("Flight time"), (one) => durationText(one.durationS * 1000)),
          row(
            t("Max altitude"),
            (one) =>
              `${altitudeText(one.maxAltM, units.altitude)} ${UNIT_LABEL[units.altitude]}`,
          ),
          row(
            t("Average climb"),
            (one) =>
              `${varioText(one.avgClimbMps, units.vario)} ${UNIT_LABEL[units.vario]}`,
          ),
          row(t("XC score"), (one) => pointsText(one.xcPoints)),
        ]}
      />
    </Section>
  );
}

export function FlightAnalysisPage({
  visible,
  onClose,
  fixes,
  points = NO_POINTS,
  units: given,
  compare = compareOnPhone,
}: Props) {
  // The app has the provider; a page tested alone does not.
  const insets = useContext(SafeAreaInsetsContext) ?? { top: 0, bottom: 0 };
  const units = useMemo(() => given ?? loadFlightPrefs(appUnits()).units, [given]);
  // What is worked on while the page is open; each answer says which, so
  // an answer for a page closed or another flight is not shown.
  const job = useMemo(
    () => (visible ? { fixes, points } : null),
    [visible, fixes, points],
  );
  const [worked, setWorked] = useState<(Worked & { job: object }) | null>(null);
  const [compared, setCompared] = useState<{
    job: object;
    found: Comparison | null;
  } | null>(null);
  const [cursor, setCursor] = useState<{ job: object; atMs: number } | null>(null);

  useEffect(() => {
    if (job === null) {
      return undefined;
    }
    const { fixes: kept, points: only } = job;
    let live = true;
    let second: ReturnType<typeof setTimeout> | undefined;
    // The analysis and the score after the first frame, «Same takeoff» (up
    // to 20 flights read and scored) after them.
    const first = setTimeout(() => {
      const analysis = kept === null ? null : analysisOf(kept);
      const xc = xcScoreOf(kept === null ? only : kept.map((fix) => fix.point));
      if (!live) {
        return;
      }
      setWorked({ job, analysis, xc });
      if (kept !== null && kept.length >= 2) {
        second = setTimeout(() => {
          const found = compare(activityKey(kept[0]), kept);
          if (live) {
            setCompared({ job, found });
          }
        }, 0);
      }
    }, 0);
    return () => {
      live = false;
      clearTimeout(first);
      if (second !== undefined) {
        clearTimeout(second);
      }
    };
  }, [job, compare]);

  const shown = worked !== null && worked.job === job ? worked : null;
  const comparison = compared !== null && compared.job === job ? compared.found : null;
  const cursorMs = cursor !== null && cursor.job === job ? cursor.atMs : null;
  const setCursorMs = (atMs: number) => {
    if (job !== null) {
      setCursor({ job, atMs });
    }
  };
  const analysis = shown?.analysis ?? null;
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      supportedOrientations={["portrait"]}
    >
      <View style={[styles.page, { paddingTop: insets.top }]} testID="flight-analysis">
        <View style={styles.bar}>
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            {t("Flight analysis")}
          </Text>
          <Pressable
            style={styles.done}
            onPress={onClose}
            accessibilityRole="button"
            hitSlop={space.sm}
            testID="flight-analysis-done"
          >
            <Text style={styles.doneText}>{t("Done")}</Text>
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + space.xl },
          ]}
        >
          {shown === null ? (
            <ActivityIndicator color={color.textMuted} testID="flight-analysis-busy" />
          ) : (
            <>
              {analysis !== null && (
                <FlightCharts
                  samples={analysis.samples}
                  units={units}
                  cursorMs={cursorMs}
                  onCursor={setCursorMs}
                />
              )}
              {shown.xc !== null && <XcSection xc={shown.xc} />}
              {fixes === null && (
                <Text style={styles.note} testID="flight-analysis-points-only">
                  {t(
                    "Full analysis for flights recorded from this version or imported from IGC",
                  )}
                </Text>
              )}
              {analysis !== null && analysis.thermals.length > 0 && (
                <ThermalsSection analysis={analysis} units={units} />
              )}
              {analysis !== null && analysis.glides.length > 0 && (
                <GlidesSection analysis={analysis} units={units} />
              )}
              {comparison !== null && (
                <SameTakeoffSection comparison={comparison} units={units} />
              )}
              {fixes !== null && <FlightExport fixes={fixes} />}
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  done: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  doneText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  content: {
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  section: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  heading: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  big: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  line: {
    color: color.text,
    fontSize: fontSize.body,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  pairs: {
    flexDirection: "row",
    gap: space.sm,
  },
  pair: {
    flex: 1,
    gap: 2,
  },
  pairLabel: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  pairValue: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
    fontVariant: ["tabular-nums"],
  },
  table: {
    gap: space.xs,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.sm,
  },
  headCell: {
    color: color.textMuted,
    fontSize: fontSize.detail,
  },
  cell: {
    color: color.text,
    fontSize: fontSize.small,
    fontVariant: ["tabular-nums"],
  },
  firstCell: {
    flex: 1.3,
  },
  numberCell: {
    flex: 1,
    textAlign: "right",
  },
});
