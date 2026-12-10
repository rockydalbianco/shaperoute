/**
 * The other pages of the same browser (TASK-594, ADR-0460; point B3 of the
 * review of the browser's session).
 *
 * A phone's token travels with the app that holds it. In a browser the
 * session is a cookie, one for every page of the site, while each page
 * remembers who it showed when it opened. Page A open as one person; in
 * page B that person signs out and another signs in: page A still shows
 * the first, and what it sends is now the second's.
 *
 * The browser tells every other page when one of them writes what it
 * keeps (the `storage` event). From that event this says whether the page
 * no longer shows who the browser holds, and must start again: it then
 * reads what is kept, as at any opening.
 *
 * Nothing in the app reads this yet: part A2b mounts it in the browser's
 * own entry file, with `window.addEventListener("storage", …)` and a
 * reload of the page.
 */

import { isRecord } from "../api/guards";

import { KEPT_PREFIX } from "./keptSecrets";
import { OWED_KEY } from "./owedSignOut";

/** The key of the session in `account/sessionStore.ts`; a test keeps the
 * two equal. */
export const SESSION_KEY = "shaperoute.session";

/** What a `storage` event says: `key` is null when a page emptied all it
 * kept. */
export type StorageChange = {
  key: string | null;
  oldValue: string | null;
  newValue: string | null;
};

/** Whose session `kept` is: the user's id, or null for none, or for one
 * that does not read. */
export function whoIsKept(kept: string | null): number | null {
  if (kept === null) {
    return null;
  }
  try {
    const session: unknown = JSON.parse(kept);
    const user = isRecord(session) ? session.user : null;
    return isRecord(user) && typeof user.id === "number" ? user.id : null;
  } catch {
    return null;
  }
}

/**
 * True when what another page wrote may mean this page shows the wrong
 * person. **When in doubt, yes**: starting again costs a reload, keeping
 * the session of before could show one person's page to another.
 *
 * - Everything kept was emptied, or the event does not read: yes.
 * - The kept session changed: yes, unless before and after it is one and
 *   the same person's (a name changed, the session renewed). A session
 *   that does not read is nobody known: yes.
 * - The mark of a sign-out owed appeared, or went: yes.
 * - Any other key is not about who is signed in: no.
 */
export function mustStartAgain(change: StorageChange): boolean {
  const { key, oldValue, newValue } = change;
  const text = (value: unknown): boolean => value === null || typeof value === "string";
  if (!text(key) || !text(oldValue) || !text(newValue) || key === null) {
    return true;
  }
  if (key === KEPT_PREFIX + SESSION_KEY) {
    const before = whoIsKept(oldValue);
    return before === null || before !== whoIsKept(newValue);
  }
  if (key === OWED_KEY) {
    return oldValue !== newValue;
  }
  return false;
}

/**
 * Starts the page again when another page changed who the browser holds.
 * `listen` is the browser's `storage` event (it returns what stops the
 * listening); `startAgain` reloads the page. Once: a page that is starting
 * again listens no more. An event that cannot even be looked at starts it
 * again too. Returns what stops it. Nothing of a session is written
 * anywhere from here: no log, no address.
 */
export function watchSession({
  listen,
  startAgain,
}: {
  listen(heard: (change: StorageChange) => void): () => void;
  startAgain(): void;
}): () => void {
  let done = false;
  let stop = (): void => {};
  stop = listen((change) => {
    if (done) {
      return;
    }
    let again: boolean;
    try {
      again = mustStartAgain(change);
    } catch {
      again = true;
    }
    if (again) {
      done = true;
      stop();
      startAgain();
    }
  });
  return () => {
    done = true;
    stop();
  };
}
