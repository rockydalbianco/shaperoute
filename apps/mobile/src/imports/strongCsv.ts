import {
  cellNumber,
  csvTable,
  type FileSet,
  type FileWeightUnit,
  type FileWorkout,
  type GymFile,
  isoLocalMs,
  setOfNumbers,
  tidyName,
} from "./gymCsv";

/**
 * Strong's export (TASK-643 part A): one row a set, «Date», «Workout
 * Name», «Exercise Name», «Set Order», «Weight», «Reps», «Distance»,
 * «Seconds», and the workout's length in «Duration» or «Workout
 * Duration» («1h 5m»). Separated by «,» or, in the older exports, «;»;
 * those say the unit in «Weight Unit» and «Distance Unit», the newer ones
 * do not. «Set Order» «W» is a warm-up, left out; «D» (drop) and «F»
 * (failure) are sets as any other; a row of the rest timer has no number
 * and is left out. «Notes», «Workout Notes» and «RPE» are never read.
 */

/** Whether a file's columns are Strong's. */
export function isStrong(columns: readonly string[]): boolean {
  return columns.includes("exercise name") && columns.includes("date");
}

/** «1h 5m», «45m», «1h», «50s», «1:05:00» or «65:00» as seconds; null for
 * another text or none. */
export function strongDuration(text: string | undefined): number | null {
  const trimmed = (text ?? "").trim().toLowerCase();
  if (trimmed === "") {
    return null;
  }
  const clock = /^(?:(\d+):)?(\d{1,3}):(\d{2})$/.exec(trimmed);
  if (clock !== null) {
    return Number(clock[1] ?? 0) * 3600 + Number(clock[2]) * 60 + Number(clock[3]);
  }
  const parts = /^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?:in)?)?\s*(?:(\d+)\s*s)?$/.exec(
    trimmed,
  );
  if (
    parts === null ||
    (parts[1] === undefined && parts[2] === undefined && parts[3] === undefined)
  ) {
    return null;
  }
  return (
    Number(parts[1] ?? 0) * 3600 + Number(parts[2] ?? 0) * 60 + Number(parts[3] ?? 0)
  );
}

function weightUnitOf(text: string | undefined): FileWeightUnit {
  const unit = (text ?? "").trim().toLowerCase();
  if (unit === "kg" || unit === "kgs") {
    return "kg";
  }
  if (unit === "lb" || unit === "lbs") {
    return "lb";
  }
  return null;
}

/** Metres of a distance in its unit: «km», «mi», «m», «ft»; null for a
 * unit Strong did not write, so the preview's choice decides. */
function metersPer(unit: string | undefined): number | null {
  switch ((unit ?? "").trim().toLowerCase()) {
    case "km":
      return 1000;
    case "mi":
    case "miles":
      return 1609.344;
    case "m":
      return 1;
    case "ft":
      return 0.3048;
    default:
      return null;
  }
}

/** A file's workouts, or null when it is not Strong's. The weights stay in
 * the file's unit, `weightUnit` null when no row says it; a distance
 * without its unit stays as written (`FileSet.distance`). */
export function readStrong(text: string): GymFile | null {
  const table = csvTable(text);
  if (table === null || !isStrong(table.columns)) {
    return null;
  }
  let weightUnit: FileWeightUnit = null;
  const byStart = new Map<string, FileWorkout>();
  for (const row of table.rows) {
    const date = row.get("date") ?? "";
    const startMs = isoLocalMs(date);
    if (startMs === null) {
      continue;
    }
    const order = (row.get("set order") ?? "").trim().toUpperCase();
    if (!/^\d+$/.test(order) && order !== "D" && order !== "F") {
      // «W», a warm-up; or a row of the rest timer.
      continue;
    }
    const title = tidyName(row.get("workout name") ?? "");
    const id = `${date}\u0000${title}`;
    let workout = byStart.get(id);
    if (workout === undefined) {
      workout = {
        title,
        startMs,
        durationS: strongDuration(row.get("duration") ?? row.get("workout duration")),
        sets: [],
      };
      byStart.set(id, workout);
    }
    weightUnit ??= weightUnitOf(row.get("weight unit"));
    const distance = cellNumber(row.get("distance"));
    const per = metersPer(row.get("distance unit"));
    const set: FileSet | null = setOfNumbers(tidyName(row.get("exercise name") ?? ""), {
      reps: cellNumber(row.get("reps")),
      weight: cellNumber(row.get("weight")),
      seconds: cellNumber(row.get("seconds")),
      meters: distance === null || per === null ? null : distance * per,
      distance: per === null ? distance : null,
    });
    if (set !== null) {
      workout.sets.push(set);
    }
  }
  return {
    app: "strong",
    weightUnit,
    workouts: [...byStart.values()].filter((workout) => workout.sets.length > 0),
  };
}
