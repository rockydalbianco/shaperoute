import type { CourtHeatSport, MatchPitch } from "@shaperoute/shared-types";
import { type DimensionValue, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import type { TrackFix } from "../navigation/trackRecorder";
import { matchHeat } from "../theme/matchHeat";
import {
  color,
  fontSize,
  fontWeight,
  type Palette,
  radius,
  space,
} from "../theme/tokens";
import { contrastOf, INK_CONTRAST, tintOver } from "../ui/tint";
import { CourtCorners } from "./CourtCorners";
import {
  COURT_HEAT_GRID,
  COURT_SIZE_M,
  type CourtKept,
  halvesOf,
  sharesOf,
  type TimedPeriod,
  withCourt,
} from "./courtMap";
import { useCourt } from "./useCourt";

/**
 * «Where you played» on a court of basketball or tennis (TASK-552 part J2,
 * ADR-0436, the user's «Sì, così» of 2026-12-17): half the court with its
 * lines, the net (or the half-way line) on the right, the two ends brought
 * onto it, a few large zones with the share of the time written in each,
 * more colour for more time, and under it «Both ends in one half». Drawn
 * with plain views on the proportions of a court by the rules: the lines
 * say which way it lies, not its measures.
 */

/** The palest zone with time in it, and the deepest. */
const LEAST_OPACITY = 0.15;
const MOST_OPACITY = 0.8;

// Half a tennis court, 11.885 by 10.97 m: the singles lines 1.37 m in, the
// service line 6.40 m from the net. Half a basketball court, 14 by 15 m:
// the key 5.8 m deep and 4.9 m wide, the centre circle 1.8 m across its
// radius.
const TENNIS_ALLEY = 1.37 / 10.97;
const TENNIS_SERVICE = 1 - 6.4 / 11.885;
const BASKET_KEY_DEEP = 5.8 / 14;
const BASKET_KEY_WIDE = 4.9 / 15;
const BASKET_CIRCLE = 1.8 / 14;

function pct(share: number): DimensionValue {
  return `${Math.round(share * 10000) / 100}%`;
}

/** How much of the heat's colour a zone has, for its time beside the most
 * of any zone: none with no time in it. */
export function zoneStrength(value: number, most: number): number {
  return most > 0 && value > 0
    ? LEAST_OPACITY + (MOST_OPACITY - LEAST_OPACITY) * (value / most)
    : 0;
}

/** What `shareInkOn` looks at of a tone: the court's ground and the inks. */
type ShareGrounds = Pick<Palette, "surface" | "text" | "onAccent" | "onBadge">;

/**
 * The colour to write a zone's share in (TASK-666, ADR-0485): the text's,
 * as everywhere, where it reads as words on the zone's own colour
 * (`INK_CONTRAST`), and where it does not, the app's dark or its white for
 * words on a colour, whichever reads better there. The zone's colour is
 * the heat laid over the court at the zone's `strength`, so the pale zones
 * and the empty ones stay as they were, and the zones with the most time,
 * where the text's colour had as little as 2:1 in the dark tone, are
 * written in the dark. Halfway between the two inks neither can keep
 * 4.5:1 (they are 19.9:1 apart): there the share keeps 4.4:1, in every
 * tone at every step (`CourtHeat.test.tsx`).
 */
export function shareInkOn(
  strength: number,
  palette: ShareGrounds = color,
  heat: string = matchHeat,
): string {
  const zone = tintOver(heat, palette.surface, strength);
  if (contrastOf(palette.text, zone) >= INK_CONTRAST) {
    return palette.text;
  }
  return contrastOf(palette.onAccent, zone) >= contrastOf(palette.onBadge, zone)
    ? palette.onAccent
    : palette.onBadge;
}

type CellsProps = {
  sport: CourtHeatSport;
  /** The time in each zone, row by row from the top as drawn: seconds as
   * kept with the match; only their shares count. */
  cells: readonly number[];
};

/** The half court and its zones from a heat map already worked out: the
 * one kept with a match, here and on its page (part J3). */
export function CourtHeatCells({ sport, cells }: CellsProps) {
  const { columns, rows } = COURT_HEAT_GRID[sport];
  const [long, short] = COURT_SIZE_M[sport];
  const wide = long / 2 / short;
  const most = Math.max(0, ...cells);
  const shares = sharesOf(cells);
  return (
    <View style={styles.card} testID="court-heat">
      <Text style={styles.title} accessibilityRole="header">
        {t("Where you played")}
      </Text>
      <View
        style={[styles.court, { aspectRatio: wide }]}
        accessible
        accessibilityLabel={t("Where you played")}
      >
        {sport === "tennis" ? <TennisLines /> : <BasketLines wide={wide} />}
        {cells.map((value, i) => {
          const strength = zoneStrength(value, most);
          const ink = shareInkOn(strength);
          return (
            <View
              key={i}
              testID={`court-heat-zone-${i}`}
              style={[
                styles.zone,
                {
                  left: pct((i % columns) / columns),
                  top: pct(Math.floor(i / columns) / rows),
                  width: pct(1 / columns),
                  height: pct(1 / rows),
                },
              ]}
            >
              {strength > 0 && <View style={[styles.fill, { opacity: strength }]} />}
              {most > 0 && (
                <Text
                  style={
                    ink === color.text ? styles.share : [styles.share, { color: ink }]
                  }
                >{`${shares[i]}%`}</Text>
              )}
            </View>
          );
        })}
      </View>
      <Text style={styles.note}>{t("Both ends in one half")}</Text>
    </View>
  );
}

function TennisLines() {
  return (
    <>
      <View style={[styles.line, styles.across, { top: pct(TENNIS_ALLEY) }]} />
      <View style={[styles.line, styles.across, { bottom: pct(TENNIS_ALLEY) }]} />
      <View
        style={[
          styles.line,
          styles.down,
          {
            left: pct(TENNIS_SERVICE),
            top: pct(TENNIS_ALLEY),
            bottom: pct(TENNIS_ALLEY),
          },
        ]}
      />
      <View
        style={[styles.line, styles.across, { top: "50%", left: pct(TENNIS_SERVICE) }]}
      />
      <View style={[styles.line, styles.net]} />
    </>
  );
}

function BasketLines({ wide }: { wide: number }) {
  return (
    <>
      <View
        style={[
          styles.key,
          {
            width: pct(BASKET_KEY_DEEP),
            height: pct(BASKET_KEY_WIDE),
            top: pct((1 - BASKET_KEY_WIDE) / 2),
          },
        ]}
      />
      <View
        style={[
          styles.circle,
          {
            width: pct(2 * BASKET_CIRCLE),
            right: pct(-BASKET_CIRCLE),
            top: pct(0.5 - BASKET_CIRCLE * wide),
          },
        ]}
      />
      <View style={[styles.line, styles.net]} />
    </>
  );
}

type Props<T extends CourtKept> = {
  sport: string;
  match: T;
  update: (change: (match: T) => T) => void;
  fixes: readonly TrackFix[];
  periods: readonly TimedPeriod[];
  fetchFn?: typeof fetch;
  /** The court matches on (courtOn.ts); the tests give it. */
  on?: boolean;
};

/**
 * The end of a match's court: its heat map, two taps on its corners when
 * OpenStreetMap has none or does not answer, or nothing (padel, a poor
 * GPS, signed out, the court matches off).
 */
export function CourtWhere<T extends CourtKept>({
  sport,
  match,
  update,
  fixes,
  periods,
  fetchFn,
  on,
}: Props<T>) {
  const shown = useCourt(sport, match, update, fixes, periods, fetchFn, on);
  if (shown === "heat" && (sport === "tennis" || sport === "basketball")) {
    const cells =
      match.heat ??
      new Array<number>(
        COURT_HEAT_GRID[sport].columns * COURT_HEAT_GRID[sport].rows,
      ).fill(0);
    return <CourtHeatCells sport={sport} cells={cells} />;
  }
  if (shown === "taps" && (sport === "tennis" || sport === "basketball")) {
    return (
      <CourtCorners
        sport={sport}
        fixes={fixes}
        halves={halvesOf(periods)}
        onCourt={(court: MatchPitch) => update((before) => withCourt(before, court))}
      />
    );
  }
  return null;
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
  court: {
    width: "100%",
    overflow: "hidden",
    borderRadius: radius.sm,
    borderWidth: LINE,
    borderColor: color.textFaint,
    backgroundColor: color.surface,
  },
  zone: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  fill: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: matchHeat,
  },
  share: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  line: {
    position: "absolute",
    backgroundColor: color.textFaint,
  },
  across: {
    left: 0,
    right: 0,
    height: LINE,
  },
  down: {
    width: LINE,
  },
  net: {
    right: 0,
    top: 0,
    bottom: 0,
    width: LINE * 2,
  },
  key: {
    position: "absolute",
    left: -LINE,
    borderWidth: LINE,
    borderColor: color.textFaint,
  },
  circle: {
    position: "absolute",
    aspectRatio: 1,
    borderRadius: radius.pill,
    borderWidth: LINE,
    borderColor: color.textFaint,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.detail,
  },
});
