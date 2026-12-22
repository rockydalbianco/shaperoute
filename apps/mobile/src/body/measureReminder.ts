import * as Notifications from "expo-notifications";
import { useSyncExternalStore } from "react";

import { currentOwner, onOwnerChange } from "../account/currentOwner";
import { t } from "../i18n";
import { subscribeLanguage } from "../i18n/language";
import { addDays, isLocalDay, type LocalDay, monthOf } from "../nutrition/localDay";
import {
  askPushPermission,
  type PushPermission,
  pushPermission,
} from "../notifications/pushDevice";
import type { KeptValue } from "../storage/keptValue";
import { ownedKept } from "../storage/ownedKept";
import { MEASURES, type Measurements } from "./measurements";
import { MEASUREMENTS_ON } from "./measurementsOn";
import { MEASURE_NOTICE_KIND } from "./measuresDoor";
import { MEASURE_MONTH_ON, measuresPaused } from "./measureMonthOn";

/**
 * The body measurements once a month (TASK-674 part A, ADR-0397
 * precisazione 17; the user's choices 1 and 4 of 2026-12-22/23): a
 * notification of the phone on the 1st of each month at 9, off until the
 * user turns it on, and a card in the diary from the 1st until the month's
 * measurements are written.
 *
 * Local only: no push token, nothing to the server, which never learns that
 * the measurements exist nor when. The notification's words hold no number
 * and no word about the body: they show on the lock screen.
 *
 * The setting (on or off, the day of the last «Not now») is the account's,
 * in a file of its own (`ownedKept`), deleted with the account
 * (phoneOwners.ts); not inside `body-measurements.json`, which an older app
 * would write back without it. Another account signing in, or none, sets
 * the notification again from its own setting: signing out takes it back.
 * The notification carries the account it was set for: touched under
 * another account it opens nothing (openTarget.ts).
 *
 * The phone's clock decides: a calendar trigger of the 1st at 9 in the
 * phone's own time, so a new time zone or the change to summer time keeps
 * it at 9 where the phone is. It comes every 1st, even when the month's
 * measurements were written already in the first hours of the 1st (a
 * repeating notification cannot skip a month; the task file's «una
 * notifica il 1° di ogni mese alle 9»); the card then does not show.
 *
 * Switched off (`MEASURE_MONTH_ON`): nothing is scheduled, nothing is
 * asked, and one scheduled before is taken back at the next sign-in.
 */

export const MEASURE_MONTH_FILE = "measure-month.json";

/** The name of the one notification, and its kind in its data: its own, so
 * it never takes back another local notification of the app. */
export const MEASURE_NOTICE_ID = "muw-measure-month";
export { MEASURE_NOTICE_KIND };

/** The user's choice 1: the 1st of each month, at 9. */
export const MEASURE_NOTICE_DAY = 1;
export const MEASURE_NOTICE_HOUR = 9;

/** «Not now» takes the card away for a week, as for the weight. */
export const MEASURE_NOT_NOW_DAYS = 7;

export type MeasureMonth = {
  /** «Remind me every month». */
  on: boolean;
  /** The day of the last «Not now» on the card. */
  notNow: LocalDay | null;
};

export const FIRST_MEASURE_MONTH: MeasureMonth = { on: false, notNow: null };

/** Whether the part is switched on: only with the measurements on too. */
export function measureMonthSwitchedOn(): boolean {
  return MEASURE_MONTH_ON && MEASUREMENTS_ON;
}

/** What of `data` is a setting: each field that does not read is as at first. */
export function measureMonthOf(data: unknown): MeasureMonth {
  if (typeof data !== "object" || data === null) {
    return FIRST_MEASURE_MONTH;
  }
  const raw = data as Record<string, unknown>;
  return {
    on: raw.on === true,
    notNow: isLocalDay(raw.notNow) ? raw.notNow : null,
  };
}

/** The latest day any measurement was written; null with none. */
export function lastMeasureDay(measurements: Measurements): LocalDay | null {
  let last: LocalDay | null = null;
  for (const measure of MEASURES) {
    const day = measurements[measure][measurements[measure].length - 1]?.day;
    if (day !== undefined && (last === null || day > last)) {
      last = day;
    }
  }
  return last;
}

/**
 * Whether the diary shows «Time for your measurements» on `today` (the
 * user's choice 4): only to who wrote a measurement already, from the 1st
 * of the month until one of the month is written, and not in the week
 * after a «Not now». Never while the measurements are paused (TASK-673).
 */
export function measuresDue(
  measurements: Measurements,
  setting: MeasureMonth,
  today: LocalDay,
  switchedOn: boolean = measureMonthSwitchedOn(),
  paused: boolean = measuresPaused(),
): boolean {
  if (!switchedOn || paused || !isLocalDay(today)) {
    return false;
  }
  const last = lastMeasureDay(measurements);
  if (last === null || monthOf(last) === monthOf(today)) {
    return false;
  }
  return (
    setting.notNow === null || today >= addDays(setting.notNow, MEASURE_NOT_NOW_DAYS)
  );
}

export type MeasureMonthStore = {
  load(): MeasureMonth;
  /** Keeps the setting. False when the phone refuses. */
  save(setting: MeasureMonth): boolean;
};

export function measureMonthStore(kept: () => KeptValue): MeasureMonthStore {
  return {
    load: () => measureMonthOf(kept().load()),
    save: (setting) => kept().save(measureMonthOf(setting)),
  };
}

let file: KeptValue | null = null;

