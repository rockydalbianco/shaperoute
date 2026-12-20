import type { LatLon, Shape } from "@shaperoute/shared-types";

import { t, tLater } from "../i18n";
import { appLanguage } from "../i18n/language";
import { metresBetween } from "../map/coordinates";

/**
 * The shapes of the season in «Explore» (TASK-595, ADR-0461; calendar,
 * «Shape of the week» and texts chosen by the user on 2026-12-08, choices
 * C1–C3): on the days of a feast or a season, the row at the top of
 * «Explore» shows the catalogue's routes of its shapes near the place, and
 * «Draw it near me». Between seasons, a shape of the week in turn.
 *
 * Not a contest: no winners, no prizes, no counts (contests were removed,
 * TASK-578). Every shape and word here is already in the catalogue's seed:
 * the engine, the API and the catalogue do not change.
 *
 * The day is the phone's own (its local date), one season at a time: when
 * two meet, the first of SEASONS wins. A season ends by itself the day
 * after its last.
 */

/** The row is shown: on since TASK-595 part A3 (the user's yes of
 * 2026-12-08, «Accendi ora»); the app's tests fix its day (`seasonClock`). */
export const SEASONS_ON = true;

/** A day of the calendar, month 1–12. */
export type Day = { year: number; month: number; day: number };

type MonthDay = { month: number; day: number };

/** The days of a season: from–to every year, both in (to before from goes
 * over the new year), or days counted from Easter Sunday. */
export type SeasonDays =
  | { kind: "dates"; from: MonthDay; to: MonthDay }
  | { kind: "easter"; fromDays: number; toDays: number };

/** A feast of one place: shown only within `radiusM` of `centre`. */
export type Nearby = { centre: LatLon; radiusM: number };

export type Season = {
  id: string;
  /** Its name over the row, in capitals, as `t` shows it. */
  title: string;
  days: SeasonDays;
  shapes: readonly Shape[];
  /** Words of the catalogue, in capitals. */
  words: readonly string[];
  /** A local feast; none means everywhere. */
  near?: readonly Nearby[];
};

/** At most this many shapes and words in a season: one request each. */
export const MOST_FIGURES = 6;

/** The user's calendar (choice C1 of 2026-12-08), feasts first. */
export const SEASONS: readonly Season[] = [
  {
    id: "christmas",
    title: tLater("CHRISTMAS"),
    days: { kind: "dates", from: { month: 12, day: 1 }, to: { month: 12, day: 26 } },
    shapes: ["christmas_tree", "candy_cane", "stocking", "santa_hat"],
    words: ["NOEL", "JOY"],
  },
  {
    id: "new_year",
    title: tLater("NEW YEAR"),
    days: { kind: "dates", from: { month: 12, day: 27 }, to: { month: 1, day: 6 } },
    shapes: ["star"],
    words: ["GO", "YES"],
  },
  {
    id: "valentine",
    title: tLater("VALENTINE'S DAY"),
    days: { kind: "dates", from: { month: 2, day: 7 }, to: { month: 2, day: 14 } },
    shapes: ["heart"],
    words: ["LOVE", "KISS", "XOXO"],
  },
  {
    id: "easter",
    title: tLater("EASTER"),
    // From the Monday before Easter to Easter Monday.
    days: { kind: "easter", fromDays: -6, toDays: 1 },
    shapes: ["easter_egg", "rabbit_head"],
    words: [],
  },
  {
    id: "heart_day",
    title: tLater("WORLD HEART DAY"),
    days: { kind: "dates", from: { month: 9, day: 22 }, to: { month: 9, day: 29 } },
    shapes: ["heart"],
    words: [],
  },
  {
    id: "halloween",
    title: tLater("HALLOWEEN"),
    days: { kind: "dates", from: { month: 10, day: 24 }, to: { month: 10, day: 31 } },
    shapes: ["ghost", "cat", "moon"],
    words: [],
  },
  {
    id: "spring",
    title: tLater("SPRING"),
    days: { kind: "dates", from: { month: 3, day: 20 }, to: { month: 3, day: 26 } },
    shapes: ["butterfly", "flower"],
    words: [],
  },
  {
    id: "solstice",
    title: tLater("SUMMER SOLSTICE"),
    days: { kind: "dates", from: { month: 6, day: 18 }, to: { month: 6, day: 24 } },
    shapes: ["sun"],
    words: [],
  },
];

/** The shapes of the week in turn (choice C2): the most readable, in the
 * most cities of the catalogue. */
export const WEEK_SHAPES: readonly Shape[] = [
  "moon",
  "sun",
  "circle",
  "heart",
  "butterfly",
  "star",
  "fish",
  "donut",
];

