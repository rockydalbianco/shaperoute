import type { Activity, RunActivity } from "@shaperoute/shared-types";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";

import { clockLabel } from "../navigation/freeRun";
import { isPaddle, PADDLE_PACE_M, per500S } from "../navigation/paddle";
import { distanceLabel } from "../navigation/phrases";
import { isRide, speedNumber } from "../navigation/ride";
import { useRunControl } from "../navigation/runControl";
import { useRunSeen } from "../navigation/runSeen";
import { skiedDay, trackEffort } from "../activities/trackEffort";
import { activeKcal } from "../body/energy";
import { useBody } from "../body/useBody";
import { climbM } from "../navigation/runMetrics";
import {
  aboutMinutes,
  averagePaceS,
  etaMs,
  lastKmS,
  paceClock,
  recentPaceS,
  STANDING_S_PER_KM,
} from "../navigation/runStats";
import {
  isSwim,
  per100S,
  SWIM_PACE_M,
  SWIM_STANDING_S_PER_KM,
} from "../navigation/swim";
import { activeMs, openPause, type Track } from "../navigation/trackRecorder";
import { DEFAULT_ACTIVITY, profileOf } from "../sports";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { tintOver } from "../ui/tint";
import { metresPer } from "../units/format";
import { paceUnit, perUnitS, runDistanceNumber, speedUnit } from "../units/runFormat";
import { inKnots, inNauticalMiles, isWaterSport } from "../water/waterSport";
import {
  KNOTS_UNIT,
  knotsNumber,
  NAUTICAL_MILES_UNIT,
  nauticalMilesNumber,
} from "../water/waterUnits";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";

/**
 * The numbers of a run in progress (TASK-164, TASK-169), the same with a
 * route and without one. Few of them under the map (`RunStrip`): how far,
 * the pace now and the time. All of them on the page of the data and while
 * the run is paused (`RunGrid`): also the average pace, the last kilometre,
 * the metres climbed and the energy. On a bike the speed in km/h takes the
 * place of every pace (TASK-216). With miles (TASK-182) the distance is in
 * miles, the paces are a mile's, the last mile takes the place of the last
 * kilometre and the speed is in mph; the metres climbed stay metres. On the
 * water (TASK-251) the speed takes the place of the pace now and of the
 * average pace, as on a bike, and the pace is a paddler's: the average time
 * of 500 m and the last 500 m, with miles too, where a run has the last
 * kilometre and the metres climbed, which a lake does not have. A swim
 * (TASK-323 D) is the paddle's with a swimmer's pace, of 100 m. Under sail,
 * on a windsurf and on a kite (TASK-533 part B) every speed is in knots,
 * with kilometres and with miles: the user's choice of 2026-12-02. Under
 * sail the distance is in nautical miles too, and on all four the metres
 * climbed are not shown, which the sea does not have (part B2b).
 */

/** The clock ticks once a second. */
export const TICK_MS = 1000;

/** No number yet: the pace before it means anything. */
export const NO_NUMBER = "–";

/** Now, again every `everyMs` while `on`. */
export function useNow(on: boolean, everyMs: number): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!on) {
      return;
    }
    // Read the moment it is turned on (TASK-254): the clock read at the
    // mount is as old as the screen, and the countdown would start from it.
    const tick = () => setNow(Date.now());
    tick();
    // Then stale for at most a tick: the clock never goes below 0:00.
    const timer = setInterval(tick, everyMs);
    return () => clearInterval(timer);
  }, [on, everyMs]);
  return now;
}

/** Along a route: the metres left, and the share of it done, 0 to 1. A
 * plan's day recorded freely (TASK-461 B2c) is one too, its metres of climb
 * for a hike to a climb (`climb`). */
export type RouteProgress = { remainingM: number; done: number; climb?: boolean };

