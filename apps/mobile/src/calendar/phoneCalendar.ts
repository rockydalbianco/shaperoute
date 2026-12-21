import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

import { color } from "../theme/tokens";
import type { WantedEvent } from "./calendarEvents";

/**
 * The phone's calendar, as MuW uses it (TASK-635, ADR-0482): one calendar
 * of its own, «MuW», and the events in it. No other calendar is listed for
 * its events, read or changed.
 *
 * expo-calendar is loaded only when it is used, and only in an app built
 * with it, as expo-contacts is (`contacts/phoneContacts.ts`): its native
 * module is asked for at load, so a binary built before it would fail at
 * the first import. There «Calendar» is simply not shown.
 *
 * The access asked is the full one: iOS lets an app with write-only access
 * add events, but not make a calendar of its own, change an event or take
 * one away (expo-calendar 57, `requestCalendarPermissions`).
 */

/** The calendar's name on the phone: a name, not translated. */
export const CALENDAR_TITLE = "MuW";

/** expo-calendar's native module (expo-calendar/src/ExpoCalendar.ts). */
const NATIVE_MODULE = "CalendarNext";

/** What the phone said: yes, no, or no for good (only its settings change it). */
export type CalendarAccess = "granted" | "denied" | "blocked";

/** The phone's calendar; the tests put their own. */
export type PhoneCalendar = {
  /** The answer given so far, without asking. */
  access(): Promise<CalendarAccess>;
  /** The system question the first time, then the answer given. */
  ask(): Promise<CalendarAccess>;
  /** The id of MuW's calendar: `id` when that calendar is still there, a
   * new one's otherwise. */
  calendar(id: string | null): Promise<string>;
  /** Writes an event in the calendar `calendarId`; its id. */
  create(calendarId: string, event: WantedEvent): Promise<string>;
  /** Rewrites an event; false when it is not there any more. */
  update(eventId: string, event: WantedEvent): Promise<boolean>;
  /** Takes an event away; one gone already is no error. */
  remove(eventId: string): Promise<void>;
  /** Takes the calendar away, with every event in it. */
  removeCalendar(id: string): Promise<void>;
};

/** What of expo-calendar 57 is used, written here so that this file reads
 * without the package: it comes with the build that has the calendar. */
type Permission = { granted: boolean; canAskAgain: boolean };
type EventDetails = {
  title: string;
  notes: string;
  allDay: boolean;
  startDate: Date;
  endDate: Date;
};
type LibEvent = {
  id: string;
  update(details: EventDetails): Promise<void>;
  delete(): Promise<void>;
};
type LibCalendar = {
  id: string;
  source?: unknown;
  sourceId?: string;
  createEvent(details: EventDetails): Promise<LibEvent>;
  delete(): Promise<void>;
};
type ExpoCalendarLib = {
  EntityTypes: { EVENT: string };
  CalendarAccessLevel: { OWNER: string };
  getCalendarPermissions(): Promise<Permission>;
  requestCalendarPermissions(): Promise<Permission>;
  getDefaultCalendarSync(): LibCalendar;
  createCalendar(details: Record<string, unknown>): Promise<LibCalendar>;
  ExpoCalendar: { get(id: string): Promise<LibCalendar> };
  ExpoCalendarEvent: { get(id: string): Promise<LibEvent> };
};

/** Whether this app was built with expo-calendar. */
export function calendarAvailable(): boolean {
  return requireOptionalNativeModule(NATIVE_MODULE) !== null;
}

/** expo-calendar, loaded at its first use. */
function lib(): ExpoCalendarLib {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("expo-calendar") as ExpoCalendarLib;
}

function accessOf(answer: Permission): CalendarAccess {
  if (answer.granted) {
    return "granted";
  }
  return answer.canAskAgain ? "denied" : "blocked";
}

/** An event as expo-calendar takes it. */
export function detailsOf(event: WantedEvent): EventDetails {
  return {
    title: event.title,
    notes: event.notes,
    allDay: event.allDay,
    startDate: new Date(event.startMs),
    endDate: new Date(event.endMs),
  };
}

/** What a new calendar is made with: on an iPhone beside the default
 * calendar (the same account, iCloud or the phone's own), on Android a
 * calendar of the phone that no account carries away. */
function newCalendar(calendars: ExpoCalendarLib): Record<string, unknown> {
  const common = {
    title: CALENDAR_TITLE,
    color: color.accent,
    entityType: calendars.EntityTypes.EVENT,
  };
  if (Platform.OS === "ios") {
    const beside = calendars.getDefaultCalendarSync();
    return { ...common, sourceId: beside.sourceId, source: beside.source };
  }
  return {
    ...common,
    name: CALENDAR_TITLE,
    source: { isLocalAccount: true, name: CALENDAR_TITLE, type: "LOCAL" },
    ownerAccount: CALENDAR_TITLE,
    accessLevel: calendars.CalendarAccessLevel.OWNER,
  };
}

export const PHONE_CALENDAR: PhoneCalendar = {
  async access() {
    try {
      return accessOf(await lib().getCalendarPermissions());
    } catch {
      return "denied";
    }
  },
  async ask() {
    try {
      const calendars = lib();
      const now = await calendars.getCalendarPermissions();
      if (now.granted || !now.canAskAgain) {
        return accessOf(now);
      }
      return accessOf(await calendars.requestCalendarPermissions());
    } catch {
      return "denied";
    }
  },
  async calendar(id) {
    const calendars = lib();
    if (id !== null) {
      try {
        return (await calendars.ExpoCalendar.get(id)).id;
      } catch {
        // Taken away in the phone's Calendar app: a new one.
      }
    }
    return (await calendars.createCalendar(newCalendar(calendars))).id;
  },
  async create(calendarId, event) {
    const calendar = await lib().ExpoCalendar.get(calendarId);
    return (await calendar.createEvent(detailsOf(event))).id;
  },
  async update(eventId, event) {
    let found: LibEvent;
    try {
      found = await lib().ExpoCalendarEvent.get(eventId);
    } catch {
      return false;
    }
    await found.update(detailsOf(event));
    return true;
  },
  async remove(eventId) {
    try {
      await (await lib().ExpoCalendarEvent.get(eventId)).delete();
    } catch {
      // Gone already.
    }
  },
  async removeCalendar(id) {
    try {
      await (await lib().ExpoCalendar.get(id)).delete();
    } catch {
      // Gone already.
    }
  },
};
