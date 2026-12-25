import type { MatchPitch } from "@shaperoute/shared-types";
import { useMemo } from "react";
import { type DimensionValue, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import type { TrackFix } from "../navigation/trackRecorder";
import { matchHeat } from "../theme/matchHeat";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import type { LiveHalf } from "./matchState";
import { frameOf, HEAT_COLUMNS, HEAT_ROWS, heatOf } from "./pitchMap";

/**
 * «Where you played» (TASK-552 part B5b, ADR-0436, part 0 choice 7): the
 * pitch with its lines, the long side across, and over it the zones where
 * the player spent the halves, more colour for more time. Drawn with plain
 * views on the pitch's own proportions: no map, no new library. The lines
 * (halfway, centre circle, the two areas) keep the proportions of a pitch
 * of eleven on any pitch: they say which way it lies, not its measures.
 */

// A pitch of eleven, 105 by 68 m: the centre circle 9.15 m across its
// radius, the areas 16.5 m deep and 40.3 m wide.
const CIRCLE = (2 * 9.15) / 105;
const AREA_DEEP = 16.5 / 105;
const AREA_WIDE = 40.3 / 68;
/** The palest zone with time in it, and the deepest. */
const LEAST_OPACITY = 0.15;
const MOST_OPACITY = 0.9;

type Props = {
  pitch: MatchPitch;
  fixes: readonly TrackFix[];
  halves: readonly LiveHalf[];
};

type CellsProps = {
  pitch: MatchPitch;
  /** The time in each zone, row by row from the top as drawn: milliseconds
   * here, seconds as kept with the match; only their shares count. */
  cells: readonly number[];
};

function pct(share: number): DimensionValue {
  return `${Math.round(share * 10000) / 100}%`;
}

export function PitchHeat({ pitch, fixes, halves }: Props) {
  const cells = useMemo(
    () => heatOf(frameOf(pitch.corners), fixes, halves).cells,
    [pitch, fixes, halves],
  );
  return <PitchHeatCells pitch={pitch} cells={cells} />;
}

/** The pitch and its zones from a heat map already worked out: the one
 * kept with a match, on its activity page (part B5e). */
export function PitchHeatCells({ pitch, cells }: CellsProps) {
  const frame = useMemo(() => frameOf(pitch.corners), [pitch]);
  const most = Math.max(0, ...cells);
  const tall = frame.length / frame.width;
  return (
    <View style={styles.card} testID="pitch-heat">
      <Text style={styles.title} accessibilityRole="header">
        {t("Where you played")}
      </Text>
      <View
        style={[styles.pitch, { aspectRatio: tall }]}
        accessible
        accessibilityLabel={t("Where you played")}
      >
        {most > 0 &&
          cells.map((ms, i) =>
            ms === 0 ? null : (
              <View
                key={i}
                testID={`pitch-heat-zone-${i}`}
                style={[
                  styles.zone,
                  {
                    left: pct((i % HEAT_COLUMNS) / HEAT_COLUMNS),
                    top: pct(Math.floor(i / HEAT_COLUMNS) / HEAT_ROWS),
                    width: pct(1 / HEAT_COLUMNS),
                    height: pct(1 / HEAT_ROWS),
                    opacity:
                      LEAST_OPACITY + (MOST_OPACITY - LEAST_OPACITY) * (ms / most),
                  },
                ]}
              />
            ),
          )}
        <View style={styles.halfway} />
        <View
          style={[
            styles.circle,
            {
              width: pct(CIRCLE),
              left: pct(0.5 - CIRCLE / 2),
              top: pct(0.5 - (CIRCLE * tall) / 2),
            },
          ]}
        />
        <View
          style={[
            styles.area,
            styles.areaLeft,
            {
              width: pct(AREA_DEEP),
              height: pct(AREA_WIDE),
              top: pct((1 - AREA_WIDE) / 2),
            },
          ]}
        />
        <View
          style={[
            styles.area,
            styles.areaRight,
            {
              width: pct(AREA_DEEP),
              height: pct(AREA_WIDE),
              top: pct((1 - AREA_WIDE) / 2),
            },
          ]}
        />
      </View>
    </View>
  );
}

const LINE = StyleSheet.hairlineWidth * 2;

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
  },
  title: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  pitch: {
    width: "100%",
    overflow: "hidden",
    borderRadius: radius.sm,
    borderWidth: LINE,
    borderColor: color.textFaint,
    backgroundColor: color.surface,
  },
  zone: {
    position: "absolute",
    backgroundColor: matchHeat,
  },
  halfway: {
    position: "absolute",
    left: "50%",
    top: 0,
    bottom: 0,
    width: LINE,
    backgroundColor: color.textFaint,
  },
  circle: {
    position: "absolute",
    aspectRatio: 1,
    borderRadius: radius.pill,
    borderWidth: LINE,
    borderColor: color.textFaint,
  },
  area: {
    position: "absolute",
    borderWidth: LINE,
    borderColor: color.textFaint,
  },
  areaLeft: {
    left: -LINE,
  },
  areaRight: {
    right: -LINE,
  },
});
