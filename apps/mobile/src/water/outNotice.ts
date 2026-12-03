import { useEffect } from "react";
import { Alert } from "react-native";

import { t, tLater } from "../i18n";
import { type KeptList, keptList } from "../storage/keptList";

/**
 * The notice before the first outing on the water recorded on this phone
 * (TASK-533 part B, ADR-0428; the words are the user's, approved on
 * 2026-12-02): MuW does not tell you whether to go out. One for the four
 * water sports: once read under sail, never again on a board either, as the
 * notice before a climb (mountain/climbNotice.ts).
 */

export const OUT_NOTICE_FILE = "out-notice.json";
export const OUT_NOTICE_TITLE = tLater("Before you go out");
export const OUT_NOTICE = tLater(
  "MuW records your session and shows the forecast wind: it does not tell you whether to go out. Go with your own gear, skills and judgement, and check the conditions before you set off.",
);
/** What the file keeps once the notice is read. */
const READ = "read";

function isRead(value: unknown): value is string {
  return value === READ;
}

const kept: KeptList<string> = keptList(OUT_NOTICE_FILE, isRead);
/** Read in this app run, even when the phone refused to keep it. */
let readNow = false;

type Show = (title: string, message: string, onRead: () => void) => void;

const alertOnce: Show = (title, message, onRead) =>
  Alert.alert(title, message, [{ text: t("Got it"), onPress: onRead }], {
    cancelable: false,
  });

/** Shows the notice unless it was read on this phone; true when shown. */
export function showOutNotice(
  show: Show = alertOnce,
  list: KeptList<string> = kept,
): boolean {
  if (readNow || list.load().includes(READ)) {
    return false;
  }
  show(t(OUT_NOTICE_TITLE), t(OUT_NOTICE), () => {
    readNow = true;
    list.save([READ]);
  });
  return true;
}

/** For the tests: as at the start of the app. */
export function resetOutNotice(): void {
  readNow = false;
}

/** The notice as the screen of an outing on the water opens. */
export function useOutNotice(water: boolean): void {
  useEffect(() => {
    if (water) {
      showOutNotice();
    }
  }, [water]);
}
