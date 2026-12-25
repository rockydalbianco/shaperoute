import { t, tLater } from "../i18n";
import type { LocalDay } from "../nutrition/localDay";
import { type CycleDay, type Flow, type Symptom, SYMPTOMS } from "./cycleLog";
import type { CycleEstimates, DaySpan, Phase } from "./estimates";

/**
 * «My cycle» in words (TASK-673 part A2, ADR-0491). The texts are the ones
 * the user approved on 2026-12-23 in five languages (rows 1–34 and 50–58 of
 * the task file), written here in English and shown with t(): none is
 * changed without the user's yes.
 *
 * Every estimate carries the word «Estimated» (the user's choice 5), and
 * where MuW has no estimate the page says so instead of a date (choice 12).
 */

export const CYCLE_TITLE = tLater("My cycle");
export const CYCLE_INTRO = tLater("Log your period and see it next to your training.");

/** The screen of the first time (choice 5c), closed by «I understand». The
 * title has a mark of its own: German says it another way here than on the
 * page that already had these words. */
export const FIRST_TIME = {
  title: tLater("Before you start@@cycle"),
  estimates: tLater(
    "MuW works out its estimates from the dates you log. It measures nothing, so they can be several days off. Do not use them to avoid or to plan a pregnancy.",
  ),
  phone: tLater(
    "Your cycle data stays on this phone: MuW never sends it to its servers and it is not in your phone's backup. Change phone or delete the app and it is gone.",
  ),
} as const;

export const PERIOD_STARTED = tLater("Period started");
export const PERIOD_ENDED = tLater("Period ended");
export const FLOW_TITLE = tLater("Flow");
export const SYMPTOMS_TITLE = tLater("Symptoms");

export const FLOW_NAMES: Readonly<Record<Flow, string>> = {
  light: tLater("Light@@flow"),
  medium: tLater("Medium@@flow"),
  heavy: tLater("Heavy@@flow"),
};

export const SYMPTOM_NAMES: Readonly<Record<Symptom, string>> = {
  cramps: tLater("Cramps"),
  headache: tLater("Headache"),
  tired: tLater("Tired@@cycle"),
  bloating: tLater("Bloating"),
  backPain: tLater("Back pain"),
  soreBreasts: tLater("Sore breasts"),
  lowMood: tLater("Low mood"),
  poorSleep: tLater("Poor sleep"),
};

export const PHASE_NAMES: Readonly<Record<Phase, string>> = {
  period: tLater("Period@@phase"),
  follicular: tLater("Follicular phase"),
  ovulation: tLater("Ovulation"),
  luteal: tLater("Luteal phase"),
};

export const NEXT_PERIOD = tLater("Next period");
export const ESTIMATED = tLater("Estimated@@cycle");
export const ESTIMATED_OVULATION = tLater("Estimated ovulation");
export const ESTIMATED_FERTILE = tLater("Estimated fertile days");

/** Under the calendar, always (choice 5b). */
export const ESTIMATES_NOTE = tLater(
  "Estimates from your dates. MuW measures nothing: do not use them to avoid or to plan a pregnancy.",
);
/** At the bottom of the page, under the estimates. */
export const DOCTOR_NOTE = tLater(
  "General information, not medical advice. If your period is very painful, very irregular or stops, talk to your doctor.",
);

export const TURN_OFF = tLater("Turn off «My cycle»");
export const TURN_OFF_NOTE = tLater(
  "It disappears from «Today» and from your workouts. Your data stays on this phone until you delete it.",
);
export const DELETE_ALL = tLater("Delete all my cycle data");
export const DELETE_QUESTION = tLater(
  "Delete all your cycle data? Days, symptoms and notes are removed from this phone. It cannot be undone.",
);

// In English; shown with t() in the app's language. The same words the
// other calendars of the app show.
const MONTHS = [
  tLater("Jan"),
  tLater("Feb"),
  tLater("Mar"),
  tLater("Apr"),
  tLater("May"),
  tLater("Jun"),
  tLater("Jul"),
  tLater("Aug"),
  tLater("Sep"),
  tLater("Oct"),
  tLater("Nov"),
  tLater("Dec"),
];

/** The week from Monday, as a calendar of Europe reads it. */
export const WEEK = [
  tLater("Mon"),
  tLater("Tue"),
  tLater("Wed"),
  tLater("Thu"),
  tLater("Fri"),
  tLater("Sat"),
  tLater("Sun"),
];

