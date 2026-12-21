import { useEffect } from "react";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { useKeptPlans } from "../gym/plans";
import { useFollowsDoor } from "../social/followsDoor";
import { appUnits } from "../units/units";
import { readDone } from "./calendarData";
import type { DoneItem } from "./calendarEvents";
import { PHONE_CALENDAR_ON } from "./calendarOn";
import { type CalendarKeeper, PHONE_KEEPER } from "./calendarStore";
import { syncCalendar } from "./calendarSync";
import { calendarAvailable, PHONE_CALENDAR, type PhoneCalendar } from "./phoneCalendar";

export type CalendarInStepProps = {
  /** PHONE_CALENDAR_ON; the tests turn it on. */
  enabled?: boolean;
  /** Whether the app was built with expo-calendar. */
  available?: boolean;
  phone?: PhoneCalendar;
  keeper?: CalendarKeeper;
  /** The activities done; the tests put their own. Null: not read. */
  read?: (sinceMs: number, history: boolean) => Promise<DoneItem[] | null>;
  now?: () => Date;
};

/**
 * Keeps MuW's calendar of the phone in step while the app is open
 * (TASK-635, ADR-0482): when the app opens, when the account's plans
 * change and when its activities do (one saved, imported or deleted).
 * Shows nothing. Does nothing with the feature off, in an app built
 * without expo-calendar, with «Add to calendar» off or signed out; never
 * asks the phone for the calendar: only the switch does.
 */
export function CalendarInStep({
  enabled = PHONE_CALENDAR_ON,
  available,
  phone = PHONE_CALENDAR,
  keeper = PHONE_KEEPER,
  read,
  now,
}: CalendarInStepProps): null {
  const { apiUrl, account } = useFollowsDoor();
  const { total } = useActivitiesDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const plans = useKeptPlans();

  useEffect(() => {
    if (!enabled || !(available ?? calendarAvailable())) {
      return;
    }
    const store = keeper.load();
    if (!store.on) {
      return;
    }
    let live = true;
    const items =
      read !== undefined
        ? read(store.sinceMs, store.history)
        : apiUrl === null || token === null
          ? Promise.resolve(null)
          : readDone({
              baseUrl: apiUrl,
              token,
              units: appUnits(),
              sinceMs: store.sinceMs,
              history: store.history,
            });
    void items
      .then((done) => {
        // A reading that did not come writes nothing.
        if (live && done !== null) {
          return syncCalendar(
            { plans, items: done, now: now?.() ?? new Date() },
            phone,
            keeper,
          );
        }
        return undefined;
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // `total` is here to write again when the account's activities change.
  }, [apiUrl, available, enabled, keeper, now, phone, plans, read, token, total]);

  return null;
}
