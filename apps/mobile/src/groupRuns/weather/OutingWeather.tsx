import type { GroupOutingDetail, OutingForecast } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";

import { t } from "../../i18n";
import { precipitationLabel, temperatureLabel } from "../../ski/ResortWeather";
import { WeatherIcon, weatherKeyOf } from "../../sportSigns/WeatherIcon";
import { color, font, fontSize, fontWeight, radius, space } from "../../theme/tokens";
import { speedIn, speedUnit } from "../../units/runFormat";
import { timeOfDay } from "../../units/timeOfDay";
import type { Units } from "../../units/units";
import { useUnits } from "../../units/useUnits";
import { fetchOutingWeather, shownForecast, weatherPhase } from "./outingWeatherApi";
import { OUTING_WEATHER_ON } from "./outingWeatherOn";

type Props = {
  run: GroupOutingDetail;
  apiUrl: string | null;
  token: string | null;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
  /** For the tests: the clock. */
  now?: () => number;
};

/** What the card writes of a forecast, in the app's units. */
export type ForecastLines = {
  /** "3°". */
  temperature: string;
  /** "Forecast for 7:00 PM". */
  hour: string;
  /** "Wind 12 km/h · Rain 0,4 mm"; null when MET Norway gave neither. */
  details: string | null;
  /** "MET Norway · updated 1:05 PM". */
  source: string;
  /** What VoiceOver says of the card. */
  label: string;
};

export function forecastLines(forecast: OutingForecast, units: Units): ForecastLines {
  const temperature = temperatureLabel(forecast.temperature_c, units);
  const time = timeOfDay(Date.parse(forecast.at));
  const speed =
    forecast.wind_ms === null
      ? null
      : `${Math.round(speedIn(forecast.wind_ms, 1000, units))} ${speedUnit(units)}`;
  const mm = forecast.precipitation_mm;
  const rain = mm === null ? null : precipitationLabel(mm, units);
  const rainLine =
    mm === null
      ? null
      : rain === null
        ? t("No rain")
        : t("Rain {amount}", { amount: rain });
  const details = [speed === null ? null : `${t("Wind")} ${speed}`, rainLine]
    .filter((line): line is string => line !== null)
    .join(" · ");
  const hour = t("Forecast for {time}", { time });
  const source =
    forecast.updated_at === null
      ? "MET Norway"
      : t("MET Norway · updated {time}", {
          time: timeOfDay(Date.parse(forecast.updated_at)),
        });
  const label =
    speed !== null && mm !== null
      ? t(
          "Weather at the meeting point at {time}: {temperature}, wind {speed}, rain {amount}",
          {
            time,
            temperature,
            speed,
            amount: rain ?? (units === "mi" ? "0 in" : "0 mm"),
          },
        )
      : [t("Weather at the meeting point"), hour, temperature, details]
          .filter((line) => line !== "")
          .join(", ");
  return { temperature, hour, details: details === "" ? null : details, source, label };
}

/**
 * The weather of a group outing (TASK-616 part B, ADR-0477), under the time
 * and the meeting point of its page: in the 48 hours before the start, MET
 * Norway's forecast for the hour of the meeting, at the meeting point, and
 * its source (the user's choices D1, D3); before them, the line that says it
 * comes (D2); from the start, nothing. Only numbers and their source, never
 * a word on whether to go. Without a forecast, or with an error, no card and
 * no error: the rest of the page does not depend on it. Off, nothing, and
 * the API is not asked.
 */
export function OutingWeather(props: Props) {
  if (!OUTING_WEATHER_ON) {
    return null;
  }
  return <OutingWeatherShown {...props} />;
}

function OutingWeatherShown({
  run,
  apiUrl,
  token,
  fetchFn,
  apiKey,
  now = Date.now,
}: Props) {
  const units = useUnits();
  const [read, setRead] = useState<{
    id: string;
    forecast: OutingForecast | null;
  } | null>(null);
  // Asked again each time the app comes back to the front, never at
  // intervals: the server's cache does the rest.
  const [fronts, setFronts] = useState(0);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        setFronts((n) => n + 1);
      }
    });
    return () => subscription.remove();
  }, []);
  const phase = weatherPhase(run, now());

  useEffect(() => {
    if (phase !== "window" || apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchOutingWeather(apiUrl, token, run.id, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (live) {
          setRead(
            outcome.kind === "ok"
              ? { id: run.id, forecast: outcome.value.weather }
              : null,
          );
        }
      },
    );
    return () => {
      live = false;
    };
  }, [apiKey, apiUrl, fetchFn, fronts, phase, run.id, run.starts_at, token]);

  if (phase === "early") {
    return (
      <Text style={styles.early} testID="outing-weather-early">
        {t("The forecast shows from 48 hours before.")}
      </Text>
    );
  }
  const forecast =
    phase === "window" && read !== null && read.id === run.id
      ? shownForecast(read.forecast, now())
      : null;
  if (forecast === null) {
    return null;
  }
  const lines = forecastLines(forecast, units);
  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={lines.label}
      testID="outing-weather"
    >
      <Text style={styles.title}>{t("Weather at the meeting point")}</Text>
      <View style={styles.sky}>
        <WeatherIcon weather={weatherKeyOf(forecast.symbol)} size={SKY_ICON} />
        <Text style={styles.big}>{lines.temperature}</Text>
        <View style={styles.fill} />
        <Text style={styles.muted}>{lines.hour}</Text>
      </View>
      {lines.details !== null && <Text style={styles.details}>{lines.details}</Text>}
      {forecast.stale && (
        <Text style={styles.muted} testID="outing-weather-stale">
          {t("Older forecast: MET Norway is not answering.")}
        </Text>
      )}
      <Text style={styles.muted}>{lines.source}</Text>
    </View>
  );
}

/** The sky's sign, as tall as the temperature beside it (as a post's). */
const SKY_ICON = 30;

const styles = StyleSheet.create({
  card: {
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  title: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  sky: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  fill: {
    flex: 1,
  },
  big: {
    ...font.title,
    color: color.text,
  },
  details: {
    ...font.body,
    color: color.text,
  },
  muted: {
    ...font.small,
    color: color.textMuted,
  },
  early: {
    ...font.small,
    color: color.textMuted,
  },
});
