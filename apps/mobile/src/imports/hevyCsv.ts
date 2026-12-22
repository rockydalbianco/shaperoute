import {
  cellNumber,
  csvTable,
  type FileWeightUnit,
  type FileWorkout,
  type GymFile,
  isoLocalMs,
  localMs,
  setOfNumbers,
  tidyName,
} from "./gymCsv";

/**
 * Hevy's export (TASK-643 part A): one row a set, «title», «start_time»,
 * «end_time», «exercise_title», «set_type», «reps», «duration_seconds»,
 * and the weight and the distance in the units of their columns:
 * «weight_kg» or «weight_lbs», «distance_km» or «distance_miles». A
 * «set_type» «warmup» is left out; «dropset» and «failure» are sets as any
 * other. «description», «exercise_notes», «superset_id» and «rpe» are
 * never read.
 */

/** Whether a file's columns are Hevy's. */
export function isHevy(columns: readonly string[]): boolean {
  return columns.includes("exercise_title") && columns.includes("start_time");
}

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
] as const;

/** «15 Jan 2023, 18:30» (or «15 January 2023, 18:30:05») on the phone's
 * clock, or a time as `isoLocalMs` reads it; null for another text. */
export function hevyTime(text: string | undefined): number | null {
  const trimmed = (text ?? "").trim();
  const found =
    /^(\d{1,2}) ([A-Za-z]{3})[A-Za-z]*\.? (\d{4}),? (\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(
      trimmed,
    );
  if (found === null) {
    return isoLocalMs(trimmed);
  }
  const month = MONTHS.indexOf(
    (found[2] ?? "").toLowerCase() as (typeof MONTHS)[number],
  );
  if (month < 0) {
    return null;
  }
  return localMs(
    Number(found[3]),
    month + 1,
    Number(found[1]),
    Number(found[4]),
    Number(found[5]),
    Number(found[6] ?? 0),
  );
}

/** A file's workouts, or null when it is not Hevy's. The weights stay in
 * the unit of their column. */
export function readHevy(text: string): GymFile | null {
  const table = csvTable(text);
  if (table === null || !isHevy(table.columns)) {
    return null;
  }
  const weightUnit: FileWeightUnit = table.columns.includes("weight_lbs")
    ? "lb"
    : table.columns.includes("weight_kg")
      ? "kg"
      : null;
  const weightColumn = weightUnit === "lb" ? "weight_lbs" : "weight_kg";
  const distanceColumn = table.columns.includes("distance_miles")
    ? "distance_miles"
    : "distance_km";
  const metersPer = distanceColumn === "distance_miles" ? 1609.344 : 1000;
  const byStart = new Map<string, FileWorkout>();
  for (const row of table.rows) {
    const start = row.get("start_time") ?? "";
    const startMs = hevyTime(start);
    if (startMs === null) {
      continue;
    }
    if ((row.get("set_type") ?? "").trim().toLowerCase() === "warmup") {
      continue;
    }
    const title = tidyName(row.get("title") ?? "");
    const id = `${start}\u0000${title}`;
    let workout = byStart.get(id);
    if (workout === undefined) {
      const endMs = hevyTime(row.get("end_time"));
      workout = {
        title,
        startMs,
        durationS:
          endMs === null || endMs <= startMs
            ? null
            : Math.round((endMs - startMs) / 1000),
        sets: [],
      };
      byStart.set(id, workout);
    }
    const distance = cellNumber(row.get(distanceColumn));
    const set = setOfNumbers(tidyName(row.get("exercise_title") ?? ""), {
      reps: cellNumber(row.get("reps")),
      weight: cellNumber(row.get(weightColumn)),
      seconds: cellNumber(row.get("duration_seconds")),
      meters: distance === null ? null : distance * metersPer,
    });
    if (set !== null) {
      workout.sets.push(set);
    }
  }
  return {
    app: "hevy",
    weightUnit,
    workouts: [...byStart.values()].filter((workout) => workout.sets.length > 0),
  };
}
