import type { MotionSample } from "./sample";

const NUMBERS = [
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
 * A recording as the CSV `parseMotionCsv` reads back: a header, then a
 * line a sample, `t` in seconds from the first one, angles in degrees,
 * rotation in degrees a second, accelerations in g. No place and no time
 * of the day: only how the headphone moved.
 */
export function motionCsvText(samples: readonly MotionSample[]): string {
  const start = samples.length > 0 ? samples[0].t : 0;
  const lines = samples.map((sample) =>
    [
      ...NUMBERS.map((name) => cell(name === "t" ? sample.t - start : sample[name])),
      sample.side,
    ].join(","),
  );
  return [[...NUMBERS, "side"].join(","), ...lines].join("\n") + "\n";
}

export type ParsedRecording = {
  samples: MotionSample[];
  /** Lines that were not a sample: a missing or broken number. */
  skipped: number;
};

/**
 * The samples of a recording of the trial screen (TASK-627), from the CSV
 * it shares: a header with the columns' names, then a line a sample, the
 * time in seconds from the first one. The columns are found by name, so a
 * later file with more of them still reads. A text without the header has
 * no samples.
 */
export function parseMotionCsv(text: string): ParsedRecording {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  if (lines.length === 0) {
    return { samples: [], skipped: 0 };
  }
  const header = lines[0].split(",").map((name) => name.trim());
  const at = (name: string) => header.indexOf(name);
  if (NUMBERS.some((name) => at(name) < 0)) {
    return { samples: [], skipped: lines.length };
  }
  const samples: MotionSample[] = [];
  let skipped = 0;
  for (const line of lines.slice(1)) {
    const cells = line.split(",").map((cell) => cell.trim());
    const numbers = NUMBERS.map((name) => {
      const cell = cells[at(name)];
      return cell === undefined || cell === "" ? Number.NaN : Number(cell);
    });
    if (numbers.some((value) => !Number.isFinite(value))) {
      skipped += 1;
      continue;
    }
    const side = cells[at("side")];
    const [
      t,
      rollDeg,
      pitchDeg,
      yawDeg,
      rotX,
      rotY,
      rotZ,
      accX,
      accY,
      accZ,
      gravX,
      gravY,
      gravZ,
    ] = numbers;
    samples.push({
      t,
      rollDeg,
      pitchDeg,
      yawDeg,
      rotX,
      rotY,
      rotZ,
      accX,
      accY,
      accZ,
      gravX,
      gravY,
      gravZ,
      side: side === "left" || side === "right" ? side : "unknown",
    });
  }
  return { samples, skipped };
}
