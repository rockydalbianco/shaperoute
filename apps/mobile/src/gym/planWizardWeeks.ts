import type { GymPlanSession, GymProgram } from "@shaperoute/shared-types";

import { t } from "../i18n";
import { planWeightStep } from "./planUnits";
import { itemInWeek, programDays } from "./program";
import { isGymDay, sessionLetter } from "./proposal";

/**
 * The pure logic of «New plan» (GymPlanWizard), out of the screen so it can
 * be tested (TASK-575 D2): the weeks' captions and bars, a workout's
 * minutes, the first Monday, and what the guide keeps of a plan's answers
 * and runner. Moved as it was: nothing here changes what the screen shows.
 */

/** Whether a program has days of the gym: without, its weeks grow by reps
 * and seconds. */
export function hasGym(program: GymProgram): boolean {
  return program.sessions.some(isGymDay);
}

/** The example of a plan without the gym's weeks: its first exercise of
 * reps and its first held one («Piegamenti e plank, per esempio»). */
export function exampleItems(program: GymProgram) {
  const items = program.sessions.flatMap((one) => one.items);
  return {
    reps: items.find((item) => item.reps !== undefined && item.load_kg === undefined),
    held: items.find((item) => item.kind === "timed" && item.duration_s !== undefined),
  };
}

/** The plan's answers (TASK-488) kept through the guide, for the days it
 * still has: the guide's steps make the program again without them. */
export function withAdaptOf(
  program: GymProgram,
  was: GymProgram | null | undefined,
): GymProgram {
  const adapt = program.adapt ?? was?.adapt;
  if (adapt === undefined) {
    return program;
  }
  const days = programDays(program);
  return {
    ...program,
    adapt: { off: adapt.off, days: adapt.days.filter((one) => days.includes(one.day)) },
  };
}

/** A plan whose run days were all taken away keeps no runner. */
export function withoutRunnerIfNoRuns(program: GymProgram): GymProgram {
  if (program.sessions.some((one) => one.run !== undefined)) {
    return program;
  }
  const { runner: _runner, ...rest } = program;
  return rest;
}

/** About how long a workout lasts: a set and its rest, two minutes or
 * the goal's rest. */
export function minutesOf(session: GymPlanSession, restS: number): number {
  const sets = session.items.reduce((count, item) => count + item.sets, 0);
  return Math.max(5, Math.round((sets * (40 + restS)) / 60 / 5) * 5);
}

/** The day after `date` that is a Monday; `date` itself when it is one. */
export function nextMonday(date: Date): Date {
  const days = (8 - date.getDay()) % 7;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** What a week of the cycle is, under its bar: «+2.5 kg» («+5.5 lb» with
 * miles), «Lighter»,
 * «11 reps», «A», «B». */
export function weekCaption(program: GymProgram, week: number): string {
  if (program.custom.some((one) => one.week === week) && program.mode !== "alternate") {
    return t("By hand");
  }
  switch (program.mode) {
    case "load":
      if (program.weeks >= 3 && week === program.weeks) {
        return t("Lighter");
      }
      return week === 1
        ? t("Base@@week")
        : planWeightStep(program.step_kg * (week - 1));
    case "reps": {
      if (!hasGym(program)) {
        if (program.weeks >= 3 && week === program.weeks) {
          return t("Lighter");
        }
        const { reps, held } = exampleItems(program);
        const values = [
          reps === undefined
            ? null
            : String(itemInWeek(reps, "reps", program.weeks, 0, week, 0).reps),
          held === undefined
            ? null
            : `${itemInWeek(held, "reps", program.weeks, 0, week, 0).duration_s} s`,
        ].filter((one): one is string => one !== null);
        return values.length > 0 ? values.join(" · ") : t("Base@@week");
      }
      const step = week - 1;
      if (step % 3 === 0) {
        const kg = Math.floor(step / 3) * program.step_kg;
        return kg > 0 ? planWeightStep(kg) : t("Base@@week");
      }
      return step % 3 === 1 ? t("+1 rep") : t("+{n} reps", { n: String(step % 3) });
    }
    case "alternate":
      return sessionLetter(week - 1);
    case "same":
      return t("Every week");
  }
}

/** How high a week's bar is, from 0 to 1. */
export function weekHeight(program: GymProgram, week: number): number {
  switch (program.mode) {
    case "load":
      if (program.weeks >= 3 && week === program.weeks) {
        return 0.35;
      }
      return 0.5 + (0.5 * (week - 1)) / Math.max(1, program.weeks - 2);
    case "reps":
      if (!hasGym(program)) {
        if (program.weeks >= 3 && week === program.weeks) {
          return 0.35;
        }
        return 0.5 + (0.5 * (week - 1)) / Math.max(1, program.weeks - 2);
      }
      return 0.5 + 0.17 * ((week - 1) % 3) + 0.05 * Math.floor((week - 1) / 3);
    default:
      return 0.75;
  }
}
