import type {
  SkiSeason,
  SkiSeasonDay,
  SkiSeasonDays,
  SkiSeasonResort,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "./accounts";
import { isFiniteNumber } from "./guards";

/**
 * Every day of skiing of the season, published or not (TASK-549 part A on
 * the server, part D here, ADR-0433, docs/API.md «I tratti della giornata e
 * la stagione»): GET /me/ski-days, the body of
 * packages/shared-types/fixtures/ski-season-days.json. A day the phone
 * cannot read is left out, not the whole list.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isTextOrNull = (value: unknown) => value === null || typeof value === "string";

function isPhoto(value: unknown): boolean {
  return (
    isObject(value) &&
    isFiniteNumber(value.n) &&
    typeof value.url === "string" &&
    isFiniteNumber(value.width) &&
    isFiniteNumber(value.height)
  );
}

function isPost(value: unknown): boolean {
  return (
    value === null ||
    (isObject(value) &&
      typeof value.id === "string" &&
      typeof value.visibility === "string" &&
      Array.isArray(value.photos) &&
      value.photos.every(isPhoto) &&
      isFiniteNumber(value.photo_count))
  );
}

export function isSkiSeasonDay(value: unknown): value is SkiSeasonDay {
  return (
    isObject(value) &&
    typeof value.key === "string" &&
    typeof value.started_at === "string" &&
    isFiniteNumber(value.distance_m) &&
    isFiniteNumber(value.duration_s) &&
    isTextOrNull(value.place) &&
    (value.resort === null ||
      (isObject(value.resort) &&
        typeof value.resort.id === "string" &&
        typeof value.resort.name === "string")) &&
    isTextOrNull(value.snow) &&
    typeof value.has_parts === "boolean" &&
    isFiniteNumber(value.vertical_m) &&
    isFiniteNumber(value.skied_m) &&
    isFiniteNumber(value.descents) &&
    isFiniteNumber(value.lifts) &&
    (value.top_mps === null || isFiniteNumber(value.top_mps)) &&
    isFiniteNumber(value.moving_s) &&
    isPost(value.post)
  );
}

/** The body, with the days the phone can read. */
export function skiSeasonDaysOf(body: unknown): SkiSeasonDays | null {
  if (
    !isObject(body) ||
    typeof body.from !== "string" ||
    typeof body.to !== "string" ||
    !Array.isArray(body.days)
  ) {
    return null;
  }
  return { from: body.from, to: body.to, days: body.days.filter(isSkiSeasonDay) };
}

function isSkiSeasonDays(body: unknown): body is SkiSeasonDays {
  return skiSeasonDaysOf(body) !== null;
}

/** GET /me/ski-days: the account's days of skiing between two days. */
export async function fetchSkiSeasonDays(
  baseUrl: string,
  token: string,
  from: string,
  to: string,
  options: Options = {},
): Promise<AccountOutcome<SkiSeasonDays>> {
  const outcome = await ask(
    baseUrl,
    `/me/ski-days?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    { method: "GET", token },
    isSkiSeasonDays,
    options,
  );
  if (outcome.kind !== "ok") {
    return outcome;
  }
  const read = skiSeasonDaysOf(outcome.value);
  return read === null ? outcome : { ...outcome, value: read };
}

function isResort(value: unknown): value is SkiSeasonResort {
  return (
    isObject(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    isFiniteNumber(value.lat) &&
    isFiniteNumber(value.lon) &&
    isFiniteNumber(value.days) &&
    isFiniteNumber(value.vertical_m)
  );
}

/** The resorts of the season, those the phone can read; none from an API
 * before TASK-549. */
export function seasonResortsOf(season: SkiSeason | null): SkiSeasonResort[] {
  const resorts: unknown = season?.resorts;
  return Array.isArray(resorts) ? resorts.filter(isResort) : [];
}

/** A day is published when others may see its post. */
export function isPublished(day: SkiSeasonDay): boolean {
  return day.post !== null && day.post.visibility !== "only_me";
}

/** The day on the phone's clock, YYYY-MM-DD. */
export function localDay(at: string): string {
  const when = new Date(at);
  const month = String(when.getMonth() + 1).padStart(2, "0");
  const day = String(when.getDate()).padStart(2, "0");
  return `${when.getFullYear()}-${month}-${day}`;
}

/** A resort of the «Resorts» view: its days, the latest first. */
export type ResortDays = {
  id: string | null;
  name: string | null;
  days: SkiSeasonDay[];
  verticalM: number;
};

/** The days by resort, the most days first, then the most metres down,
 * then by name; the days without a resort last. */
export function daysByResort(days: readonly SkiSeasonDay[]): ResortDays[] {
  const groups = new Map<string, ResortDays>();
  for (const day of days) {
    const id = day.resort?.id ?? null;
    const at = id ?? "";
    const group = groups.get(at) ?? {
      id,
      name: day.resort?.name ?? null,
      days: [],
      verticalM: 0,
    };
    group.days.push(day);
    group.verticalM += day.vertical_m;
    groups.set(at, group);
  }
  return [...groups.values()].sort((a, b) => {
    if ((a.id === null) !== (b.id === null)) {
      return a.id === null ? 1 : -1;
    }
    return (
      b.days.length - a.days.length ||
      b.verticalM - a.verticalM ||
      (a.name ?? "").localeCompare(b.name ?? "")
    );
  });
}
