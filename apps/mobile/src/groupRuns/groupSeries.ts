import {
  GROUP_SERIES_EVERY_WEEKS,
  type Group,
  type GroupOuting,
  type GroupRunSeries,
  type GroupRunSeriesChange,
  type GroupRunSeriesCreated,
  type GroupRunSeriesRequest,
  type GroupSeriesEveryWeeks,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "../api/accounts";
import { isRecord } from "../api/guards";
import { t } from "../i18n";
import { appLanguage } from "../i18n/language";
import { timeOfDay } from "../units/timeOfDay";
import { isGroupRunDetail } from "./groupRunsApi";
import { GROUP_SERIES_ON } from "./groupSeriesOn";

/**
 * The outings of a group that repeat (TASK-610 part B2, ADR-0473,
 * docs/GRUPPI.md): every date is an outing as the others, with its series
 * beside it (`series_id`); the series keeps the rule, every week or every 2
 * weeks at the first date's local time. Read without trusting the answer.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

/** «How it repeats» in the form: 0 is «Never». */
export type Repeat = 0 | GroupSeriesEveryWeeks;

export const REPEATS: readonly Repeat[] = [0, ...GROUP_SERIES_EVERY_WEEKS];

/** The phone's time zone by its IANA name («Europe/Rome»), as the gym's
 * calendar sends it: the dates keep the first one's local time there. */
export function phoneTimeZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof zone === "string" && zone !== "" ? zone : "UTC";
  } catch {
    return "UTC";
  }
}

function isEveryWeeks(value: unknown): value is GroupSeriesEveryWeeks {
  return GROUP_SERIES_EVERY_WEEKS.some((weeks) => weeks === value);
}

export function isGroupRunSeries(body: unknown): body is GroupRunSeries {
  return (
    isRecord(body) &&
    typeof body.id === "string" &&
    typeof body.group_id === "string" &&
    isEveryWeeks(body.every_weeks) &&
    typeof body.weekday === "number" &&
    body.weekday >= 1 &&
    body.weekday <= 7 &&
    typeof body.local_time === "string" &&
    /^\d{2}:\d{2}$/.test(body.local_time) &&
    typeof body.time_zone === "string" &&
    typeof body.title === "string" &&
    typeof body.stopped === "boolean" &&
    typeof body.may_change === "boolean" &&
    typeof body.may_stop === "boolean"
  );
}

export function isGroupRunSeriesCreated(body: unknown): body is GroupRunSeriesCreated {
  return (
    isRecord(body) && isGroupRunSeries(body.series) && isGroupRunDetail(body.group_run)
  );
}

function path(id: string): string {
  return `/group-run-series/${encodeURIComponent(id)}`;
}

function nothing(body: unknown, status: number): body is null {
  return status === 204;
}

/** POST /group-run-series: the first date and how it repeats; the admin and
 * the co-admins of its group only. */
export function createGroupRunSeries(
  baseUrl: string,
  token: string,
  body: GroupRunSeriesRequest,
  options: Options = {},
): Promise<AccountOutcome<GroupRunSeriesCreated>> {
  return ask(
    baseUrl,
    "/group-run-series",
    { method: "POST", body, token },
    isGroupRunSeriesCreated,
    options,
  );
}

/** GET /group-run-series/{id}: 404 for who is not in its group, and for an
 * admin who blocked its creator. */
export function fetchGroupRunSeries(
  baseUrl: string,
  token: string,
  id: string,
  options: Options = {},
): Promise<AccountOutcome<GroupRunSeries>> {
  return ask(baseUrl, path(id), { method: "GET", token }, isGroupRunSeries, options);
}

/** PUT /group-run-series/{id}: «This and the next dates», by its creator. */
export function changeGroupRunSeries(
  baseUrl: string,
  token: string,
  id: string,
  body: GroupRunSeriesChange,
  options: Options = {},
): Promise<AccountOutcome<GroupRunSeries>> {
  return ask(
    baseUrl,
    path(id),
    { method: "PUT", body, token },
    isGroupRunSeries,
    options,
  );
}

/** DELETE /group-run-series/{id}: «Stop repeating»; with `fromGroupRunId`,
 * «This and the next dates» cancelled from that one. Who goes is told. */
export function stopGroupRunSeries(
  baseUrl: string,
  token: string,
  id: string,
  fromGroupRunId: string | null,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  const from =
    fromGroupRunId === null
      ? ""
      : `?from_group_run_id=${encodeURIComponent(fromGroupRunId)}`;
  return ask(
    baseUrl,
    `${path(id)}${from}`,
    { method: "DELETE", token },
    nothing,
    options,
  );
}

/** Whether who looks may repeat an outing of `group`: its admin and its
 * co-admins (the user's choice D1), with the switch on. */
export function mayRepeat(
  group: Pick<Group, "me"> | { me?: undefined } | null,
): boolean {
  return (
    GROUP_SERIES_ON &&
    group !== null &&
    (group.me === "admin" || group.me === "coadmin")
  );
}

type Dated = Pick<GroupOuting, "starts_at" | "series_id" | "series_every_weeks"> &
  Partial<Pick<GroupOuting, "status">>;

/** The date's rhythm, when it is one of a series the app shows: not of a
 * date over or cancelled, which says nothing about the next ones. */
export function rhythmOf(run: Dated): GroupSeriesEveryWeeks | null {
  return GROUP_SERIES_ON &&
    run.status !== "over" &&
    run.status !== "cancelled" &&
    typeof run.series_id === "string" &&
    isEveryWeeks(run.series_every_weeks)
    ? run.series_every_weeks
    : null;
}

/** Monday 1 January 2024: the day `weekday` (ISO) of that week. */
function dayOfWeek(weekday: number, time: string): Date {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(2024, 0, weekday, hours, minutes);
}

/**
 * «Every Tuesday · 19:00» or «Every other Tuesday · 19:00» of a date of a
 * series, in the phone's time and the app's language; null for an outing
 * alone and with the switch off. With its `series` read on a phone in the
 * series' own time zone, the rule's day and time, which a date moved alone
 * does not change; otherwise those of the date itself.
 */
export function repeatLine(
  run: Dated,
  series: Pick<GroupRunSeries, "weekday" | "local_time" | "time_zone"> | null = null,
): string | null {
  const rhythm = rhythmOf(run);
  if (rhythm === null) {
    return null;
  }
  const at =
    series !== null && series.time_zone === phoneTimeZone()
      ? dayOfWeek(series.weekday, series.local_time)
      : new Date(run.starts_at);
  if (Number.isNaN(at.getTime())) {
    return null;
  }
  const words = {
    weekday: at.toLocaleDateString(appLanguage(), { weekday: "long" }),
    time: timeOfDay(at.getTime()),
  };
  return rhythm === 1
    ? t("Every {weekday} · {time}", words)
    : t("Every other {weekday} · {time}", words);
}

/** The API's two limits in the app's language (texts approved 2026-12-16):
 * 3 running series per account, 5 per group; null for any other message. */
export function seriesLimit(message: string): string | null {
  if (message === "You can have 3 repeating outings at most.") {
    return t("You can have 3 repeating outings at most.");
  }
  if (message === "A group can have 5 repeating outings at most.") {
    return t("A group can have 5 repeating outings at most.");
  }
  return null;
}
