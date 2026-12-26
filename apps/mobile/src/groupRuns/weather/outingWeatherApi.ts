import type {
  GroupRunStatus,
  OutingForecast,
  OutingWeatherAnswer,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "../../api/accounts";
import { isRecord } from "../../api/guards";

/**
 * The weather of a group outing (TASK-616, ADR-0477), read without trusting
 * the answer: GET /group-runs/{id}/weather. For an outing not seen, and an
 * API of before, 404: the page shows no weather, never an error.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

/** From this long before the start the forecast shows (outing_weather.py
 * WINDOW); before, the line that says so (the user's choice D2). */
export const WINDOW_MS = 48 * 60 * 60 * 1000;

/** An old forecast, kept while MET Norway is not answering, is shown up to
 * this long after MET Norway made it (the user's choice N5, 2026-12-18). */
export const MAX_STALE_MS = 6 * 60 * 60 * 1000;

function isTime(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isNumberOrNull(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

export function isOutingForecast(body: unknown): body is OutingForecast {
  return (
    isRecord(body) &&
    isTime(body.at) &&
    typeof body.temperature_c === "number" &&
    Number.isFinite(body.temperature_c) &&
    (body.symbol === null || typeof body.symbol === "string") &&
    isNumberOrNull(body.wind_ms) &&
    isNumberOrNull(body.precipitation_mm) &&
    (body.updated_at === null || isTime(body.updated_at)) &&
    typeof body.stale === "boolean"
  );
}

export function isOutingWeatherAnswer(body: unknown): body is OutingWeatherAnswer {
  return (
    isRecord(body) &&
    (body.weather === null || isOutingForecast(body.weather)) &&
    typeof body.source === "string"
  );
}

/** GET /group-runs/{id}/weather: the forecast of the meeting, or none. */
export function fetchOutingWeather(
  baseUrl: string,
  token: string,
  groupRunId: string,
  options: Options = {},
): Promise<AccountOutcome<OutingWeatherAnswer>> {
  return ask(
    baseUrl,
    `/group-runs/${encodeURIComponent(groupRunId)}/weather`,
    { method: "GET", token },
    isOutingWeatherAnswer,
    options,
  );
}

/**
 * What the page has to show of the weather now: "early" more than 48 hours
 * before the start (the line that says it comes), "window" in the 48 hours
 * (the card, when MET Norway has the hour), "none" once started, over or
 * cancelled.
 */
export type WeatherPhase = "early" | "window" | "none";

export function weatherPhase(
  run: { status: GroupRunStatus; starts_at: string },
  nowMs: number,
): WeatherPhase {
  const startsMs = Date.parse(run.starts_at);
  if (run.status !== "upcoming" || Number.isNaN(startsMs) || nowMs >= startsMs) {
    return "none";
  }
  return startsMs - nowMs > WINDOW_MS ? "early" : "window";
}

/** The forecast the card shows: none for an old one MET Norway made more
 * than MAX_STALE_MS ago, or of which it does not say when (N5). */
export function shownForecast(
  forecast: OutingForecast | null,
  nowMs: number,
): OutingForecast | null {
  if (forecast === null || !forecast.stale) {
    return forecast;
  }
  if (forecast.updated_at === null) {
    return null;
  }
  return nowMs - Date.parse(forecast.updated_at) > MAX_STALE_MS ? null : forecast;
}
