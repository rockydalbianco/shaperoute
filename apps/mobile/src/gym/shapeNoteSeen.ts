import { File, Paths } from "expo-file-system";
import { useCallback, useState } from "react";

/**
 * The safety note of the plans with shapes at their first opening (TASK-600
 * part D, ADR-0466; the note approved by the user on 2026-12-08, «under the
 * switch and at the first opening of a shape plan»). Under the switch it is
 * always there (TargetSteps.tsx); above the card of today it shows once,
 * until «OK».
 *
 * As the safety notice of the water (paddle/safetyNotice.ts), the phone
 * keeps it, not the account: another account on the same phone, or the
 * same after «Delete account», does not see it again; a new phone, or the
 * app installed again, shows it once more.
 */

/** The phone remembers here that the note was read. */
export const SHAPE_NOTE_FILE = "shape-plan-note.json";

// Read once in this run of the app: «OK» holds until it closes even on a
// phone that could not keep the file.
let seenNow = false;

/** True once «OK» was tapped on this phone; false when the file is missing
 * or does not read. */
export function shapeNoteSeen(): boolean {
  if (seenNow) {
    return true;
  }
  try {
    const file = new File(Paths.document, SHAPE_NOTE_FILE);
    if (!file.exists) {
      return false;
    }
    const data: unknown = JSON.parse(file.textSync());
    seenNow =
      typeof data === "object" && data !== null && "seen" in data && data.seen === true;
    return seenNow;
  } catch {
    return false;
  }
}

/** Keeps that the note was read; a phone that refuses keeps it until the
 * app closes, and shows the note again at the next opening. */
export function markShapeNoteSeen(): void {
  seenNow = true;
  try {
    const file = new File(Paths.document, SHAPE_NOTE_FILE);
    file.create({ overwrite: true });
    file.write(JSON.stringify({ seen: true }));
  } catch {
    // Read again at the next opening: the note shows once more.
  }
}

/** For tests: as a new opening of the app, the file aside. */
export function forgetShapeNoteSeen(): void {
  seenNow = false;
}

/** Whether the note shows now, and «OK», which keeps it read. */
export function useShapeNote(): { shown: boolean; read: () => void } {
  const [shown, setShown] = useState(() => !shapeNoteSeen());
  const read = useCallback(() => {
    markShapeNoteSeen();
    setShown(false);
  }, []);
  return { shown, read };
}
