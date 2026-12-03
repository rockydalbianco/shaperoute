import {
  type MyYogaClasses,
  YOGA_CLASS_LANGUAGES,
  YOGA_CLASS_LEVELS,
  YOGA_CLASS_STATUSES,
  type YogaClass,
  type YogaClasses,
  type YogaClassLanguage,
  type YogaClassLevel,
  type YogaClassStatus,
  type YogaTeacher,
} from "@shaperoute/shared-types";

import { accountProblem } from "../../account/messages";
import { type AccountOutcome, ask } from "../../api/accounts";
import { isPerson } from "../../api/people";
import { t } from "../../i18n";

/**
 * The live yoga classes of the API (TASK-548 part A, ADR-0432, docs/API.md
 * «Yoga classes»), read without trusting the answer. Every address needs an
 * account; an API of before has none of them (404 `http_error`): the app
 * then shows no class.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

function isRecord(body: unknown): body is Record<string, unknown> {
  return typeof body === "object" && body !== null && !Array.isArray(body);
}

function isText(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isTeacher(body: unknown): body is YogaTeacher {
  return isPerson(body) && isText((body as { about?: unknown }).about);
}

export function isYogaClass(body: unknown): body is YogaClass {
  return (
    isRecord(body) &&
    typeof body.id === "string" &&
    typeof body.title === "string" &&
    isText(body.about) &&
    typeof body.starts_at === "string" &&
    isCount(body.minutes) &&
    YOGA_CLASS_LEVELS.includes(body.level as YogaClassLevel) &&
    YOGA_CLASS_LANGUAGES.includes(body.language as YogaClassLanguage) &&
    isCount(body.seats) &&
    isCount(body.booked) &&
    isCount(body.seats_left) &&
    YOGA_CLASS_STATUSES.includes(body.status as YogaClassStatus) &&
    isTeacher(body.teacher) &&
    typeof body.i_booked === "boolean" &&
    typeof body.mine === "boolean" &&
    typeof body.link_opens_at === "string" &&
    // Only an https link is ever opened.
    (body.link === null ||
      (typeof body.link === "string" && body.link.startsWith("https://")))
  );
}

export function isYogaClasses(body: unknown): body is YogaClasses {
  return (
    isRecord(body) && Array.isArray(body.classes) && body.classes.every(isYogaClass)
  );
}

export function isMyYogaClasses(body: unknown): body is MyYogaClasses {
  return (
    isRecord(body) &&
    Array.isArray(body.booked) &&
    body.booked.every(isYogaClass) &&
    Array.isArray(body.teaching) &&
    body.teaching.every(isYogaClass)
  );
}

function nothing(body: unknown, status: number): body is null {
  return status === 204;
}

function path(id: string, tail = ""): string {
  return `/yoga-classes/${encodeURIComponent(id)}${tail}`;
}

/** GET /yoga-classes: the classes to come, the nearest first. */
export function fetchYogaClasses(
  baseUrl: string,
  token: string,
  options: Options = {},
): Promise<AccountOutcome<YogaClasses>> {
  return ask(
    baseUrl,
    "/yoga-classes",
    { method: "GET", token },
    isYogaClasses,
    options,
  );
}

/** GET /yoga-classes/{id}: with the link, for who booked, from 15 minutes
 * before the start. */
export function fetchYogaClass(
  baseUrl: string,
  token: string,
  id: string,
  options: Options = {},
): Promise<AccountOutcome<YogaClass>> {
  return ask(baseUrl, path(id), { method: "GET", token }, isYogaClass, options);
}

/** GET /me/yoga-classes: the ones booked, a cancelled one too, and the
 * teacher's own. */
export function fetchMyYogaClasses(
  baseUrl: string,
  token: string,
  options: Options = {},
): Promise<AccountOutcome<MyYogaClasses>> {
  return ask(
    baseUrl,
    "/me/yoga-classes",
    { method: "GET", token },
    isMyYogaClasses,
    options,
  );
}

/** PUT /yoga-classes/{id}/booking: a seat; 409 when the last went. */
export function bookYogaClass(
  baseUrl: string,
  token: string,
  id: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(baseUrl, path(id, "/booking"), { method: "PUT", token }, nothing, options);
}

/** DELETE /yoga-classes/{id}/booking: the seat goes back. */
export function unbookYogaClass(
  baseUrl: string,
  token: string,
  id: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(
    baseUrl,
    path(id, "/booking"),
    { method: "DELETE", token },
    nothing,
    options,
  );
}

/** What the API said, as the class's page shows it. */
export function classProblem(outcome: AccountOutcome<unknown>): string | null {
  if (outcome.kind === "ok") {
    return null;
  }
  if (outcome.kind === "api_error") {
    // The last seat went to someone else a moment before.
    if (outcome.code === "http_error" && outcome.message === "The class is full.") {
      return t("Class full");
    }
    // A class cancelled or started meanwhile.
    if (outcome.code === "invalid_request") {
      return outcome.message;
    }
    if (outcome.code === "http_error") {
      return t("Something went wrong.");
    }
  }
  return accountProblem(outcome);
}

/** «Your class» on «Today»: the nearest one booked, cancelled too, so
 * that who booked it learns it. Null with none. */
export function yourClass(mine: MyYogaClasses): YogaClass | null {
  return mine.booked[0] ?? null;
}
