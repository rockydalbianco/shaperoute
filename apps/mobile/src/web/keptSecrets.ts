/**
 * What the phone keeps in its keychain, kept by the browser (TASK-594,
 * ADR-0460): the three calls of `expo-secure-store` the app makes, over the
 * browser's `localStorage`.
 *
 * A browser has no keychain, and needs none: its session is an HttpOnly
 * cookie the page cannot read (`services/api`, web_session.py). What the
 * app keeps under the session's key there is who is signed in and the
 * placeholder of `webFetch.ts`, never a token of the API. So nothing kept
 * here is a secret; it is as private as the rest of what the app keeps in
 * that browser.
 *
 * Nothing in the app reads this yet: the part that builds the web app
 * (A2b) puts it in the place of `expo-secure-store` in the browser only.
 */

/**
 * Before each of the app's keys in `localStorage`: the same store holds
 * what other code of the page keeps (AsyncStorage in a browser is
 * `localStorage` too), and a name of the app's own never meets theirs.
 */
export const KEPT_PREFIX = "muw.kept.";

/** What of `localStorage` is used: a test passes its own. */
export type Kept = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

/** The browser's own, or null where a page may keep nothing (a private
 * window of some browsers throws at the first touch). */
export function browserKept(scope: { localStorage?: Kept } = globalThis): Kept | null {
  try {
    return scope.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * The calls of `expo-secure-store` over `kept`. They fail as the keychain's
 * do: `getItem` answers null for what is not there, and what cannot be
 * written rejects, which the app's own stores already take as «not kept».
 */
export function keptSecrets(kept: Kept | null = browserKept()): {
  getItem(key: string): string | null;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
} {
  return {
    getItem(key) {
      return kept === null ? null : kept.getItem(KEPT_PREFIX + key);
    },
    async setItemAsync(key, value) {
      if (kept === null) {
        throw new Error("This browser keeps nothing for the page.");
      }
      kept.setItem(KEPT_PREFIX + key, value);
    },
    async deleteItemAsync(key) {
      kept?.removeItem(KEPT_PREFIX + key);
    },
  };
}