export type RunNumbers = {
  /** "2.34": the kilometres, without their unit; with miles, the miles. */
  km: string;
  /** What the distance, the paces and the speeds are written in (TASK-182). */
  units: Units;
  /** On a bike (TASK-216): `average`, `recent` and `lastKm` are speeds. */
  ride: boolean;
  /** On the water (TASK-251): `average` and `recent` are speeds, `lastKm`
   * is the time of the last whole 500 m. */
  paddle: boolean;
  /** A swim (TASK-323 D): as `paddle`, `lastKm` the last whole 100 m. */
  swim: boolean;
  /** Under sail, on a windsurf, on a kite (TASK-533 part B): `average`,
   * `recent` and `lastKm` are speeds in knots, whatever `units`. Absent:
   * not in knots. */
  knots?: boolean;
  /** Under sail (TASK-533 part B2b): `km` is in nautical miles, whatever
   * `units`. Absent: in `units`. */
  nautical?: boolean;
  /** One of the four water sports (TASK-533 part B2b): no metres climbed
   * are shown. Absent: not on the water. */
  water?: boolean;
  /** "5:21", or NO_NUMBER before the pace means anything; on a bike
   * "24.3", in km/h. With miles, a mile's pace and mph. */
  average: string;
  recent: string;
  /** The last whole kilometre or, with miles, the last whole mile. */
  lastKm: string;
  /** "5:00": the average time of 500 m, a paddler's pace (TASK-251). */
  pace500: string;
  /** "2:05": the average time of 100 m, a swimmer's pace (TASK-323 D). */
  pace100: string;
  /** "12:34". */
  time: string;
  /** "42", metres, or NO_NUMBER when the phone gives no height. */
  climb: string;
  /** "187", kilocalories of the sport recorded (TASK-374; every activity
   * since TASK-424 part C2); null for one with no formula here: no tile. */
  energy: string | null;
  /** "3.2 km to go" and "about 17 min", along a route; with miles
   * "2.0 mi to go". */
  toGo: string | null;
  eta: string | null;
};

/**
 * The numbers of `track`, again every second while `live`: the GPS is on
 * and the run is not over. The clock waits during the countdown and during
 * a pause, and a run that is over stops it at its last fix. Along a route
 * of `activity` "cycling" the paces are speeds (TASK-216), and of
 * "paddling" speeds and a pace of 500 m (TASK-251). In the app's units, and
 * again when «Settings» changes them (TASK-182). With nobody to see them,
 * the app behind another or pocket mode on, the clock does not tick
 * (TASK-496): the numbers are those of the last fix, for the live link
 * that reads them, and the clock is read again as the screen is back.
 */
