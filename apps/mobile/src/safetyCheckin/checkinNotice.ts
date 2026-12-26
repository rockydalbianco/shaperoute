import {
  SAFETY_CHECK_CATEGORY,
  type SafetyCheckin,
  type SafetyPushKind,
} from "@shaperoute/shared-types";
import * as Notifications from "expo-notifications";
import { Alert } from "react-native";

import { isRecord } from "../api/guards";
import { t } from "../i18n";
import { timeOfDay } from "../units/timeOfDay";
import { CHECKIN_TITLE, sendOrAsk, WARNED } from "./checkinAlerts";
import { sayArrived, sayOk, watchCheckin } from "./checkinStore";
import type { SafetyApi } from "./safetyApi";

/**
 * «Are you OK?», the notification of a safety check-in to who is out
 * (TASK-597 part C2, ADR-0463): its two buttons, «I'm OK» and «I've
 * arrived», and what a touch does.
 *
 * Each button opens the app: answered out of sight, an answer that did not
 * reach the server (no network, the app closed by the phone) would look
 * given while the contacts are about to be warned.
 */

const CHECK_KIND: SafetyPushKind = "safety_check";

const OK_BUTTON = "safety_ok";
const ARRIVED_BUTTON = "safety_arrived";

export type CheckAnswer = "ok" | "arrived" | null;

/** «Are you OK?» touched: the share it is about, and the button, null for
 * the notification itself. */
export type TouchedCheck = { shareId: string; answer: CheckAnswer };

/** Tells the phone the buttons, in the app's language now. Best effort: a
 * phone that refuses shows the notification without buttons. */
export async function declareCheckButtons(): Promise<void> {
  const options = { opensAppToForeground: true };
  try {
    await Notifications.setNotificationCategoryAsync(SAFETY_CHECK_CATEGORY, [
      { identifier: OK_BUTTON, buttonTitle: t("I'm OK"), options },
      { identifier: ARRIVED_BUTTON, buttonTitle: t("I've arrived"), options },
    ]);
  } catch {
    // Expo Go, a phone that refuses.
  }
}

/** The check-in a touched notification asks about; null for any other. */
export function touchedCheck(
  data: unknown,
  button: string | null,
): TouchedCheck | null {
  if (
    !isRecord(data) ||
    data.kind !== CHECK_KIND ||
    typeof data.share_id !== "string" ||
    data.share_id === ""
  ) {
    return null;
  }
  return {
    shareId: data.share_id,
    answer: button === OK_BUTTON ? "ok" : button === ARRIVED_BUTTON ? "arrived" : null,
  };
}

/** What the touch does: a button answers; the notification itself opens the
 * question in the app, whatever is on screen. */
export async function answerCheck(
  api: SafetyApi,
  { shareId, answer }: TouchedCheck,
): Promise<void> {
  if (answer === "ok") {
    await sendOrAsk(() => sayOk(api, shareId));
  } else if (answer === "arrived") {
    await sendOrAsk(() => sayArrived(api, shareId));
  } else {
    let checkin: SafetyCheckin | null = null;
    await sendOrAsk(async () => {
      const outcome = await watchCheckin(api, shareId);
      checkin = outcome.kind === "ok" ? outcome.value : null;
      return outcome;
    });
    if (checkin !== null) {
      askOnScreen(api, shareId, checkin);
    }
  }
}

/** Nothing to ask for a check-in that is over. */
function askOnScreen(api: SafetyApi, shareId: string, checkin: SafetyCheckin): void {
  if (checkin.state === "ok" || checkin.state === "ended") {
    return;
  }
  const alerted = checkin.state === "alerted";
  Alert.alert(
    t(CHECKIN_TITLE),
    alerted
      ? t(WARNED)
      : t("Check-in on · back by {time}", {
          time: timeOfDay(Date.parse(checkin.back_by)),
        }),
    [
      { text: t("Not now"), style: "cancel" },
      ...(alerted
        ? []
        : [
            {
              text: t("I've arrived"),
              onPress: () => void sendOrAsk(() => sayArrived(api, shareId)),
            },
          ]),
      {
        text: t("I'm OK"),
        onPress: () => void sendOrAsk(() => sayOk(api, shareId)),
      },
    ],
  );
}
