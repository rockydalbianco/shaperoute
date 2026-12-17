import type { IndoorCourtMatchSport } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";

import { keptDocument } from "../storage/keptValue";

/**
 * «Indoors» on the sheet before a match of basketball, tennis or padel,
 * remembered (TASK-552 part D1b-A, as football's indoorChoice.ts, the
 * user's choice «SI INTERRUTTORE»): the next match of the same sport opens
 * with it as the last one left it, one for each sport. A choice of the
 * phone's, the same for every account: it says nothing of anyone. Its own
 * file, so that football's stays as it was.
 */

export const COURT_INDOOR_CHOICE_FILE = "court-indoor-choice.json";

export type CourtIndoorChoice = Readonly<Record<IndoorCourtMatchSport, boolean>>;

/** Outdoors the first time, for the three. */
export const COURT_OUTDOORS: CourtIndoorChoice = {
  basketball: false,
  tennis: false,
  padel: false,
};

const kept = keptDocument(COURT_INDOOR_CHOICE_FILE);

function choiceFrom(value: unknown): CourtIndoorChoice {
  if (typeof value !== "object" || value === null) {
    return COURT_OUTDOORS;
  }
  const item = value as Record<string, unknown>;
  return {
    basketball: item.basketball === true,
    tennis: item.tennis === true,
    padel: item.padel === true,
  };
}

export function loadCourtIndoorChoice(): CourtIndoorChoice {
  return choiceFrom(kept.load());
}

/** Told of each change, while the app is open. */
const listeners = new Set<(choice: CourtIndoorChoice) => void>();

/** Remembers «Indoors» for `sport`. A phone that refuses keeps nothing:
 * the switch still holds while the app is open. */
export function saveCourtIndoorChoice(
  sport: IndoorCourtMatchSport,
  indoors: boolean,
): void {
  const next = { ...loadCourtIndoorChoice(), [sport]: indoors };
  kept.save(next);
  for (const listener of [...listeners]) {
    listener(next);
  }
}

/** Whether the sheet of `sport` opens with «Indoors» on, following its
 * changes. */
export function useCourtIndoorChoice(sport: IndoorCourtMatchSport): boolean {
  const [choice, setChoice] = useState(loadCourtIndoorChoice);
  useEffect(() => {
    listeners.add(setChoice);
    return () => {
      listeners.delete(setChoice);
    };
  }, []);
  return choice[sport];
}