export function useRunNumbers(
  track: Track,
  live: boolean,
  route?: RouteProgress,
  activity?: Activity,
  /** The sport recorded, whose calories these are (TASK-424 part C2): a
   * day of skiing has a ride's speeds but its own energy. `activity` when
   * not given. */
  sport?: RunActivity,
): RunNumbers {
  const { phase } = useRunControl();
  const units = useUnits();
  const body = useBody();
  const pause = openPause(track);
  const ticking =
    live && pause === null && phase !== "countdown" && track.fixes.length > 0;
  const seen = useRunSeen(ticking);
  const now = useNow(ticking && seen, TICK_MS);
  const last = track.fixes[track.fixes.length - 1];
  const lastMs = last?.timeMs ?? 0;
  // Unseen, the time of the last fix. Seen, the clock, and never before
  // that fix: the clock read before the screen went is older than the run,
  // until its next tick.
  const at =
    pause !== null ? pause.fromMs : ticking && seen ? Math.max(now, lastMs) : lastMs;
  const ms = activeMs(track, at);
  const average = averagePaceS(track, ms);
  // A swimmer is slower than a walker and still swimming (TASK-323 D).
  const standing = isSwim(activity) ? SWIM_STANDING_S_PER_KM : STANDING_S_PER_KM;
  const recent = pause === null ? recentPaceS(track, at, standing) : null;
  // Every fix of the run, once per fix and not once per second.
  const ride = isRide(activity);
  const paddle = isPaddle(activity);
  const swim = isSwim(activity);
  // The sport recorded says it, not the numbers it borrows (a ride's).
  const knots = inKnots(sport);
  const nautical = inNauticalMiles(sport);
  const water = isWaterSport(sport);
  // The last whole kilometre; with miles, the last whole mile; on the
  // water, the last whole 500 m, or 100 m swum.
  const lastM = paddle ? PADDLE_PACE_M : swim ? SWIM_PACE_M : metresPer(units);
  const lastKm = useMemo(() => lastKmS(track, lastM), [track, lastM]);
  const climbed = useMemo(() => climbM(track), [track]);
  const energyOf: RunActivity = sport ?? activity ?? DEFAULT_ACTIVITY;
  // The descents of a day of skiing: once per fix, not once per second.
  const day = useMemo(() => skiedDay(energyOf, track), [energyOf, track]);
  const eta = route && route.climb !== true ? etaMs(route.remainingM, track, ms) : null;
  // The seconds of a kilometre or of a mile, as a pace or as a speed; in
  // knots, the speed of that kilometre or mile.
  const said = (seconds: number | null) =>
    seconds === null
      ? NO_NUMBER
      : knots
        ? knotsNumber(seconds > 0 ? metresPer(units) / seconds : 0)
        : ride || paddle || swim
          ? speedNumber(seconds)
          : paceClock(seconds);
  // A time as it is: the last 500 m, and the average of 500 m.
  const clock = (seconds: number | null) =>
    seconds === null ? NO_NUMBER : paceClock(seconds);
  // The track's paces are a kilometre's: with miles, a mile's.
  const perUnit = (secondsPerKm: number | null) =>
    secondsPerKm === null ? null : perUnitS(secondsPerKm, units);
  return {
    km: nautical
      ? nauticalMilesNumber(track.distanceM)
      : runDistanceNumber(track.distanceM, units),
    units,
    ride,
    paddle,
    swim,
    ...(knots ? { knots } : {}),
    ...(nautical ? { nautical } : {}),
    ...(water ? { water } : {}),
    average: said(perUnit(average)),
    recent: said(perUnit(recent)),
    lastKm: paddle || swim ? clock(lastKm) : said(lastKm),
    pace500: clock(average === null ? null : per500S(average)),
    pace100: clock(average === null ? null : per100S(average)),
    time: clockLabel(ms),
    climb: climbed === null ? NO_NUMBER : String(Math.round(climbed)),
    // None for a sport that counts no energy here (src/sports): the gym.
    energy:
      profileOf(energyOf).energy === undefined
        ? null
        : String(
            activeKcal(
              trackEffort(energyOf, track, ms / 1000, climbed, day),
              body,
              new Date(at).getFullYear(),
            ),
          ),
    toGo: route
      ? route.climb === true
        ? t("{m} m of climb to go", { m: String(Math.round(route.remainingM)) })
        : t("{distance} to go", { distance: distanceLabel(route.remainingM, units) })
      : null,
    eta: eta === null ? null : aboutMinutes(eta),
  };
}

/** Whether `recent` and `average` are speeds: on a bike and on the water,
 * paddled or swum. */
function speeds(numbers: RunNumbers): boolean {
  return numbers.ride || numbers.paddle || numbers.swim;
}

/** The unit of a pace, or on a bike and on the water of a speed: "/km" and
 * "km/h" or, with miles, "/mi" and "mph"; "kn" for a sport in knots. */
export function unitOf(numbers: RunNumbers): string {
  if (numbers.knots === true) {
    return KNOTS_UNIT;
  }
  return speeds(numbers) ? speedUnit(numbers.units) : paceUnit(numbers.units);
}

