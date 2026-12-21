import { ownedKept } from "../storage/ownedKept";
import type { WrittenEvent } from "./calendarDiff";

/**
 * What the account keeps on this phone about its calendar (TASK-635,
 * ADR-0482): whether «Add to calendar» is on, which calendar of the phone
 * is MuW's, and which event stands for which plan day or activity. In the
 * account's own file (`ownedKept`): never sent anywhere.
 */

export const PHONE_CALENDAR_FILE = "phone-calendar.json";

export type CalendarStore = {
  on: boolean;
  /** The id of the calendar «MuW» on this phone; null before the first
   * writing and after «Remove everything». */
  calendarId: string | null;
  /** When the switch was turned on: activities from then on are written. */
  sinceMs: number;
  /** Whether the whole history was asked for. */
  history: boolean;
  /** The events written, by their key. */
  events: Record<string, WrittenEvent>;
};

export const EMPTY_STORE: CalendarStore = {
  on: false,
  calendarId: null,
  sinceMs: 0,
  history: false,
  events: {},
};

function isWritten(value: unknown): value is WrittenEvent {
  const one = value as WrittenEvent | null;
  return (
    typeof one === "object" &&
    one !== null &&
    typeof one.id === "string" &&
    typeof one.sig === "string"
  );
}

/** What the file says, checked; anything else is as a phone that never
 * turned the calendar on. */
export function readStore(value: unknown): CalendarStore {
  const kept = value as Partial<CalendarStore> | null;
  if (typeof kept !== "object" || kept === null) {
    return { ...EMPTY_STORE, events: {} };
  }
  const events: Record<string, WrittenEvent> = {};
  if (typeof kept.events === "object" && kept.events !== null) {
    for (const [key, one] of Object.entries(kept.events)) {
      if (isWritten(one)) {
        events[key] = { id: one.id, sig: one.sig };
      }
    }
  }
  return {
    on: kept.on === true,
    calendarId: typeof kept.calendarId === "string" ? kept.calendarId : null,
    sinceMs:
      typeof kept.sinceMs === "number" && Number.isFinite(kept.sinceMs)
        ? kept.sinceMs
        : 0,
    history: kept.history === true,
    events,
  };
}

/** The store's door: the tests put their own. */
export type CalendarKeeper = {
  load(): CalendarStore;
  save(store: CalendarStore): void;
};

export const PHONE_KEEPER: CalendarKeeper = {
  load() {
    return readStore(ownedKept(PHONE_CALENDAR_FILE).load());
  },
  save(store) {
    ownedKept(PHONE_CALENDAR_FILE).save(store);
  },
};
