import type { SkiResort, SkiResortWeather, WeatherDay } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { WEEKDAYS } from "../activities/calendarText";
import { fetchSkiResortWeather } from "../api/skiResorts";
import { t } from "../i18n";
import { WeatherIcon, weatherKeyOf, weatherName } from "../sportSigns/WeatherIcon";
import { color, font, fontWeight, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import { ResortIcon } from "./ResortIcon";
import { snowLabel, temperatureLabel } from "./ResortWeather";

/** The temperature now and the fresh snow, at the resort's base. */
export function weatherLine(weather: SkiResortWeather, units: Units): string | null {
  const celsius = weather.base.hours[0]?.temperature_c ?? null;
  if (celsius === null) {
    return null;
  }
  return t("{temperature} now · {snow} fresh snow", {
    temperature: temperatureLabel(celsius, units),
    snow: snowLabel(weather.base.fresh_snow_cm, units),
  });
}

/** The days a card shows, after today. */
export const CARD_DAYS = 3;

/** The days after today, at most CARD_DAYS: the first of the 7 is today. */
export function nextDays(weather: SkiResortWeather): WeatherDay[] {
  return (weather.base.days ?? []).slice(1, 1 + CARD_DAYS);
}

/** «Mon», «Tue»… of a YYYY-MM-DD, in the app's language. */
export function weekdayOf(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(year!, month! - 1, date!)).getUTCDay();
  // WEEKDAYS starts on Monday; getUTCDay on Sunday.
  return t(WEEKDAYS[(weekday + 6) % 7]!);
}

/** «5 °C / −2 °C», one of them, or nothing. */
export function highLow(day: WeatherDay, units: Units): string | null {
  const shown = [day.high_c, day.low_c]
    .filter((celsius): celsius is number => celsius !== null)
    .map((celsius) => temperatureLabel(celsius, units));
  return shown.length === 0 ? null : shown.join(" / ");
}

type Shown =
  | { kind: "loading" }
  | { kind: "ready"; weather: SkiResortWeather }
  | { kind: "failed" };

type Props = {
  resort: SkiResort;
  apiUrl: string | null;
  onPick: (resort: SkiResort) => void;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * A resort of «Your resorts», as a card (TASK-549 part F1, the part E of
 * TASK-429, the user's «Sì, dentro 549» of 2026-12-03): its icon or MuW's
 * sign, the name and region, the weather now at its base and the next
 * CARD_DAYS days, from MET Norway through the API. A touch opens its page.
 */
export function ResortCard({ resort, apiUrl, onPick, fetchFn, apiKey }: Props) {
  const units = useUnits();
  const [read, setRead] = useState<{ id: string; shown: Shown } | null>(null);
  useEffect(() => {
    if (apiUrl === null) {
      return;
    }
    let gone = false;
    void fetchSkiResortWeather(apiUrl, resort.id, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (!gone) {
          setRead({
            id: resort.id,
            shown:
              outcome.kind === "ok"
                ? { kind: "ready", weather: outcome.value }
                : { kind: "failed" },
          });
        }
      },
    );
    return () => {
      gone = true;
    };
  }, [apiKey, apiUrl, fetchFn, resort.id]);

  const shown: Shown =
    apiUrl === null
      ? { kind: "failed" }
      : read !== null && read.id === resort.id
        ? read.shown
        : { kind: "loading" };
  const now = shown.kind === "ready" ? weatherLine(shown.weather, units) : null;
  const days = shown.kind === "ready" ? nextDays(shown.weather) : [];

  return (
    <Pressable
      style={styles.card}
      onPress={() => onPick(resort)}
      accessibilityRole="button"
      testID={`followed-${resort.id}`}
    >
      <View style={styles.head}>
        <ResortIcon resort={resort} size={44} apiUrl={apiUrl} apiKey={apiKey} />
        <View style={styles.words}>
          <Text style={styles.name} numberOfLines={1}>
            {resort.name}
          </Text>
          {resort.region !== null && resort.region !== "" && (
            <Text style={styles.region} numberOfLines={1}>
              {resort.region}
            </Text>
          )}
        </View>
        <Text style={styles.chevron} importantForAccessibility="no">
          ›
        </Text>
      </View>
      {shown.kind === "failed" ? (
        <Text style={styles.note}>{t("Weather unavailable right now.")}</Text>
      ) : (
        now !== null && (
          <Text style={styles.now} testID={`followed-${resort.id}-now`}>
            {now}
          </Text>
        )
      )}
      {days.length > 0 && (
        <View style={styles.days} testID={`followed-${resort.id}-days`}>
          {days.map((day) => {
            const key = weatherKeyOf(day.symbol);
            const temperatures = highLow(day, units);
            const snow =
              day.fresh_snow_cm > 0 ? snowLabel(day.fresh_snow_cm, units) : null;
            const spoken = [
              weekdayOf(day.day),
              key === null ? null : weatherName(key),
              temperatures,
              snow,
            ].filter((part): part is string => part !== null);
            return (
              <View
                key={day.day}
                style={styles.day}
                accessible
                accessibilityLabel={spoken.join(", ")}
              >
                <Text style={styles.weekday}>{weekdayOf(day.day)}</Text>
                <WeatherIcon weather={key} size={22} />
                {temperatures !== null && (
                  <Text style={styles.temperatures} numberOfLines={1}>
                    {temperatures}
                  </Text>
                )}
                {snow !== null && <Text style={styles.snow}>{`❄ ${snow}`}</Text>}
              </View>
            );
          })}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
    padding: space.md,
    marginBottom: space.sm,
    borderRadius: radius.lg,
    backgroundColor: color.surfaceRaised,
  },
  head: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  words: {
    flex: 1,
  },
  name: {
    ...font.body,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  region: {
    ...font.small,
    color: color.textMuted,
  },
  chevron: {
    ...font.body,
    color: color.textFaint,
  },
  now: {
    ...font.small,
    color: color.text,
  },
  note: {
    ...font.small,
    color: color.textMuted,
  },
  days: {
    flexDirection: "row",
    gap: space.sm,
  },
  day: {
    flex: 1,
    alignItems: "center",
    gap: space.xs,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  weekday: {
    ...font.small,
    color: color.textMuted,
    fontWeight: fontWeight.semibold,
  },
  temperatures: {
    ...font.detail,
    color: color.text,
  },
  snow: {
    ...font.detail,
    color: color.textMuted,
  },
});
