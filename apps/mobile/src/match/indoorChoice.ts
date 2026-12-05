import type { IndoorMatchSport } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";

import { keptDocument } from "../storage/keptValue";

/**
 * «Indoors» on the sheet before the whistle, remembered (TASK-552 part B6b,
 * the user's choice «SI INTERRUTTORE»): the next match of the same sport
 * opens with it as the last one left it. One for each sport, since
 * five-a-side is often played indoors and football seldom. A choice of the
 * phone's, the same for every account, as the pool's (pool/poolChoice.ts):
 * it says nothing of anyone.
 */

export const INDOOR_CHOICE_FILE = "indoor-choice.json";

export type IndoorChoice = Readonly<Record<IndoorMatchSport, boolean>>;

/** Outdoors the first time, for both. */
export const OUTDOORS: IndoorChoice = { football: false, futsal: false };

const kept = keptDocument(INDOOR_CHOICE_FILE);

function choiceFrom(value: unknown): IndoorChoice {
  if (typeof value !== "object" || value === null) {
    return OUTDOORS;
  }
  const item = value as Record<string, unknown>;
  return {
    football: item.football === true,
    futsal: item.futsal === true,
  };
}

export function loadIndoorChoice(): IndoorChoice {
  return choiceFrom(kept.load());
}

/** Told of each change, while the app is open. */
const listeners = new Set<(choice: IndoorChoice) => void>();

/** Remembers «Indoors» for `sport`. A phone that refuses keeps nothing:
 * the switch still holds while the app is open. */
export function saveIndoor(sport: IndoorMatchSport, indoors: boolean): void {
  const next = { ...loadIndoorChoice(), [sport]: indoors };
  kept.save(next);
  for (const listener of [...listeners]) {
    listener(next);
  }
}

/** Whether the sheet of `sport` opens with «Indoors» on, following its
 * changes. */
export function useIndoorChoice(sport: IndoorMatchSport): boolean {
  const [choice, setChoice] = useState(loadIndoorChoice);
  useEffect(() => {
    listeners.add(setChoice);
    return () => {
      listeners.delete(setChoice);
    };
  }, []);
  return choice[sport];
}
