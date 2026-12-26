/**
 * The weather of a group outing (TASK-616, ADR-0477): GET
 * /group-runs/{id}/weather, MET Norway's forecast at the meeting point for
 * the hour of the meeting, in the 48 hours before the start. Mirrors
 * services/api/shaperoute_api/outing_weather.py; the body is
 * fixtures/outing-weather.json. Only numbers and their source: never a word
 * on whether to go.
 */

/** MET Norway's single hour that holds the meeting time. */
export interface OutingForecast {
  /** The hour of the forecast, from `at` to an hour later. */
  at: string;
  /** The air, to the tenth. */
  temperature_c: number;
  /** MET Norway's symbol_code ("clearsky_day", "lightrain"…). */
  symbol: string | null;
  /** The wind, metres a second, to the tenth. */
  wind_ms: number | null;
  /** The rain (or snow, as water) of that hour, to the tenth. */
  precipitation_mm: number | null;
  /** When MET Norway made the forecast. */
  updated_at: string | null;
  /** An old answer, kept because MET Norway is not answering now. */
  stale: boolean;
}

/**
 * GET /group-runs/{id}/weather. `weather` is null outside the 48 hours,
 * once started or cancelled, without an hour of MET Norway holding the
 * meeting, and when MET Norway answers nothing and nothing is kept.
 */
export interface OutingWeatherAnswer {
  weather: OutingForecast | null;
  /** Who to credit, on the card: "MET Norway". */
  source: string;
}
