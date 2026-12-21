import type { LatLon } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fetchWinds, type HourWinds, type Winds } from "../api/winds";
import { clockText } from "../air/flightUnits";
import { LEVEL_HEIGHT_M, MODEL_RUN, NO_WIND, windSpeedText } from "../air/WindCard";
import { t, tLater } from "../i18n";
import { color, fontSize, fontWeight, MIN_TAP_SIZE, space } from "../theme/tokens";
import { useUnits } from "../units/useUnits";

/**
 * The forecast wind aloft on a takeoff's card (TASK-609, ADR-0400
 * precisazione B): GET /winds for the takeoff's point from OpenStreetMap,
 * the same for everyone and not the phone's place, so it also works from
 * home. Today and tomorrow at 9, 12, 15 and 18 (the user's choice), at the
 * four levels of «Ready to fly», with the model's run and its credit.
 * Numbers and arrows only: never «flyable», «good» or «safe», and nothing
 * set against the way the takeoff faces.
 *
 * The answer stays in memory, never in winds.json: that one is the wind
 * of the flight, kept for the air, and a takeoff looked at from home must
 * not replace it. One request per takeoff and hour.
 */

export const TAKEOFF_WIND_TITLE = tLater("Forecast wind aloft");
export const TAKEOFF_WIND_NOTICE = tLater(
  "A model's forecast, not a measurement: the decision to fly is yours.",
);
/** The hours of the day shown, local time (the user's choice). */
export const DAY_HOURS: readonly number[] = [9, 12, 15, 18];
/** A row of the model stands for an hour this close: ECMWF has one every
 * 3 hours, on UTC, so 9:00 in Italy is its 10:00. Its own time is shown. */
export const SLOT_REACH_MS = 90 * 60_000;

export type WindDay = { day: "today" | "tomorrow"; hours: HourWinds[] };

function hourStartMs(ms: number): number {
  const at = new Date(ms);
  at.setMinutes(0, 0, 0);
  return at.getTime();
}

/** Today's hours still to come (from the hour now on) and tomorrow's, each
 * the model's row nearest to it; a day without rows is left out. */
export function windDays(winds: Winds, nowMs: number): WindDay[] {
  const now = new Date(nowMs);
  const from = hourStartMs(nowMs);
  const days: WindDay[] = [];
  (["today", "tomorrow"] as const).forEach((day, offset) => {
    const picked: HourWinds[] = [];
    for (const hour of DAY_HOURS) {
      const slot = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + offset,
        hour,
      ).getTime();
      if (slot < from) {
        continue;
      }
      let best: HourWinds | null = null;
      let bestGap = Infinity;
      for (const row of winds.hours) {
        const gap = Math.abs(Date.parse(row.time) - slot);
        if (gap <= SLOT_REACH_MS && gap < bestGap) {
          best = row;
          bestGap = gap;
        }
      }
      if (best !== null && !picked.includes(best)) {
        picked.push(best);
      }
    }
    if (picked.length > 0) {
      days.push({ day, hours: picked });
    }
  });
  return days;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** The run's time: «06:00» today, «Yesterday 18:00», else with its date. */
export function runText(runIso: string, nowMs: number): string {
  const runMs = Date.parse(runIso);
  const run = new Date(runMs);
  const clock = clockText(runMs);
  const now = new Date(nowMs);
  if (sameDay(run, now)) {
    return clock;
  }
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (sameDay(run, yesterday)) {
    return `${t("Yesterday")} ${clock}`;
  }
  const two = (n: number) => String(n).padStart(2, "0");
  return `${run.getFullYear()}-${two(run.getMonth() + 1)}-${two(run.getDate())} ${clock}`;
}

type Kept = { siteId: number; hourMs: number; winds: Winds };
const asked = new Map<number, Kept>();

/** For the tests: as if the app had just started. */
export function forgetTakeoffWinds(): void {
  asked.clear();
}

type Shown = { kind: "loading" } | { kind: "none" } | { kind: "ok"; winds: Winds };

type Props = {
  siteId: number;
  place: LatLon;
  baseUrl: string;
  fetchFn?: typeof fetch;
  nowMs?: number;
};

