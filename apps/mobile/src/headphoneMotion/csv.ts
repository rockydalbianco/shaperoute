import type { HeadphoneSample } from "../../modules/headphone-motion";

const COLUMNS = [
  "t",
  "rollDeg",
  "pitchDeg",
  "yawDeg",
  "rotX",
  "rotY",
  "rotZ",
  "accX",
  "accY",
  "accZ",
  "gravX",
  "gravY",
  "gravZ",
] as const;

/** Four decimals, with a point whatever the app's language: a file for a
 * spreadsheet, not a text the user reads. */
function cell(value: number): string {
  return String(Math.round(value * 10000) / 10000);
}

/**
 * A recording of the trial as CSV (TASK-627): one line a sample, `t` in
 * seconds from the first one, angles in degrees, rotation in degrees a
 * second, accelerations in g.
 */
export function motionCsv(samples: readonly HeadphoneSample[]): string {
  const start = samples.length > 0 ? samples[0].t : 0;
  const lines = samples.map((sample) =>
    [
      ...COLUMNS.map((column) =>
        cell(column === "t" ? sample.t - start : sample[column]),
      ),
      sample.side,
    ].join(","),
  );
  return [[...COLUMNS, "side"].join(","), ...lines].join("\n") + "\n";
}

/** Where the headphone was during a recording. */
export type TrialPlace = "ear" | "pocket" | "boot";

/** `airpods-boot-20261221-101500.csv`: the place and when it started. */
export function csvFileName(place: TrialPlace, startedAt: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  const day = `${startedAt.getFullYear()}${two(startedAt.getMonth() + 1)}${two(startedAt.getDate())}`;
  const time = `${two(startedAt.getHours())}${two(startedAt.getMinutes())}${two(startedAt.getSeconds())}`;
  return `airpods-${place}-${day}-${time}.csv`;
}