/** «Mar 2026»: a month (YYYY-MM) over its days. */
export function monthWords(month: string): string {
  const [year, number] = month.split("-").map(Number);
  return `${t(MONTHS[number - 1] ?? "")} ${year}`;
}

/** «12 Mar 2026»: a day with its year, as a screen reader says it. */
export function fullDayWords(day: LocalDay): string {
  const [year, month, date] = day.split("-").map(Number);
  return t("{day} {month} {year}", {
    day: String(date),
    month: t(MONTHS[month - 1] ?? ""),
    year: String(year),
  });
}

/** «12 Mar», or the day with its year when it is of another year than
 * `today`. */
export function dayWords(day: LocalDay, today: LocalDay): string {
  if (day.slice(0, 4) !== today.slice(0, 4)) {
    return fullDayWords(day);
  }
  const [, month, date] = day.split("-").map(Number);
  return t("{day} {month}", { day: String(date), month: t(MONTHS[month - 1] ?? "") });
}

/** «Around 12 Mar» for one day, «Between 10 Mar and 14 Mar» for several. */
export function spanWords(span: DaySpan, today: LocalDay): string {
  return span.from === span.to
    ? t("Around {date}", { date: dayWords(span.from, today) })
    : t("Between {from} and {to}", {
        from: dayWords(span.from, today),
        to: dayWords(span.to, today),
      });
}

/** What the page says of the estimates: no date is ever made up here, each
 * comes from `estimates.ts` or is not there. */
export type EstimatesWords = {
  /** «Around 12 Mar», «Between …», «Not enough data yet»; null before the
   * first period is logged. */
  next: string | null;
  /** Whether `next` is an estimate, and wears the word. */
  estimated: boolean;
  /** Why, and what to do: under the next period. */
  notes: string[];
  /** Null when MuW gives none. */
  ovulation: string | null;
  fertile: string | null;
};

export function estimatesWords(
  estimates: CycleEstimates,
  today: LocalDay,
): EstimatesWords {
  const { next } = estimates;
  const none = { estimated: false, ovulation: null, fertile: null };
  if (next.kind === "none") {
    if (next.why === "noStart") {
      return {
        ...none,
        next: null,
        notes: [t("Log the first day of your period to start.")],
      };
    }
    return {
      ...none,
      next: t("Not enough data yet"),
      notes: [
        next.why === "irregular"
          ? t(
              "Your recent cycles are too different in length for MuW to estimate a date.",
            )
          : t("Log your latest period to see the estimates again."),
      ],
    };
  }
  const span: DaySpan = next.kind === "date" ? { from: next.day, to: next.day } : next;
  return {
    next: spanWords(span, today),
    estimated: true,
    notes:
      next.kind === "date" && next.counted
        ? [
            t("MuW counts 28 days until you have logged two full cycles."),
            t(
              "Estimated ovulation and fertile days appear once you have logged two full cycles.",
            ),
          ]
        : [],
    ovulation:
      estimates.ovulation === null ? null : spanWords(estimates.ovulation, today),
    fertile: estimates.fertile === null ? null : spanWords(estimates.fertile, today),
  };
}

/** «Medium · Cramps, Headache»: the flow and the symptoms written on a day;
 * empty with neither. */
export function dayLine(entry: CycleDay): string {
  const symptoms = SYMPTOMS.filter((symptom) => entry.symptoms.includes(symptom))
    .map((symptom) => t(SYMPTOM_NAMES[symptom]))
    .join(", ");
  return [entry.flow === null ? "" : t(FLOW_NAMES[entry.flow]), symptoms]
    .filter((part) => part !== "")
    .join(" · ");
}

/**
 * PROPOSED, not approved yet (asked to the user on 2026-12-25): what the
 * page says when the phone refuses. No row of the task file covers these
 * two cases; the texts stay as written here only with the user's yes.
 */
/** The phone would not write a day or a setting: it shows until the app
 * closes, and is not kept. */
export const NOT_KEPT = tLater("This could not be kept on the phone. Try again.");
/** `deleteAllCycleData()` answered false: something is still on the phone. */
export const NOT_DELETED = tLater(
  "Your cycle data could not be deleted from this phone. Try again.",
);
