import * as Notifications from "expo-notifications";

import { t } from "../i18n";
import {
  askPushPermission,
  type PushPermission,
  pushPermission,
} from "../notifications/pushDevice";
import type { KeptValue } from "../storage/keptValue";
import { ownedKept } from "../storage/ownedKept";
import { READINESS_ON } from "./readinessOn";

/**
 * The morning notification of «Ready today?» (TASK-603 part B3, ADR-0470;
 * the user's choices of 2026-12-09, question 9, and of 2026-12-10, «No,
 * accesa»): a local notification each day at 7:30, the time changeable on
 * the page, on from the start. Its words hold no number: the score needs
 * the night just ended, which the phone reads only when the app opens.
 *
 * The phone's permission is asked once, the first time the card shows on
 * «Today», never as the app opens (`askOnFirstCard`). Refused: nothing is
 * scheduled, the setting turns off and the page says why; the card never
 * asks again. Local only: nothing goes to the server.
 *
 * The setting is kept on this phone in a file of the account signed in, as
 * this morning's face is (`feelingStore.ts`). While `READINESS_ON` is off
 * nothing is asked and nothing is scheduled.
 */

export type ReadyReminder = {
  on: boolean;
  /** When the notification shows, on the phone's clock. */
  hour: number;
  minute: number;
  /** The card has asked the phone for notifications already. */
  asked: boolean;
};

/** Until the user says otherwise: on, at 7:30, not asked yet. */
export const FIRST_REMINDER: ReadyReminder = {
  on: true,
  hour: 7,
  minute: 30,
  asked: false,
};

export const READY_REMINDER_FILE = "readiness-reminder.json";

function whole(value: unknown, from: number, to: number): number | null {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= from &&
    value <= to
    ? value
    : null;
}

/** What of `data` is a setting: each field that does not read is as at first. */
export function reminderOf(data: unknown): ReadyReminder {
  if (typeof data !== "object" || data === null) return FIRST_REMINDER;
  const raw = data as Record<string, unknown>;
  return {
    on: typeof raw.on === "boolean" ? raw.on : FIRST_REMINDER.on,
    hour: whole(raw.hour, 0, 23) ?? FIRST_REMINDER.hour,
    minute: whole(raw.minute, 0, 59) ?? FIRST_REMINDER.minute,
    asked: raw.asked === true,
  };
}

export type ReminderStore = {
  load(): ReadyReminder;
  /** Keeps the setting. False when the phone refuses. */
  save(reminder: ReadyReminder): boolean;
};

export function reminderStore(kept: () => KeptValue): ReminderStore {
  return {
    load: () => reminderOf(kept().load()),
    save: (reminder) => kept().save(reminderOf(reminder)),
  };
}

let file: KeptValue | null = null;

/** The setting of the account signed in, its file made at first use. */
export const phoneReminder: ReminderStore = reminderStore(() => {
  file ??= ownedKept(READY_REMINDER_FILE);
  return file;
});

/** The name of the one notification, and its kind in its data. */
export const READY_NOTICE_ID = "morning-ready";
export const READY_NOTICE_KIND = "morning_ready";

/** The phone's scheduled notifications; the tests put their own. */
export type ReadyNotifier = {
  /** The names of all the notifications the app has scheduled. */
  scheduled: () => Promise<string[]>;
  /** One notification each day at `hour`:`minute`. */
  schedule: (
    hour: number,
    minute: number,
    title: string,
    body: string,
  ) => Promise<void>;
  cancel: (id: string) => Promise<void>;
};

export const PHONE_READY_NOTIFIER: ReadyNotifier = {
  async scheduled() {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.map((request) => request.identifier);
  },
  async schedule(hour, minute, title, body) {
    await Notifications.scheduleNotificationAsync({
      identifier: READY_NOTICE_ID,
      content: { title, body, sound: true, data: { kind: READY_NOTICE_KIND } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
    });
  },
  async cancel(id) {
    await Notifications.cancelScheduledNotificationAsync(id);
  },
};

/** What the phone is asked: whether it allows notifications, without asking
 * the user, and the question itself. */
export type ReadyPhone = {
  permission: () => Promise<PushPermission>;
  ask: () => Promise<PushPermission>;
  notifier: ReadyNotifier;
};

export const THIS_PHONE: ReadyPhone = {
  permission: pushPermission,
  ask: askPushPermission,
  notifier: PHONE_READY_NOTIFIER,
};

/** One sync after the other: two quick changes never leave two notices. */
let queue: Promise<void> = Promise.resolve();

/**
 * Makes the phone's notification that of `reminder`: takes back ours (by
 * its name, never another's) and, with «Ready today?» on, the setting on
 * and the phone allowing notifications, schedules it again in the app's
 * language now. Never asks the user. Best effort: a phone that refuses
 * leaves what it had.
 */
export function syncReadyNotice(
  reminder: ReadyReminder,
  phone: ReadyPhone = THIS_PHONE,
  switchedOn: boolean = READINESS_ON,
): Promise<void> {
  queue = queue.then(async () => {
    try {
      for (const id of await phone.notifier.scheduled()) {
        if (id === READY_NOTICE_ID) await phone.notifier.cancel(id);
      }
      if (!switchedOn || !reminder.on) return;
      if ((await phone.permission()) !== "granted") return;
      await phone.notifier.schedule(
        reminder.hour,
        reminder.minute,
        t("Ready today?"),
        t("Good morning. See if you're ready to train today."),
      );
    } catch {
      // Expo Go, a phone that refuses: nothing scheduled, nothing lost.
    }
  });
  return queue;
}

/**
 * The first time the card shows: asks the phone for notifications, once.
 * Allowed, the notification is scheduled; refused, the setting turns off
 * and nothing is scheduled. Nothing when «Ready today?» is off, when the
 * setting is off or when the card asked already.
 */
export async function askOnFirstCard(
  store: ReminderStore = phoneReminder,
  phone: ReadyPhone = THIS_PHONE,
  switchedOn: boolean = READINESS_ON,
): Promise<void> {
  if (!switchedOn) return;
  const before = store.load();
  if (!before.on || before.asked) return;
  // Kept first: a card shown again while the phone asks never asks twice.
  store.save({ ...before, asked: true });
  const answer = await phone.ask();
  const after = { ...store.load(), asked: true };
  if (answer !== "granted") {
    store.save({ ...after, on: false });
    return;
  }
  await syncReadyNotice(after, phone, switchedOn);
}

/** "7:30", "23:05": the time as the setting shows it. */
export function readyClock(reminder: ReadyReminder): string {
  return `${reminder.hour}:${String(reminder.minute).padStart(2, "0")}`;
}
