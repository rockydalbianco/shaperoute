import type { GymSession } from "@shaperoute/shared-types";

import type { BodyProfile } from "../body/bodyProfile";
import { weightLabel } from "../body/bodyUnits";
import { heartKcal } from "../body/heartKcal";
import { t, tPlural } from "../i18n";
import type { Language } from "../i18n/languages";
import { durationLabel } from "../screens/FinishScreen";
import type { Units } from "../units/units";
import { rowsOf, setLabel } from "./ExerciseList";
import { bestSetIndex, liftedOf } from "./GymFeedSummary";
import { gymKcal, gymKcalLabel } from "./gymKcal";
import type { Worked } from "./muscles";
import { workedBy } from "./NextWorkout";

/**
 * What the card shared of a workout at the gym shows (TASK-669 part A1,
 * ADR-0487, the user's «come da post di MuW», 2026-12-22): the Feed's card
 * as a picture, in two formats. Only functions here; `GymShareCard.tsx`
 * draws what they give.
 */

/** The formats of the card: a post of Instagram (4:5) and a Story (9:16). */
export type GymShareFormat = "post" | "story";

export const GYM_SHARE_FORMATS: readonly GymShareFormat[] = ["post", "story"];

/** The pixels of the PNG each format shares. */
export const GYM_SHARE_PIXELS: Readonly<
  Record<GymShareFormat, { readonly width: number; readonly height: number }>
> = {
  post: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
};

/** The width the card is laid out at, in points: a third of the PNG's, so
 * a phone with three pixels a point draws it pixel for pixel. The same on
 * every phone: on a narrower screen the page shows it smaller, the picture
 * does not change. */
export const GYM_CARD_WIDTH = 360;

/** The card's height at `GYM_CARD_WIDTH`: 450 for a post, 640 for a Story. */
export function gymCardHeight(format: GymShareFormat): number {
  const pixels = GYM_SHARE_PIXELS[format];
  return (GYM_CARD_WIDTH * pixels.height) / pixels.width;
}

/** How many exercises each format has room for, before «+ N more»: the
 * Story as many as the Feed's summary (`SUMMARY_EXERCISES`). */
export const GYM_SHARE_ROWS: Readonly<Record<GymShareFormat, number>> = {
  post: 3,
  story: 5,
};

/** How many exercises a Story has room for under its photo (part A2b): the
 * four of the mock-up the user approved. */
export const GYM_SHARE_PHOTO_ROWS = 4;

/** The exercises a card has room for: its format's, and on a Story with a
 * photo at its top those that fit under it. A post has no photo. */
export function gymShareRows(format: GymShareFormat, photo: boolean): number {
  return format === "story" && photo ? GYM_SHARE_PHOTO_ROWS : GYM_SHARE_ROWS[format];
}

/** One of the card's large numbers, in the Feed's order. */
export type GymShareNumber = {
  key: "time" | "energy" | "lifted" | "heart";
  label: string;
  value: string;
};

/** One exercise on the card: a line, where the Feed has all its sets. */
export type GymShareRow = {
  /** Its key in the catalog, for its figure; none for one the runner named. */
  exercise: string | undefined;
  name: string;
  /** «4 sets»; null with one set alone, which says it all. */
  count: string | null;
  /** Its best set as the Feed writes it, «80 kg × 5»; its only one. */
  best: string;
  /** Whether that set is marked as the best: not one alone, as in the Feed. */
  marked: boolean;
};

export type GymShareCardModel = {
  /** Whether the card has the workout's exercises. Without them, the time
   * and the heart rate alone, the dumbbell in place of the body. */
  exercises: boolean;
  numbers: GymShareNumber[];
  /** The muscles worked; null without a known exercise. */
  worked: Worked | null;
  rows: GymShareRow[];
  /** How many exercises are left out, for «+ N more». */
  more: number;
};

type Asked = {
  /** The workout as its owner has it; null while it comes, or when the API
   * did not give it. */
  session: GymSession | null;
  /** The workout's seconds, as the page has them. */
  durationS: number;
  format: GymShareFormat;
  /** Whether the Story has a photo at its top (part A2b): it has room for
   * fewer exercises then. Absent, none. */
  photo?: boolean;
  /** The body on this phone, for the energy: the card is its owner's. */
  body: BodyProfile;
  year: number;
  units: Units;
  language: Language;
};

/**
 * The card of a workout. It never shows more than the post does to whoever
 * looks at it (the Coordinatore's rule and the user's «Sì, come il post»,
 * 2026-12-22): with «Show exercises» off, or before the API has said
 * whether it is on, no exercise, muscle, kilogram nor kcal; the heart rate
 * only when its owner shows it on the post (`heart_shown`). The energy is
 * the owner's own number, as the Feed gives it to them (`gymPostEnergy`):
 * from the heart rate when the body allows, else from the sets.
 */
export function gymShareCard({
  session,
  durationS,
  format,
  photo = false,
  body,
  year,
  units,
  language,
}: Asked): GymShareCardModel {
  const time: GymShareNumber = {
    key: "time",
    label: t("Time"),
    value: durationLabel(durationS * 1000),
  };
  const heart: GymShareNumber[] =
    session !== null &&
    session.heart_shown === true &&
    session.heart_avg_bpm !== undefined
      ? [
          {
            key: "heart",
            label: t("Avg heart rate"),
            value: `${session.heart_avg_bpm} bpm`,
          },
        ]
      : [];
  if (session === null || !session.show_exercises) {
    return {
      exercises: false,
      numbers: [time, ...heart],
      worked: null,
      rows: [],
      more: 0,
    };
  }
  const { sets } = session;
  const all = rowsOf(sets, language);
  const shown = all.slice(0, gymShareRows(format, photo));
  const avg = session.heart_avg_bpm;
  const kcal = gymKcalLabel(
    (avg === undefined ? null : heartKcal(avg, durationS, body, year)) ??
      gymKcal(sets, durationS, body, year),
  );
  const lifted = liftedOf(sets);
  return {
    exercises: true,
    numbers: [
      time,
      ...(kcal === null
        ? []
        : [{ key: "energy" as const, label: t("Energy"), value: kcal }]),
      ...(lifted > 0
        ? [
            {
              key: "lifted" as const,
              label: t("Lifted"),
              value: weightLabel(lifted, units),
            },
          ]
        : []),
      ...heart,
    ],
    worked: workedBy(
      all.map((row) => ({
        exercise: row.sets[0]?.exercise,
        kind: row.sets[0]?.kind ?? "load",
        sets: 1,
      })),
    ),
    rows: shown.map((row) => {
      const best = bestSetIndex(row.sets);
      return {
        exercise: row.sets[0]?.exercise,
        name: row.name,
        count:
          row.sets.length > 1
            ? tPlural(row.sets.length, "{count} set", "{count} sets")
            : null,
        // A row has one set at least (`rowsOf`).
        best: setLabel(row.sets[best ?? 0], units),
        marked: best !== null,
      };
    }),
    more: all.length - shown.length,
  };
}

/**
 * The title of the card: the post's own, as it was written; null without
 * one, and the card says «Gym». A workout of «My activities» with no title
 * and no place comes to the share page as «Run» (`whereAndWhat`): that is
 * no title of a workout.
 */
export function gymShareTitle(title: string | null): string | null {
  const written = title?.trim() ?? "";
  return written === "" || written === t("Run") ? null : written;
}

/** «+ 1 more», «+ 4 more» under the exercises; null when all are shown. */
export function moreLabel(more: number): string | null {
  if (more <= 0) {
    return null;
  }
  return more === 1 ? t("+ 1 more") : t("+ {n} more", { n: String(more) });
}
