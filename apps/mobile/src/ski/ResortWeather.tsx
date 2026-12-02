import type {
  AltitudeWeather,
  SkiResortWeather,
  WeatherHour,
} from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";

import { fetchSkiResortWeather } from "../api/skiResorts";
import { decimal, t } from "../i18n";
import { appLanguage } from "../i18n/language";
import { WeatherIcon, weatherKeyOf, weatherName } from "../sportSigns/WeatherIcon";
import { color, font, fontWeight, radius, space } from "../theme/tokens";
import { METRES_PER_FOOT } from "../units/format";
import { speedIn, speedUnit } from "../units/runFormat";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";

/** One hour in this many is shown in the row of the day. */
export const HOUR_STEP = 3;
const CM_PER_INCH = 2.54;
const MM_PER_INCH = 25.4;

/** What the weather has to show. */
type Shown =
  | { kind: "loading" }
  | { kind: "ready"; weather: SkiResortWeather }
  | { kind: "failed" };

/** "1,200", "1.200", "1 200": a whole number as the app's language writes it. */
export function grouped(value: number): string {
  const digits = String(Math.round(Math.abs(value)));
  const separator = appLanguage() === "en" ? "," : appLanguage() === "fr" ? " " : ".";
  const whole = digits.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
  return value < 0 ? `−${whole}` : whole;
}

/** "1.200 m", "3,937 ft": an altitude, in feet with miles. */
export function altitudeLabel(metres: number, units: Units): string {
  return units === "mi"
    ? `${grouped(metres / METRES_PER_FOOT)} ft`
    : `${grouped(metres)} m`;
}

/** "−3°": in Celsius, in Fahrenheit with miles. */
export function temperatureLabel(celsius: number, units: Units): string {
  const degrees = Math.round(units === "mi" ? (celsius * 9) / 5 + 32 : celsius);
  return `${degrees < 0 ? "−" : ""}${Math.abs(degrees)}°`;
}

/** "0.4 mm", "0.02 in": the rain or snow of an hour, as water (MET Norway's
 * precipitation); in inches with miles. Null for none (TASK-510). */
export function precipitationLabel(mm: number | null, units: Units): string | null {
  if (mm === null || mm <= 0) {
    return null;
  }
  return units === "mi" ? `${decimal(mm / MM_PER_INCH, 2)} in` : `${decimal(mm)} mm`;
}

/** "12 km/h", "7 mph": the wind of an hour (TASK-510); null for none. */
export function windLabel(ms: number | null, units: Units): string | null {
  return ms === null
    ? null
    : `${Math.round(speedIn(ms, 1000, units))} ${speedUnit(units)}`;
}

/** "4,5 cm", "1.8 in": the snow, in inches with miles. */
export function snowLabel(cm: number, units: Units): string {
  return units === "mi" ? `${decimal(cm / CM_PER_INCH)} in` : `${decimal(cm)} cm`;
}

/** The hours of the row: the one now in, then one every HOUR_STEP. */
export function shownHours(hours: readonly WeatherHour[]): WeatherHour[] {
  return hours.filter((_, i) => i % HOUR_STEP === 0);
}

type Props = {
  resortId: string;
  apiUrl: string | null;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * The weather of a resort (TASK-406 part C, ADR-0338): the next 24 hours
 * at its base and at its top from MET Norway, through the API, with the
 * fresh snow expected there, said as the estimate it is.
 */
export function ResortWeather({ resortId, apiUrl, fetchFn, apiKey }: Props) {
  const units = useUnits();
  // The answer, with the resort it is of: another resort shows «loading»
  // until its own comes.
  const [read, setRead] = useState<{ resortId: string; shown: Shown } | null>(null);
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
  }, [apiKey, apiUrl, fetchFn, resortId]);
  const shown: Shown =
    apiUrl === null
      ? { kind: "failed" }
      : read !== null && read.resortId === resortId
        ? read.shown
        : { kind: "loading" };

  return (
    <View style={styles.box} testID="resort-weather">
      <Text style={styles.heading} accessibilityRole="header">
        {t("Next 24 hours")}
      </Text>
      {shown.kind === "loading" ? (
        <ActivityIndicator style={styles.wait} color={color.textMuted} />
      ) : shown.kind === "failed" ? (
        <Text style={styles.note}>{t("Weather unavailable right now.")}</Text>
      ) : (
        <>
          {shown.weather.stale && (
            <Text style={styles.note} testID="weather-stale">
              {t("Older forecast: MET Norway is not answering.")}
            </Text>
          )}
          <Altitude
            title={t("Base")}
            side={shown.weather.base}
            units={units}
            testID="weather-base"
          />
          {shown.weather.top !== null && (
            <Altitude
              title={t("Top@@resort")}
              side={shown.weather.top}
              units={units}
              testID="weather-top"
            />
          )}
          <Text style={styles.note}>
            {t("Estimated from the forecast, not a snow report.")}
          </Text>
        </>
      )}
    </View>
  );
}

