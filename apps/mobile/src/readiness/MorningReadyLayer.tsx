import { useEffect } from "react";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { subscribeLanguage } from "../i18n/language";
import { phoneReminder, syncReadyNotice } from "./morningReady";
import { READINESS_ON } from "./readinessOn";

/**
 * The morning notification of «Ready today?» kept as its setting says
 * (TASK-603 part B3): set again as the app opens, at each new language
 * (its words are written when it is scheduled) and when another account
 * signs in (the setting is the account's). Never asks the phone: the card
 * does, once (`askOnFirstCard`). Nothing while «Ready today?» is off.
 * Shows nothing.
 */
export function MorningReadyLayer() {
  const { owner } = useActivitiesDoor();
  useEffect(() => {
    if (!READINESS_ON) return;
    const again = () => void syncReadyNotice(phoneReminder.load());
    again();
    return subscribeLanguage(again);
  }, [owner]);
  return null;
}
