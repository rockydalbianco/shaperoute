import { metresOf } from "./energyReader";
import {
  type HeartReader,
  type HeartSummary,
  heartSummary,
  readHeart,
} from "./heartSamples";

/**
 * What the form of a workout of Apple Health with no route needs besides
 * the workout itself (TASK-672 part A2, ADR-0489): how long Health says it
 * lasted, the pool of a swim when Health has it, the seconds it stood
 * paused, its metres as a whole number, and the average and the maximum of
 * the heart rate a watch wrote during it.
 *
 * Nothing is kept or sent here.
 */

type Amount = { readonly unit: string; readonly quantity: number };

const SECONDS_IN: { readonly [unit: string]: number | undefined } = {
  s: 1,
  min: 60,
  hr: 3600,
};

function isAmount(value: unknown): value is Amount {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const amount = value as { unit?: unknown; quantity?: unknown };
  return typeof amount.unit === "string" && typeof amount.quantity === "number";
}

/** The seconds Health says a workout lasted, its pauses left out; null when
 * it is not a number or not a time. */
export function healthSeconds(amount: unknown): number | null {
  if (!isAmount(amount) || !Number.isFinite(amount.quantity) || amount.quantity < 0) {
    return null;
  }
  const one = SECONDS_IN[amount.unit];
  return one === undefined ? null : amount.quantity * one;
}

/** The length of the pool of a swim as Health has it (HKMetadataKeyLapLength),
 * in metres; null without one. A pool in yards comes in metres, to the
 * centimetre. */
export function lapLengthM(
  metadata: { readonly [key: string]: unknown } | undefined,
): number | null {
  const found = metadata?.HKLapLength;
  if (!isAmount(found)) {
    return null;
  }
  const metres = metresOf(found);
  // To the centimetre, as the API keeps a pool: 25 yd are 22.86 m.
  return metres !== null && metres > 0 ? Math.round(metres * 100) / 100 : null;
}

/** The whole seconds a workout stood paused: the time between its start and
 * its end less the seconds Health says it lasted. Never the whole of it: a
 * workout lasts a second at least. 0 when Health says no duration. */
export function pausedSeconds(
  startMs: number,
  endMs: number,
  durationS: number | null,
): number {
  if (durationS === null) {
    return 0;
  }
  const elapsed = Math.round((endMs - startMs) / 1000);
  const paused = elapsed - Math.round(durationS);
  return Math.max(0, Math.min(paused, elapsed - 1));
}

/** The metres of a workout as a whole number; 0 without any. */
export function wholeMetres(metres: number | null): number {
  return metres !== null && Number.isFinite(metres) && metres > 0
    ? Math.round(metres)
    : 0;
}

/** The average and the maximum of the heart rate written between `startMs`
 * and `endMs`; null when there is none, when reading was refused (Health
 * never says so) or when the phone has no reader. The first reading asks
 * for the permission. */
export async function tracklessHeart(
  reader: HeartReader | null,
  startMs: number,
  endMs: number,
): Promise<HeartSummary | null> {
  if (reader === null) {
    return null;
  }
  try {
    if (!(await reader.available())) {
      return null;
    }
    await reader.ask();
  } catch {
    return null;
  }
  return heartSummary(await readHeart(reader, startMs, endMs));
}
