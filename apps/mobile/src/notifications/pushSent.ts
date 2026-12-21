import type { PushLanguage } from "@shaperoute/shared-types";
import * as SecureStore from "expo-secure-store";

/**
 * The push token this phone gave the API last, for which account, in which
 * language and in which session (TASK-262): the app sends it again only
 * when one of them changes, so a phone sends its token once, not at each
 * opening. Kept in the keychain with the session (`../account/sessionStore`).
 *
 * `session` is `sessionMark` of the session it was sent in, never the
 * session's token: a new sign-in sends it again, since the API forgets an
 * account's push tokens when its password changes (TASK-567 part B). A
 * record kept before has none, and the token goes once more.
 */
export type PushSent = {
  userId: number;
  token: string;
  language: PushLanguage;
  session?: string;
};

const SENT_KEY = "shaperoute.push-token";

function isSent(value: unknown): value is PushSent {
  return (
    typeof value === "object" &&
    value !== null &&
    "userId" in value &&
    typeof value.userId === "number" &&
    "token" in value &&
    typeof value.token === "string" &&
    "language" in value &&
    typeof value.language === "string" &&
    (!("session" in value) || typeof value.session === "string")
  );
}

/**
 * A short mark of the session `sessionToken` (FNV-1a, 32 bits, 8 hex
 * digits): enough to tell one session from the next, too little to say
 * anything of the token, which is never kept here.
 */
export function sessionMark(sessionToken: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < sessionToken.length; i += 1) {
    hash ^= sessionToken.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/** What was sent last; null when nothing was, or it does not read. */
export function loadPushSent(): PushSent | null {
  try {
    const kept = SecureStore.getItem(SENT_KEY);
    if (typeof kept !== "string") {
      return null;
    }
    const sent: unknown = JSON.parse(kept);
    return isSent(sent) ? sent : null;
  } catch {
    return null;
  }
}

export async function savePushSent(sent: PushSent): Promise<void> {
  try {
    await SecureStore.setItemAsync(SENT_KEY, JSON.stringify(sent));
  } catch {
    // Sent again at the next opening: the API keeps one row all the same.
  }
}

export async function forgetPushSent(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(SENT_KEY);
  } catch {
    // Nothing kept.
  }
}