/** A Monday: the weeks are counted from it. */
const FIRST_MONDAY: Day = { year: 2026, month: 1, day: 5 };

/** What the row shows on a day. */
export type Shown = {
  id: string;
  title: string;
  line: string;
  shapes: readonly Shape[];
  words: readonly string[];
  /** Its last day. */
  until: Day;
};

const MS_PER_DAY = 86_400_000;

/** The day as a number: one more each day, whatever the month. */
export function dayNumber({ year, month, day }: Day): number {
  return Math.round(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

export function dayOfNumber(n: number): Day {
  const date = new Date(n * MS_PER_DAY);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

/** The phone's own date of `date`, in its time zone. */
export function localDay(date: Date): Day {
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
}

/** Easter Sunday of `year`, Gregorian (the Western churches'). */
export function easterSunday(year: number): Day {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { year, month, day };
}

/** The first and last day of `days` beginning in `year`. */
export function spanIn(days: SeasonDays, year: number): [number, number] {
  if (days.kind === "easter") {
    const sunday = dayNumber(easterSunday(year));
    return [sunday + days.fromDays, sunday + days.toDays];
  }
  const from = dayNumber({ year, ...days.from });
  const over =
    days.to.month * 100 + days.to.day < days.from.month * 100 + days.from.day;
  return [from, dayNumber({ year: over ? year + 1 : year, ...days.to })];
}

/** The last day of `season` when it is on `day`, else null. */
export function seasonEnd(season: Season, day: Day): number | null {
  const n = dayNumber(day);
  // A season over the new year began the year before.
  for (const year of [day.year, day.year - 1]) {
    const [from, to] = spanIn(season.days, year);
    if (n >= from && n <= to) {
      return to;
    }
  }
  return null;
}

function isNear(season: Season, place: LatLon | null): boolean {
  if (season.near === undefined) {
    return true;
  }
  return (
    place !== null &&
    season.near.some((n) => metresBetween(place, n.centre) <= n.radiusM)
  );
}

/** The season on `day` at `place` (the start or the city of «Explore»):
 * the first of `seasons` that is on. */
export function seasonOn(
  day: Day,
  place: LatLon | null,
  seasons: readonly Season[] = SEASONS,
): Shown | null {
  for (const season of seasons) {
    const end = seasonEnd(season, day);
    if (end !== null && isNear(season, place)) {
      return {
        id: season.id,
        title: season.title,
        line: tLater("A shape for the season, ready near you."),
        shapes: season.shapes,
        words: season.words,
        until: dayOfNumber(end),
      };
    }
  }
  return null;
}

/** The shape of the week of `day`: one of WEEK_SHAPES in turn, a new one
 * every Monday, until Sunday. */
export function weekShapeOn(day: Day): Shown {
  const n = dayNumber(day) - dayNumber(FIRST_MONDAY);
  const week = Math.floor(n / 7);
  const turn = ((week % WEEK_SHAPES.length) + WEEK_SHAPES.length) % WEEK_SHAPES.length;
  const monday = dayNumber(FIRST_MONDAY) + week * 7;
  return {
    id: `week_${WEEK_SHAPES[turn]}`,
    title: tLater("SHAPE OF THE WEEK"),
    line: tLater("This week's shape, ready near you."),
    shapes: [WEEK_SHAPES[turn]],
    words: [],
    until: dayOfNumber(monday + 6),
  };
}

/** What the row shows on `day` at `place`: the season, else the shape of
 * the week. */
export function shownOn(day: Day, place: LatLon | null): Shown {
  return seasonOn(day, place) ?? weekShapeOn(day);
}

/**
 * A text shown in capitals («CHRISTMAS», «SAN VALENTINO»), as a screen
 * reader should say it (TASK-595 part C): in small letters but the first,
 * so VoiceOver reads a word and not its letters one by one. It is the same
 * translated text, only its case changes; a text not all in capitals is
 * left as it is.
 */
export function spokenText(text: string, locale: string = appLanguage()): string {
  if (
    text !== text.toLocaleUpperCase(locale) ||
    text === text.toLocaleLowerCase(locale)
  ) {
    return text;
  }
  const small = text.toLocaleLowerCase(locale);
  return small.charAt(0).toLocaleUpperCase(locale) + small.slice(1);
}

/** «until Dec 26» in the app's language. */
export function untilLabel(until: Day, locale: string = appLanguage()): string {
  const date = new Date(until.year, until.month - 1, until.day).toLocaleDateString(
    locale,
    {
      day: "numeric",
      month: "short",
    },
  );
  return t("until {date}", { date });
}
