import type { LatLon } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { clockText } from "../air/flightUnits";
import { MODEL_RUN } from "../air/WindCard";
import { t, tLater } from "../i18n";
import { useCurrentPosition } from "../location/useCurrentPosition";
import { color, font, fontSize, fontWeight, radius, space } from "../theme/tokens";
import {
  hoursFrom,
  refreshSurfaceWinds,
  useSurfaceWinds,
  windKnots,
} from "./surfaceWind";
import { KNOTS_UNIT } from "./waterUnits";

/**
 * The «Wind» card of «Today» on the water (TASK-533 part D2, ADR-0428
 * scelta 4 and precisazione D): the wind 10 m above the water for the next
 * hours, in knots, where it comes from as an arrow, the strongest gust of
 * the hour before, and the model's run with its credit. From our server's
 * `winds` job (GET /winds/surface), for where the phone is rounded to about
 * a kilometre, or for `place` (a spot). Numbers and arrows only: never
 * «good», «safe» or «go out».
 */

export const WIND_CARD_TITLE = tLater("Wind");
export const NO_SURFACE_WIND = tLater("Wind not available");
export const GUSTS = tLater("Gusts {speed}");
/** Hours shown, from the one now. */
export const SURFACE_HOURS_SHOWN = 8;

type Props = {
  /** A spot's place; without it, where the phone is. */
  place?: LatLon | null;
  nowMs?: number;
};

export function SurfaceWindCard({ place, nowMs }: Props) {
  const { position } = useCurrentPosition();
  const where = place ?? (position.status === "ok" ? position.point : null);
  return <WindHours where={where} nowMs={nowMs} />;
}

/**
 * The same card for a spot of the map of spots (TASK-533 part E): only the
 * spot's place, the phone's is never read nor asked.
 */
export function SpotWindCard({ place, nowMs }: { place: LatLon; nowMs?: number }) {
  return <WindHours where={place} nowMs={nowMs} />;
}

function WindHours({ where, nowMs }: { where: LatLon | null; nowMs?: number }) {
  // The hours from when the page opened: Date.now() is no render's.
  const [openedMs] = useState(() => Date.now());
  const at = nowMs ?? openedMs;
  const kept = useSurfaceWinds(where);
  useEffect(() => {
    if (where !== null) {
      void refreshSurfaceWinds(where, Date.now());
    }
    // Once a place: a new reading of the same place asks nothing more.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [where?.[0], where?.[1]]);
  const winds = kept?.winds ?? null;
  const hours = winds === null ? [] : hoursFrom(winds, at, SURFACE_HOURS_SHOWN);
  return (
    <View style={styles.card} testID="surface-wind-card">
      <Text style={styles.title} accessibilityRole="header">
        {t(WIND_CARD_TITLE)}
      </Text>
      {winds === null || hours.length === 0 ? (
        <Text style={styles.muted} testID="surface-wind-none">
          {t(NO_SURFACE_WIND)}
        </Text>
      ) : (
        <>
          {hours.map((hour) => {
            const speed = `${windKnots(hour.speed_ms)} ${KNOTS_UNIT}`;
            return (
              <View
                key={hour.time}
                style={styles.row}
                testID="surface-wind-hour"
                accessible
                accessibilityLabel={[
                  clockText(Date.parse(hour.time)),
                  `${Math.round(hour.from_deg)}° ${speed}`,
                  hour.gust_ms === null
                    ? null
                    : t(GUSTS, { speed: `${windKnots(hour.gust_ms)} ${KNOTS_UNIT}` }),
                ]
                  .filter((part) => part !== null)
                  .join(", ")}
              >
                <Text style={styles.time}>{clockText(Date.parse(hour.time))}</Text>
                {/* Where the wind goes: from north, pointing down. */}
                <Text
                  style={[
                    styles.arrow,
                    { transform: [{ rotate: `${Math.round(hour.from_deg)}deg` }] },
                  ]}
                >
                  ↓
                </Text>
                <Text style={styles.speed}>{speed}</Text>
                <Text style={styles.gust}>
                  {hour.gust_ms === null
                    ? ""
                    : t(GUSTS, { speed: windKnots(hour.gust_ms) })}
                </Text>
              </View>
            );
          })}
          <Text style={styles.muted} testID="surface-wind-run">
            {t(MODEL_RUN, {
              source: winds.attribution,
              time: clockText(Date.parse(winds.run)),
            })}
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  title: {
    ...font.cardTitle,
    color: color.text,
  },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  time: {
    ...font.small,
    width: 48,
    color: color.textMuted,
    fontVariant: ["tabular-nums"],
  },
  arrow: {
    width: 20,
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  speed: {
    ...font.body,
    minWidth: 56,
    fontWeight: fontWeight.semibold,
    color: color.text,
    fontVariant: ["tabular-nums"],
  },
  gust: {
    ...font.small,
    flex: 1,
    color: color.textMuted,
    fontVariant: ["tabular-nums"],
  },
  muted: {
    ...font.small,
    color: color.textMuted,
  },
});