function Altitude({
  title,
  side,
  units,
  testID,
}: {
  title: string;
  side: AltitudeWeather;
  units: Units;
  testID: string;
}) {
  const now = side.hours[0];
  // The sky of now, written beside its sign (TASK-510).
  const nowSky = now === undefined ? null : weatherKeyOf(now.symbol);
  return (
    <View style={styles.altitude} testID={testID}>
      <View style={styles.altitudeTop}>
        <Text style={styles.title}>
          {side.altitude_m === null
            ? title
            : `${title} · ${altitudeLabel(side.altitude_m, units)}`}
        </Text>
        {now?.temperature_c != null && (
          <View style={styles.nowRow}>
            <WeatherIcon weather={nowSky} size={NOW_ICON} />
            {nowSky !== null && (
              <Text style={styles.nowName}>{weatherName(nowSky)}</Text>
            )}
            <Text style={styles.now}>{temperatureLabel(now.temperature_c, units)}</Text>
          </View>
        )}
      </View>
      <View style={styles.snow}>
        <Text style={styles.snowLabel}>{t("Fresh snow")}</Text>
        <Text style={styles.snowValue} testID={`${testID}-snow`}>
          {snowLabel(side.fresh_snow_cm, units)}
        </Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.hours}>
          {shownHours(side.hours).map((hour) => (
            <View key={hour.time} style={styles.hour} testID="weather-hour">
              <Text style={styles.hourTime}>
                {String(new Date(hour.time).getHours()).padStart(2, "0")}
              </Text>
              <View style={styles.hourSign}>
                <WeatherIcon
                  weather={weatherKeyOf(hour.symbol)}
                  size={HOUR_ICON}
                  spoken
                />
              </View>
              <Text style={styles.hourTemp}>
                {hour.temperature_c === null
                  ? "–"
                  : temperatureLabel(hour.temperature_c, units)}
              </Text>
              {/* How much falls and the wind (TASK-510, the user's «Pioggia/neve
                  e vento»): the fall only when there is some. */}
              <Text style={styles.hourFall} testID="weather-hour-fall">
                {precipitationLabel(hour.precipitation_mm, units) ?? " "}
              </Text>
              <Text style={styles.hourWind} testID="weather-hour-wind">
                {windLabel(hour.wind_ms, units) ?? " "}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

/** The weather's line signs (TASK-510): beside «now» and in an hour. */
const NOW_ICON = 18;
const HOUR_ICON = 18;

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
  },
  heading: {
    ...font.label,
    color: color.textMuted,
  },
  wait: {
    paddingVertical: space.lg,
  },
  note: {
    ...font.small,
    color: color.textMuted,
  },
  altitude: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
  },
  altitudeTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  title: {
    ...font.body,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  nowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  nowName: {
    ...font.small,
    color: color.textMuted,
  },
  now: {
    ...font.body,
    color: color.text,
  },
  snow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  snowLabel: {
    ...font.small,
    color: color.textMuted,
  },
  snowValue: {
    ...font.small,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  hours: {
    flexDirection: "row",
    gap: space.md,
  },
  hour: {
    alignItems: "center",
    minWidth: 52,
  },
  hourTime: {
    ...font.detail,
    color: color.textMuted,
  },
  /** The hour's sign, its place kept when MET Norway gave none. */
  hourSign: {
    height: HOUR_ICON + space.xs,
    justifyContent: "center",
  },
  hourTemp: {
    ...font.small,
    color: color.text,
  },
  hourFall: {
    ...font.detail,
    color: color.text,
  },
  hourWind: {
    ...font.detail,
    color: color.textMuted,
  },
});
