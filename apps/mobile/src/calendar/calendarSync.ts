import type { GymPlan } from "@shaperoute/shared-types";

import { calendarChanges, signature } from "./calendarDiff";
import { type DoneItem, wantedEvents } from "./calendarEvents";
import {
  type CalendarKeeper,
  type CalendarStore,
  EMPTY_STORE,
  PHONE_KEEPER,
} from "./calendarStore";
import {
  type CalendarAccess,
  PHONE_CALENDAR,
  type PhoneCalendar,
} from "./phoneCalendar";

/**
 * Keeps MuW's calendar of the phone in step with the plans and the
 * activities (TASK-635, ADR-0482). One way only, from MuW to the calendar:
 * an event changed by hand there is written again, never read back.
 *
 * Every event is written in the calendar `PhoneCalendar.calendar` gives,
 * and in no other: there is no other way here to reach an event.
 */

export type SyncInput = { plans: GymPlan[]; items: readonly DoneItem[]; now: Date };

/** How a round ended: nothing asked for (`off`), the phone says no
 * (`denied`), or the calendar is as wanted, with what was written. */
export type SyncOutcome =
  | { state: "off" }
  | { state: "denied" }
  | { state: "done"; created: number; updated: number; removed: number };

let last: Promise<unknown> = Promise.resolve();

/** One round after the other: two at once would write an event twice. */
function inTurn<T>(round: () => Promise<T>): Promise<T> {
  const next = last.then(round, round);
  last = next.catch(() => undefined);
  return next;
}

async function round(
  input: SyncInput,
  phone: PhoneCalendar,
  keeper: CalendarKeeper,
): Promise<SyncOutcome> {
  const kept = keeper.load();
  if (!kept.on) {
    return { state: "off" };
  }
  if ((await phone.access()) !== "granted") {
    return { state: "denied" };
  }
  const calendarId = await phone.calendar(kept.calendarId);
  // Another calendar than the one kept: that one is gone, with its events.
  const store: CalendarStore = {
    ...kept,
    calendarId,
    events: calendarId === kept.calendarId ? { ...kept.events } : {},
  };
  const wanted = wantedEvents(
    input.plans,
    input.items,
    input.now,
    store.sinceMs,
    store.history,
  );
  const changes = calendarChanges(wanted, store.events);
  let created = 0;
  let updated = 0;
  let removed = 0;
  try {
    for (const { key, id } of changes.remove) {
      await phone.remove(id);
      delete store.events[key];
      removed += 1;
    }
    for (const { id, event } of changes.update) {
      const sig = signature(event);
      if (await phone.update(id, event)) {
        store.events[event.key] = { id, sig };
        updated += 1;
      } else {
        // Deleted by hand in the calendar: written again.
        store.events[event.key] = { id: await phone.create(calendarId, event), sig };
        created += 1;
      }
    }
    for (const event of changes.create) {
      const id = await phone.create(calendarId, event);
      store.events[event.key] = { id, sig: signature(event) };
      created += 1;
    }
  } finally {
    // Stopped halfway: what was written is remembered, the rest comes at
    // the next round.
    keeper.save(store);
  }
  return { state: "done", created, updated, removed };
}

/** Writes what is missing, rewrites what changed, takes away what is not
 * wanted any more. Does nothing with the switch off or without access. */
export function syncCalendar(
  input: SyncInput,
  phone: PhoneCalendar = PHONE_CALENDAR,
  keeper: CalendarKeeper = PHONE_KEEPER,
): Promise<SyncOutcome> {
  return inTurn(() => round(input, phone, keeper));
}

/** «Add to calendar» turned on: the phone is asked, and with its yes the
 * activities from now on are written. The answer, to say when it is no. */
export function turnCalendarOn(
  now: Date,
  phone: PhoneCalendar = PHONE_CALENDAR,
  keeper: CalendarKeeper = PHONE_KEEPER,
): Promise<CalendarAccess> {
  return inTurn(async () => {
    const access = await phone.ask();
    if (access === "granted") {
      const kept = keeper.load();
      if (!kept.on) {
        keeper.save({ ...kept, on: true, sinceMs: now.getTime() });
      }
    }
    return access;
  });
}

/** Turned off: nothing more is written; what is in the calendar stays. */
export function turnCalendarOff(keeper: CalendarKeeper = PHONE_KEEPER): Promise<void> {
  return inTurn(async () => {
    keeper.save({ ...keeper.load(), on: false });
  });
}

/** «Add past activities too»: the next round writes the whole history. */
export function addPastActivities(
  keeper: CalendarKeeper = PHONE_KEEPER,
): Promise<void> {
  return inTurn(async () => {
    keeper.save({ ...keeper.load(), history: true });
  });
}

/** «Remove everything from the calendar»: MuW's calendar goes with all its
 * events, the switch is off and nothing is remembered. */
export function removeCalendar(
  phone: PhoneCalendar = PHONE_CALENDAR,
  keeper: CalendarKeeper = PHONE_KEEPER,
): Promise<void> {
  return inTurn(async () => {
    const kept = keeper.load();
    if (kept.calendarId !== null && (await phone.access()) === "granted") {
      await phone.removeCalendar(kept.calendarId);
    }
    keeper.save({ ...EMPTY_STORE, events: {} });
  });
}
