import type { ImageSourcePropType } from "react-native";

import { t, tLater } from "../i18n";
import { color } from "../theme/tokens";
import { SportIcon } from "./SportIcon";

/**
 * The weather's line signs (TASK-510 part C, the sheet the user approved on
 * 2026-11-28), in place of MET Norway's sky as emoji: Lucide (ISC,
 * `assets/ui/icons/LICENSE-lucide.txt`), white and coloured by `tintColor`.
 */
export const WEATHER_ICONS = {
  sun: require("../../assets/ui/icons/sun.png"),
  moon: require("../../assets/ui/icons/moon.png"),
  "cloud-sun": require("../../assets/ui/icons/cloud-sun.png"),
  "cloud-moon": require("../../assets/ui/icons/cloud-moon.png"),
  cloud: require("../../assets/ui/icons/cloud.png"),
  "cloud-drizzle": require("../../assets/ui/icons/cloud-drizzle.png"),
  "cloud-rain": require("../../assets/ui/icons/cloud-rain.png"),
  "cloud-hail": require("../../assets/ui/icons/cloud-hail.png"),
  "cloud-snow": require("../../assets/ui/icons/cloud-snow.png"),
  "cloud-lightning": require("../../assets/ui/icons/cloud-lightning.png"),
  "cloud-fog": require("../../assets/ui/icons/cloud-fog.png"),
} satisfies Record<string, ImageSourcePropType>;

export type WeatherKey = keyof typeof WEATHER_ICONS;

/** What VoiceOver says of each sign, in English (`t` at use). */
const WEATHER_NAMES: Record<WeatherKey, string> = {
  sun: tLater("Clear@@weather"),
  moon: tLater("Clear@@weather"),
  "cloud-sun": tLater("Partly cloudy"),
  "cloud-moon": tLater("Partly cloudy"),
  cloud: tLater("Cloudy"),
  "cloud-drizzle": tLater("Light rain"),
  "cloud-rain": tLater("Rain"),
  "cloud-hail": tLater("Sleet"),
  "cloud-snow": tLater("Snow"),
  "cloud-lightning": tLater("Thunder"),
  "cloud-fog": tLater("Fog"),
};

/**
 * MET Norway's symbol_code as a sign: its name less «_day», «_night»,
 * «_polartwilight», the night's moon for a clear or fair night; null for
 * none or one the app has no sign for.
 */
export function weatherKeyOf(symbol: string | null): WeatherKey | null {
  if (symbol === null) {
    return null;
  }
  const night = symbol.endsWith("_night");
  const name = symbol.replace(/_(day|night|polartwilight)$/, "");
  if (name.includes("thunder")) return "cloud-lightning";
  if (name.includes("snow")) return "cloud-snow";
  if (name.includes("sleet")) return "cloud-hail";
  if (name.includes("rain"))
    return name.startsWith("light") ? "cloud-drizzle" : "cloud-rain";
  if (name === "fog") return "cloud-fog";
  if (name === "cloudy") return "cloud";
  if (name === "partlycloudy" || name === "fair")
    return night ? "cloud-moon" : "cloud-sun";
  if (name === "clearsky") return night ? "moon" : "sun";
  return null;
}

/** The colour of each sign (TASK-510, the user's «Un colore per tipo»): the
 * sun's amber where the sun shows, the clouds' grey for the moon. */
const WEATHER_TINTS: Record<WeatherKey, keyof typeof color.weather> = {
  sun: "sun",
  moon: "cloud",
  "cloud-sun": "sun",
  "cloud-moon": "cloud",
  cloud: "cloud",
  "cloud-drizzle": "rain",
  "cloud-rain": "rain",
  "cloud-hail": "snow",
  "cloud-snow": "snow",
  "cloud-lightning": "thunder",
  "cloud-fog": "fog",
};

/** The token colour of a sign. */
export function weatherTint(key: WeatherKey): string {
  return color.weather[WEATHER_TINTS[key]];
}

/** «Partly cloudy», in the app's language. */
export function weatherName(key: WeatherKey): string {
  return t(WEATHER_NAMES[key]);
}

type Props = {
  /** The sign, from `weatherKeyOf`; nothing is drawn for null. */
  weather: WeatherKey | null;
  size: number;
  /** A token: the sky's own colour by default (`weatherTint`). */
  tint?: string;
  /** Read by VoiceOver where the sign stands alone (an hour of the forecast). */
  spoken?: boolean;
};

/** The weather's line sign; null draws nothing. */
export function WeatherIcon({ weather, size, tint, spoken = false }: Props) {
  if (weather === null) {
    return null;
  }
  return (
    <SportIcon
      source={WEATHER_ICONS[weather]}
      size={size}
      tint={tint ?? weatherTint(weather)}
      label={spoken ? weatherName(weather) : undefined}
      testID={`weather-icon-${weather}`}
    />
  );
}