/** The setting of the account signed in, its file made at first use. */
export const phoneMeasureMonth: MeasureMonthStore = measureMonthStore(() => {
  file ??= ownedKept(MEASURE_MONTH_FILE);
  return file;
});

/** The phone's scheduled notifications; the tests put their own. */
export type MeasureNotifier = {
  /** The names of all the notifications the app has scheduled. */
  scheduled: () => Promise<string[]>;
  /** The one notification, on the 1st of each month at 9, for the
   * account `owner`. */
  schedule: (title: string, body: string, owner: number) => Promise<void>;
  cancel: (id: string) => Promise<void>;
};

export const PHONE_MEASURE_NOTIFIER: MeasureNotifier = {
  async scheduled() {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.map((request) => request.identifier);
  },
  async schedule(title, body, owner) {
    // No channel of its own: Android's channel of the app's notifications.
    await Notifications.scheduleNotificationAsync({
      identifier: MEASURE_NOTICE_ID,
      content: {
        title,
        body,
        sound: true,
        data: { kind: MEASURE_NOTICE_KIND, owner },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
        day: MEASURE_NOTICE_DAY,
        hour: MEASURE_NOTICE_HOUR,
        minute: 0,
      },
    });
  },
  async cancel(id) {
    await Notifications.cancelScheduledNotificationAsync(id);
  },
};

/** What the phone is asked: whether it allows notifications, without asking
 * the user, and the question itself. */
export type MeasurePhone = {
  permission: () => Promise<PushPermission>;
  ask: () => Promise<PushPermission>;
  notifier: MeasureNotifier;
};

export const THIS_PHONE: MeasurePhone = {
  permission: pushPermission,
  ask: askPushPermission,
  notifier: PHONE_MEASURE_NOTIFIER,
};

/** One sync after the other: two quick changes never leave two notices. */
let queue: Promise<void> = Promise.resolve();

/**
 * Makes the phone's notification that of `setting`: takes back ours (by its
 * name, never another's) and, with the part on, the setting on, the
 * measurements not paused, an account signed in and the phone allowing
 * notifications, schedules it again in the app's language now. Never asks
 * the user. Best effort: a phone that refuses leaves what it had.
 */
export function syncMeasureNotice(
  setting: MeasureMonth,
  phone: MeasurePhone = THIS_PHONE,
  switchedOn: boolean = measureMonthSwitchedOn(),
  paused: boolean = measuresPaused(),
  owner: number | null = currentOwner(),
): Promise<void> {
  queue = queue.then(async () => {
    try {
      for (const id of await phone.notifier.scheduled()) {
        if (id === MEASURE_NOTICE_ID) await phone.notifier.cancel(id);
      }
      if (!switchedOn || paused || !setting.on || owner === null) return;
      if ((await phone.permission()) !== "granted") return;
      await phone.notifier.schedule(
        t("Your monthly check-in"),
        t("Open MuW when you have a minute."),
        owner,
      );
    } catch {
      // Expo Go, a phone that refuses: nothing scheduled, nothing lost.
    }
  });
  return queue;
}

let current: MeasureMonth | null = null;
const listeners = new Set<() => void>();

function tell(): void {
  for (const listener of listeners) {
    listener();
  }
}

/** The setting now; read from the phone on first use. */
export function appMeasureMonth(): MeasureMonth {
  if (current === null) {
    current = phoneMeasureMonth.load();
  }
  return current;
}

export function subscribeMeasureMonth(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The setting of the account signed in, and a new render at each change. */
export function useMeasureMonth(): MeasureMonth {
  return useSyncExternalStore(subscribeMeasureMonth, appMeasureMonth);
}

/** Keeps a change of the setting and sets the notification again. */
export function keepMeasureMonth(
  change: Partial<MeasureMonth>,
  phone: MeasurePhone = THIS_PHONE,
): Promise<void> {
  const next = measureMonthOf({ ...appMeasureMonth(), ...change });
  current = next;
  phoneMeasureMonth.save(next);
  tell();
  return syncMeasureNotice(next, phone);
}

/** «Not now» on the card, on `today`. */
export function measuresNotNow(today: LocalDay): void {
  void keepMeasureMonth({ notNow: today });
}

/**
 * «Remind me every month» turned on or off. On, the phone is asked for
 * notifications first, only now that the person turned it on; refused, it
 * stays off and the answer says so. Switched off, nothing is asked or kept.
 */
export async function turnMeasureMonth(
  on: boolean,
  phone: MeasurePhone = THIS_PHONE,
  switchedOn: boolean = measureMonthSwitchedOn(),
): Promise<"on" | "off" | "refused"> {
  if (!switchedOn) {
    return "off";
  }
  if (on) {
    const answer = await phone.ask();
    if (answer !== "granted") {
      await keepMeasureMonth({ on: false }, phone);
      return "refused";
    }
  }
  await keepMeasureMonth({ on }, phone);
  return on ? "on" : "off";
}

/** Forgets what was read: for the tests, which each start from their files. */
export function forgetMeasureMonth(): void {
  current = null;
  file = null;
  tell();
}

// Another account signed in, or none (TASK-507): its own setting, and the
// notification as it says; signing out takes it back, and so does a sign-in
// with the part switched off.
onOwnerChange(() => {
  current = phoneMeasureMonth.load();
  tell();
  void syncMeasureNotice(current);
});

// Its words are written when it is scheduled: again in the new language.
subscribeLanguage(() => {
  if (measureMonthSwitchedOn() && appMeasureMonth().on) {
    void syncMeasureNotice(appMeasureMonth());
  }
});