export function TakeoffWind({ siteId, place, baseUrl, fetchFn, nowMs }: Props) {
  // The hours from when the card opened: Date.now() is no render's.
  const [openedMs] = useState(() => Date.now());
  const at = nowMs ?? openedMs;
  const units = useUnits();
  const [attempt, setAttempt] = useState(0);
  const [shown, setShown] = useState<{ key: string; value: Shown } | null>(null);
  const key = `${siteId}-${attempt}`;
  const hourMs = hourStartMs(at);
  const kept = asked.get(siteId);
  // Opened again within the same hour: the answer already asked for.
  const keptWinds = kept !== undefined && kept.hourMs === hourMs ? kept.winds : null;
  const value: Shown =
    keptWinds !== null
      ? { kind: "ok", winds: keptWinds }
      : shown?.key === key
        ? shown.value
        : { kind: "loading" };
  const [lat, lon] = place;
  const needed = keptWinds === null;

  useEffect(() => {
    if (!needed) {
      return;
    }
    let alive = true;
    (async () => {
      const answer = await fetchWinds(baseUrl, [lat, lon], { fetchFn });
      if (answer.kind === "ok") {
        asked.set(siteId, { siteId, hourMs, winds: answer.value });
      }
      if (alive) {
        setShown({
          key,
          value:
            answer.kind === "ok"
              ? { kind: "ok", winds: answer.value }
              : { kind: "none" },
        });
      }
    })();
    return () => {
      alive = false;
    };
  }, [siteId, lat, lon, baseUrl, fetchFn, key, hourMs, needed]);

  const days = value.kind === "ok" ? windDays(value.winds, at) : [];
  return (
    <View style={styles.box} testID="takeoff-wind">
      <Text style={styles.heading} accessibilityRole="header">
        {t(TAKEOFF_WIND_TITLE)}
      </Text>
      {value.kind === "loading" ? null : value.kind === "none" || days.length === 0 ? (
        <>
          <Text style={styles.muted} testID="takeoff-wind-none">
            {t(NO_WIND)}
          </Text>
          {value.kind === "none" && (
            <Pressable
              style={styles.button}
              onPress={() => setAttempt((n) => n + 1)}
              accessibilityRole="button"
              testID="takeoff-wind-retry"
            >
              <Text style={styles.buttonText}>{t("Try again")}</Text>
            </Pressable>
          )}
        </>
      ) : (
        <>
          {days.map(({ day, hours }) => (
            <View key={day} style={styles.day} testID={`takeoff-wind-${day}`}>
              <View style={styles.row}>
                <Text style={[styles.cell, styles.time, styles.dayName]}>
                  {day === "today" ? t("Today") : t("Tomorrow")}
                </Text>
                {value.winds.levels.map((hpa) => (
                  <Text key={hpa} style={[styles.cell, styles.head]}>
                    {`${hpa} hPa\n≈${LEVEL_HEIGHT_M[hpa] ?? "?"} m`}
                  </Text>
                ))}
              </View>
              {hours.map((hour) => (
                <View key={hour.time} style={styles.row} testID="takeoff-wind-hour">
                  <Text style={[styles.cell, styles.time]}>
                    {clockText(Date.parse(hour.time))}
                  </Text>
                  {hour.winds.map((wind) => (
                    <View
                      key={wind.hpa}
                      style={[styles.cell, styles.wind]}
                      accessibilityLabel={
                        wind.from_deg === null
                          ? "–"
                          : `${wind.from_deg}° ${windSpeedText(wind.speed_ms, units)}`
                      }
                    >
                      {wind.from_deg !== null ? (
                        // Where the wind goes: from north, pointing down.
                        <Text
                          style={[
                            styles.arrow,
                            { transform: [{ rotate: `${wind.from_deg}deg` }] },
                          ]}
                        >
                          ↓
                        </Text>
                      ) : null}
                      <Text style={styles.speed}>
                        {windSpeedText(wind.speed_ms, units)}
                      </Text>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          ))}
          <Text style={styles.small}>{units === "mi" ? "mph" : "km/h"}</Text>
          <Text style={styles.small} testID="takeoff-wind-run">
            {t(MODEL_RUN, {
              source: value.winds.attribution,
              time: runText(value.winds.run, at),
            })}
          </Text>
          <Text style={styles.small} testID="takeoff-wind-notice">
            {t(TAKEOFF_WIND_NOTICE)}
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.xs },
  heading: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    marginTop: space.sm,
  },
  day: { gap: space.xs },
  row: { flexDirection: "row", alignItems: "center" },
  cell: { flex: 1, textAlign: "center" },
  time: {
    flex: 0.8,
    color: color.textMuted,
    fontSize: fontSize.small,
    textAlign: "left",
  },
  dayName: { color: color.text, fontWeight: fontWeight.semibold },
  head: { color: color.textMuted, fontSize: fontSize.small },
  wind: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
  },
  arrow: { color: color.text, fontSize: fontSize.body, fontWeight: fontWeight.bold },
  speed: { color: color.text, fontSize: fontSize.body, fontVariant: ["tabular-nums"] },
  muted: { color: color.textMuted, fontSize: fontSize.body },
  small: { color: color.textMuted, fontSize: fontSize.small },
  button: { minHeight: MIN_TAP_SIZE, justifyContent: "center" },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
});
