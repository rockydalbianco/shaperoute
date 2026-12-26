import { Alert, type AlertButton, Platform } from "react-native";

/**
 * A question with its choices, as the system's alert asks it (TASK-720).
 *
 * On iPhone it is the system's alert, as before. On Android the system's
 * alert shows three buttons and no more (React Native keeps the first three
 * and drops the rest without a word): a menu of four or more lost its last
 * ones there, «Stop sharing» among them. So on Android a question with more
 * than three choices is shown by the app itself (`ChoicesHost`), with every
 * choice; with three or fewer it stays the system's alert.
 *
 * Every question whose choices can be more than three goes through here: a
 * test reads the app's code and refuses an `Alert.alert` with more than
 * three buttons, or with buttons made on the way (`noLongAlert.test.ts`).
 */

/** The most buttons the system's alert of Android shows. */
export const ANDROID_ALERT_MOST = 3;

export type Asked = {
  /** Which question it is: a new one each time. */
  key: number;
  title: string;
  message?: string;
  choices: AlertButton[];
};

let asked: Asked[] = [];
let lastKey = 0;
/** The hosts on screen: with none, the system's alert is all there is. */
const hosts = new Set<() => void>();

function tell(): void {
  for (const host of [...hosts]) {
    host();
  }
}

/** The question on screen, or null: for `ChoicesHost`. */
export function askedNow(): Asked | null {
  return asked[0] ?? null;
}

/** `ChoicesHost` listens from when it is on screen. */
export function subscribeAsked(host: () => void): () => void {
  hosts.add(host);
  return () => {
    hosts.delete(host);
  };
}

/** The question `key` has had its answer: the next one, if any, shows. */
export function answered(key: number): void {
  asked = asked.filter((one) => one.key !== key);
  tell();
}

/** For the tests: no question waits. */
export function resetAsked(): void {
  asked = [];
  tell();
}

/**
 * Asks `title` with `choices`, as `Alert.alert(title, message, choices)`.
 * The choice styled «cancel» is the way out: on Android it is shown last,
 * and the back button and a touch outside choose it.
 */
export function askChoices(
  title: string,
  message: string | undefined,
  choices: AlertButton[],
): void {
  if (
    Platform.OS !== "android" ||
    choices.length <= ANDROID_ALERT_MOST ||
    hosts.size === 0
  ) {
    Alert.alert(title, message, choices);
    return;
  }
  lastKey += 1;
  asked = [...asked, { key: lastKey, title, message, choices }];
  tell();
}
