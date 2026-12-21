import type { WantedEvent } from "./calendarEvents";

/**
 * What has to change in the calendar for it to hold the wanted events and
 * no other of ours (TASK-635, ADR-0482): the difference between the list
 * wanted and what was written before, by key. Writing twice the same list
 * changes nothing.
 */

/** An event written: its id in the phone's calendar and what it said. */
export type WrittenEvent = { id: string; sig: string };

export type CalendarChanges = {
  create: WantedEvent[];
  update: { id: string; event: WantedEvent }[];
  /** The keys of the events to take away, with their ids. */
  remove: { key: string; id: string }[];
};

/** What an event says, to tell whether it changed. */
export function signature(event: WantedEvent): string {
  return JSON.stringify([
    event.title,
    event.notes,
    event.allDay,
    event.startMs,
    event.endMs,
  ]);
}

export function calendarChanges(
  wanted: readonly WantedEvent[],
  written: Readonly<Record<string, WrittenEvent>>,
): CalendarChanges {
  const changes: CalendarChanges = { create: [], update: [], remove: [] };
  const keys = new Set<string>();
  for (const event of wanted) {
    if (keys.has(event.key)) {
      // The same key twice: the first one stands.
      continue;
    }
    keys.add(event.key);
    const before = Object.prototype.hasOwnProperty.call(written, event.key)
      ? written[event.key]
      : undefined;
    if (before === undefined) {
      changes.create.push(event);
    } else if (before.sig !== signature(event)) {
      changes.update.push({ id: before.id, event });
    }
  }
  for (const [key, before] of Object.entries(written)) {
    if (!keys.has(key)) {
      changes.remove.push({ key, id: before.id });
    }
  }
  return changes;
}

/** Whether there is nothing to write. */
export function nothingToDo(changes: CalendarChanges): boolean {
  return (
    changes.create.length === 0 &&
    changes.update.length === 0 &&
    changes.remove.length === 0
  );
}
