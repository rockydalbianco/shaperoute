/**
 * The ski resorts of the world (TASK-406, ADR-0338, docs/API.md «Ski
 * resorts»): GET /ski-resorts by name or near a place, GET
 * /ski-resorts/{id}, and GET /ski-resorts/{id}/weather from MET Norway. The
 * bodies are fixtures/ski-resorts.json and fixtures/ski-resort-weather.json;
 * the API's side is shaperoute_api/ski_resorts_api.py. In a file of its own,
 * as keptRoutes.ts: index.ts is left as it is.
 *
 * Since TASK-549 part C: `icon_url`, and the search without accents.
 *
 * Since TASK-549 part B (ADR-0433): the weather's next 7 days, and three
 * routes of a resort with the token: GET /ski-resorts/{id}/mine (one's own
 * days there and the named pistes and lifts used), /lines (the pistes and
 * lifts for the map) and /board (the season among whom one follows).
 */

/** The most resorts one search gives (ski_resorts.py MAX_FOUND). */
export const SKI_RESORTS_MAX = 50;
/** The longest name asked (`q`). */
export const SKI_RESORT_QUERY_MAX = 60;

/** The difficulties of the downhill pistes the app names, from the easiest
 * (OpenSkiData's). Others may come: they count in `piste_km` only. */
export const PISTE_DIFFICULTIES = [
  "novice",
  "easy",
  "intermediate",
  "advanced",
  "expert",
  "freeride",
] as const;
export type PisteDifficulty = (typeof PISTE_DIFFICULTIES)[number];

export interface SkiResort {
  id: string;
  name: string;
  /** ISO 3166-1 alpha-2, when known. */
  country: string | null;
  region: string | null;
  lat: number;
  lon: number;
  /** South, west, north, east, in degrees. */
  bbox: [number, number, number, number];
  lifts: number;
  /** The downhill pistes, in km. */
  piste_km: number;
  piste_km_by_difficulty: Record<string, number>;
  min_elevation_m: number | null;
  max_elevation_m: number | null;
  website: string | null;
  /** The path of the icon its website declares, GET with the API key as
   * every path (TASK-549 part C): absent without one, or while the server's
   * icons are off. A mark of the resort's: small, next to its name only. */
  icon_url?: string;
  /** Metres to the resort's centre: only when asked by place. */
  away_m: number | null;
}

export interface SkiResorts {
  resorts: SkiResort[];
}

/** One hour of MET Norway's forecast. */
export interface WeatherHour {
  /** The hour starts here, ISO 8601 UTC. */
  time: string;
  temperature_c: number | null;
  wind_ms: number | null;
  /** MET Norway's symbol_code, as "lightsnow_day". */
  symbol: string | null;
  precipitation_mm: number | null;
}

/** The weather at one altitude of a resort. */
export interface AltitudeWeather {
  /** The altitude asked; null: MET Norway's own terrain. */
  altitude_m: number | null;
  /** When MET Norway made it. */
  updated_at: string | null;
  /** The next 24 hours, from the one now in. */
  hours: WeatherHour[];
  /** Expected in those hours: an estimate, never a snow report. */
  fresh_snow_cm: number;
  snow_estimate: true;
  /** The next 7 days from today, on the resort's clock (TASK-549 part B):
   * missing from an API before it. */
  days?: WeatherDay[];
}

/** A day of the forecast, from the hours and then the six-hour steps. */
export interface WeatherDay {
  /** YYYY-MM-DD on the resort's clock. */
  day: string;
  low_c: number | null;
  high_c: number | null;
  /** MET Norway's symbol_code, the day's most frequent. */
  symbol: string | null;
  precipitation_mm: number;
  /** An estimate, never a snow report. */
  fresh_snow_cm: number;
}

export interface SkiResortWeather {
  resort_id: string;
  /** To show with it: «MET Norway». */
  attribution: string;
  /** An older forecast, as MET Norway did not answer now. */
  stale: boolean;
  base: AltitudeWeather;
  /** Null when the resort has one altitude or none. */
  top: AltitudeWeather | null;
}

/** The pistes, or the lifts, of a resort that have a name. */
export interface ResortNames {
  /** Used by one's days there, at least once. */
  done: number;
  total: number;
  /** Not used yet, by name; at most SKI_RESORT_MISSING_MAX. */
  missing: string[];
}

export const SKI_RESORT_MISSING_MAX = 50;

/** GET /ski-resorts/{id}/mine?from&to (both, or neither for every day): one's
 * own days at the resort, published or not: fixtures/ski-resort-mine.json. */
export interface SkiResortMine {
  resort_id: string;
  from: string | null;
  to: string | null;
  days: number;
  days_with_parts: number;
  /** The metres skied down there, from the days with parts. */
  vertical_m: number;
  descents: number;
  /** The rides on a lift. */
  lifts: number;
  /** The server has the resort's pistes and lifts (OpenStreetMap's):
   * without them `pistes` and `lift_names` are 0 of 0, and say nothing. */
  covered: boolean;
  pistes: ResortNames;
  lift_names: ResortNames;
}

/** A lift or a downhill piste of a resort, for its map. */
export interface SkiResortLine {
  /** Its OpenStreetMap way. */
  id: number;
  kind: "lift" | "piste";
  /** The lift's type, the piste's difficulty; "" when OSM has none. */
  type: string;
  name: string | null;
  /** A piste mapped as an area: `points` is its outline. */
  area: boolean;
  /** [lat, lon], a lift from the bottom up; at most SKI_LINE_POINTS_MAX. */
  points: [number, number][];
  /** One of one's days at the resort used a line of this name. */
  done: boolean;
}

export const SKI_LINE_POINTS_MAX = 200;
export const SKI_RESORT_LINES_MAX = 1500;

/** GET /ski-resorts/{id}/lines: fixtures/ski-resort-lines.json. */
export interface SkiResortLines {
  resort_id: string;
  covered: boolean;
  lines: SkiResortLine[];
}

/** A row of the season's leaderboard of a resort. */
export interface SkiBoardRow {
  /** 1 is the first; the same metres and days, the same rank. */
  rank: number;
  /** As the profile says it: never the email. */
  user: { public_id: string; username: string };
  me: boolean;
  days: number;
  vertical_m: number;
}

export const SKI_BOARD_ROWS_MAX = 50;

/** GET /ski-resorts/{id}/board?from&to: oneself and whom one follows, on the
 * days at the resort whose published post one may open; never across a
 * block: fixtures/ski-resort-board.json. */
export interface SkiResortBoard {
  resort_id: string;
  from: string;
  to: string;
  rows: SkiBoardRow[];
}
