import { Alert } from "react-native";

import type { AccountOutcome } from "../api/accounts";
import { t, tLater } from "../i18n";
import { isGone, NO_PUSH } from "./checkinApi";
import { safetyProblem } from "./safetyApi";

/**
 * What the safety check-in says over whatever is on screen (TASK-597 part
 * C2; texts approved by the user on 2026-12-25): the activity's own screen
 * may be gone, or never have been there (the app opened by «Are you OK?»).
 */

type Failed = Exclude<AccountOutcome<unknown>, { kind: "ok" }>;

/** In English; shown with t(). */
export const CHECKIN_TITLE = tLater("Safety check-in");
export const PUSH_OFF = tLater(
  "Turn on notifications: we ask «Are you OK?» before we warn your contacts.",
);
export const WARNED = tLater(
  "Your contacts have been warned. Tap «I'm OK» to tell them you're fine.",
);

export const NOT_ARMED = tLater("Couldn't turn on the check-in. Try again.");

/** The live link is over, and the check-in with it. */
export function sayCheckinClosed(): void {
  Alert.alert(
    t(CHECKIN_TITLE),
    t(
      "Your live link has ended, so the check-in is closed too. Your contacts won't be warned.",
    ),
  );
}

/** Why a check-in could not be turned on. */
export function armProblem(failed: Failed): string {
  return failed.kind === "api_error" && failed.message === NO_PUSH
    ? t(PUSH_OFF)
    : t(NOT_ARMED);
}

/** Something that did not go, with «Try again»; true for another try. */
export function askAgain(problem: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      t(CHECKIN_TITLE),
      problem,
      [
        { text: t("Not now"), style: "cancel", onPress: () => resolve(false) },
        { text: t("Try again"), onPress: () => resolve(true) },
      ],
      { cancelable: false },
    );
  });
}

/** `send` until it goes, or the person lets it be: «I'm OK» without network
 * must not look said. True once it went. */
export async function sendOrAsk(
  send: () => Promise<AccountOutcome<unknown>>,
): Promise<boolean> {
  for (;;) {
    const outcome = await send();
    if (outcome.kind === "ok") {
      return true;
    }
    if (isGone(outcome) || !(await askAgain(safetyProblem(outcome)))) {
      return false;
    }
  }
}

/** The activity, or its live, is over with the contacts already warned:
 * «Tell your contacts you're OK?». `onLater` when they were not told: said
 * «Not now», or the answer did not go. */
export function tellContactsOk(
  send: () => Promise<AccountOutcome<unknown>>,
  onLater: () => void,
): void {
  Alert.alert(
    t("Tell your contacts you're OK?"),
    undefined,
    [
      { text: t("Not now"), style: "cancel", onPress: onLater },
      {
        text: t("I'm OK"),
        onPress: () =>
          void sendOrAsk(send).then((went) => {
            if (!went) {
              onLater();
            }
          }),
      },
    ],
    { cancelable: false },
  );
}
