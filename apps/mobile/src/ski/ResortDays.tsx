import type { WeatherDay } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { fetchSkiResortWeather } from "../api/skiResorts";
import { t } from "../i18n";
import { WeatherIcon, weatherKeyOf, weatherName } from "../sportSigns/WeatherIcon";
import { color, font, fontWeight, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { useUnits } from "../units/useUnits";
import { highLow, weekdayOf } from "./ResortCard";
import { snowLabel } from "./ResortWeather";

/** «Today», then «Tue», «Wed»…: the first of the days is today. */
export function dayLabel(day: WeatherDay, index: number): string {
  return index === 0 ? t("Today") : weekdayOf(day.day);
}

type Props = {
  resortId: string;
  apiUrl: string | null;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * The resort's next 7 days, under its next 24 hours (TASK-549 part F2,
 * ADR-0433): a row a day at its base, with the sky, the highest and lowest
 * temperature and the fresh snow expected, from MET Norway through the
 * API. Nothing without them (an API before part B, or no answer: the
 * 24 hours above already say so).
 */
export function ResortDays({ resortId, apiUrl, fetchFn, apiKey }: Props) {
  const units = useUnits();
  const [read, setRead] = useState<{ resortId: string; days: WeatherDay[] } | null>(
    null,
  );
  useEffect(() => {
    if (apiUrl === null) {
      return;
    }
    let gone = false;
    void fetchSkiResortWeather(apiUrl, resortId, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (!gone) {
          setRead({
            resortId,
            days: outcome.kind === "ok" ? (outcome.value.base.days ?? []) : [],
          });
        }
      },
    );
    return () => {
      gone = true;
    };
  }, [apiKey, apiUrl, fetchFn, resortId]);
  const days = read !== null && read.resortId === resortId ? read.days : [];
  if (days.length === 0) {
    return null;
  }
  return (
    <View style={styles.box} testID="resort-days">
      <Text style={styles.heading} accessibilityRole="header">
        {t("Next 7 days")}
      </Text>
      {days.map((day, index) => {
        const key = weatherKeyOf(day.symbol);
        const temperatures = highLow(day, units);
        const snow = day.fresh_snow_cm > 0 ? snowLabel(day.fresh_snow_cm, units) : null;
        const label = dayLabel(day, index);
        const spoken = [
          label,
          key === null ? null : weatherName(key),
          temperatures,
          snow === null ? null : `${t("Fresh snow")} ${snow}`,
        ].filter((part): part is string => part !== null);
        return (
          <View
            key={day.day}
            style={styles.row}
            accessible
            accessibilityLabel={spoken.join(", ")}
            testID={`resort-day-${day.day}`}
          >
            <Text style={styles.weekday}>{label}</Text>
            <WeatherIcon weather={key} size={24} />
            <Text style={styles.sky} numberOfLines={1}>
              {key === null ? "" : weatherName(key)}
            </Text>
            {snow !== null && <Text style={styles.snow}>{`❄ ${snow}`}</Text>}
            {temperatures !== null && (
              <Text style={styles.temperatures}>{temperatures}</Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: space.lg,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surfaceRaised,
  },
  heading: {
    ...font.label,
    color: color.textMuted,
    marginBottom: space.xs,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  weekday: {
    ...font.small,
    width: 56,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  sky: {
    ...font.small,
    flex: 1,
    color: color.textMuted,
  },
  snow: {
    ...font.small,
    color: color.textMuted,
  },
  temperatures: {
    ...font.small,
    color: color.text,
  },
});