/** What the distance is written in: "km" or "mi", "NM" under sail. */
export function distanceUnitOf(numbers: RunNumbers): string {
  return numbers.nautical === true ? NAUTICAL_MILES_UNIT : numbers.units;
}

/** The name of the last whole kilometre's tile or, with miles, of the last
 * whole mile's. */
function lastLabel(numbers: RunNumbers): string {
  if (numbers.units === "mi") {
    return t("Last mi");
  }
  return t("Last km");
}

/** Under the map, where the map is what is looked at: three numbers, the
 * distance first and largest (TASK-204), with no box around them. */
export function RunStrip({ numbers }: { numbers: RunNumbers }) {
  return (
    <View style={styles.strip}>
      <Metric
        label={t("Distance")}
        value={numbers.km}
        unit={distanceUnitOf(numbers)}
        lead
      />
      <View style={styles.divider} />
      <Metric
        label={speeds(numbers) ? t("Speed now") : t("Pace now")}
        value={numbers.recent}
        unit={unitOf(numbers)}
      />
      <View style={styles.divider} />
      <Metric label={t("Time")} value={numbers.time} />
    </View>
  );
}

/** A number of the strip: the value with its unit, its name under it. */
function Metric({
  label,
  value,
  unit,
  lead = false,
}: {
  label: string;
  value: string;
  unit?: string;
  /** The number looked for first: larger, and given more of the width. */
  lead?: boolean;
}) {
  return (
    <View
      style={[styles.metric, lead && styles.metricLead]}
      accessible
      accessibilityLabel={`${label}: ${value}${unit ? ` ${unit}` : ""}`}
    >
      <Value value={value} unit={unit} size={lead ? "lead" : "metric"} />
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** A value and, smaller beside it, its unit. */
function Value({
  value,
  unit,
  size,
  energy = false,
}: {
  value: string;
  unit?: string;
  size: "lead" | "metric" | "tile";
  /** Calories: in red, number and unit (TASK-424 part C3). */
  energy?: boolean;
}) {
  return (
    <View style={styles.valueRow}>
      {/* An hour and more is seven characters: smaller, never cut. */}
      <Text
        style={[
          styles.value,
          size === "lead" && styles.valueLead,
          energy && styles.energy,
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      {unit && <Text style={[styles.unit, energy && styles.energy]}>{unit}</Text>}
    </View>
  );
}

/** Every number but the distance, three to a row: beside the kilometres
 * on the page of the data, and under them while the run is paused. At the
 * end of an activity the tiles take the veil of its colour (`veil`,
 * TASK-523 part G1); without it they are as before. */
export function RunGrid({ numbers, veil }: { numbers: RunNumbers; veil?: string }) {
  return (
    <View style={styles.grid}>
      <View style={styles.tiles}>
        <Tile
          veil={veil}
          label={speeds(numbers) ? t("Speed now") : t("Pace now")}
          value={numbers.recent}
          unit={unitOf(numbers)}
        />
        <Tile
          veil={veil}
          label={speeds(numbers) ? t("Avg speed") : t("Avg pace")}
          value={numbers.average}
          unit={unitOf(numbers)}
        />
        <Tile veil={veil} label={t("Time")} value={numbers.time} />
      </View>
      {numbers.paddle ? (
        // On the water: a paddler's pace where a run has the last
        // kilometre and the metres climbed (TASK-251). Its unit is in the
        // name: beside the number it made the number smaller.
        <View style={styles.tiles}>
          <Tile veil={veil} label={t("Avg /500 m")} value={numbers.pace500} />
          <Tile veil={veil} label={t("Last 500 m")} value={numbers.lastKm} />
          {numbers.energy !== null && (
            <Tile
              veil={veil}
              label={t("Calories")}
              value={numbers.energy}
              unit="kcal"
              energy
            />
          )}
        </View>
      ) : numbers.swim ? (
        // A swim: a swimmer's pace, of 100 m (TASK-323 D), and its
        // calories (TASK-424 part C2).
        <View style={styles.tiles}>
          <Tile veil={veil} label={t("Avg /100 m")} value={numbers.pace100} />
          <Tile veil={veil} label={t("Last 100 m")} value={numbers.lastKm} />
          {numbers.energy !== null && (
            <Tile
              veil={veil}
              label={t("Calories")}
              value={numbers.energy}
              unit="kcal"
              energy
            />
          )}
        </View>
      ) : (
        <View style={styles.tiles}>
          <Tile
            veil={veil}
            label={lastLabel(numbers)}
            value={numbers.lastKm}
            unit={unitOf(numbers)}
          />
          {/* The sea has no climb (TASK-533 part B2b). */}
          {numbers.water !== true && (
            <Tile veil={veil} label={t("Elev. gain")} value={numbers.climb} unit="m" />
          )}
          {/* Each sport its own energy (TASK-374, ADR-0318): the tile is
              back on a bike, where the runner's formula had taken it off. */}
          {numbers.energy !== null && (
            <Tile
              veil={veil}
              label={t("Calories")}
              value={numbers.energy}
              unit="kcal"
              energy
            />
          )}
        </View>
      )}
    </View>
  );
}

/** How much of the route is run, and what is left of it. */
export function RouteBar({
  route,
  numbers,
}: {
  route: RouteProgress;
  numbers: RunNumbers;
}) {
  const percent = Math.round(route.done * 100);
  return (
    <View style={styles.route}>
      <View
        style={styles.bar}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
      >
        <View testID="route-done" style={[styles.done, { width: `${percent}%` }]} />
      </View>
      <View style={styles.left}>
        <Text style={styles.leftText}>{numbers.toGo}</Text>
        {numbers.eta !== null && <Text style={styles.leftText}>{numbers.eta}</Text>}
      </View>
    </View>
  );
}

export function Tile({
  label,
  value,
  unit,
  energy = false,
  veil,
}: {
  label: string;
  value: string;
  unit?: string;
  /** The calories: in red (TASK-424 part C3). */
  energy?: boolean;
  /** A colour laid over the tile as a veil (`tintOver`, TASK-523 part G1):
   * the end of an activity in its sport's colour. Without it, as before. */
  veil?: string;
}) {
  return (
    <View
      style={
        veil === undefined
          ? styles.tile
          : [styles.tile, { backgroundColor: tintOver(veil, color.background) }]
      }
      accessible
      accessibilityLabel={`${label}: ${value}${unit ? ` ${unit}` : ""}`}
    >
      <Value value={value} unit={unit} size="tile" energy={energy} />
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space.md,
  },
  metric: {
    flex: 1,
    gap: space.xs,
  },
  metricLead: {
    flex: 1.4,
  },
  // A thin line between two numbers, as tall as they are.
  divider: {
    alignSelf: "stretch",
    width: StyleSheet.hairlineWidth,
    backgroundColor: color.border,
  },
  grid: {
    gap: space.sm,
  },
  tiles: {
    flexDirection: "row",
    gap: space.sm,
  },
  tile: {
    flex: 1,
    gap: space.xs,
    paddingVertical: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    backgroundColor: color.background,
  },
  valueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.xs,
  },
  // Not the yellow: that is the route's and the main action's (ADR-0046).
  value: {
    flexShrink: 1,
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  valueLead: {
    fontSize: fontSize.display,
  },
  // The calories, in red wherever they are (TASK-424 part C3).
  energy: {
    color: color.energy,
  },
  unit: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  // Under the number, small and spaced: read after it, not before.
  label: {
    color: color.textMuted,
    fontSize: fontSize.label,
    fontWeight: fontWeight.semibold,
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  route: {
    gap: space.sm,
  },
  bar: {
    height: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    overflow: "hidden",
  },
  // The route, as far as it is run: the yellow is the route's.
  done: {
    height: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  left: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: space.md,
  },
  leftText: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
});
