/**
 * A sign-out the API has not heard yet (TASK-594, ADR-0460).
 *
 * On the phone «Sign out» forgets the token at once and tells the API when
 * it can (`useAccount.signOut`): a token nobody holds opens nothing. In the
 * browser the session is an HttpOnly cookie, which only the API's answer to
 * DELETE /session takes away. If that request fails (no network, a server
 * that does not answer) the cookie is still there, in a browser that may be
 * somebody else's next.
 *
 * So the sign-out is **owed** until the API has answered it: the mark is
 * kept in the browser before the request leaves, the request is sent again
 * until it gets through (`settle`), and while it is owed `webFetch.ts`
 * lets no other request leave with the cookie.
 *
 * Nothing in the app reads this yet (part A2b mounts `webFetch`).
 */

import type { Kept } from "./keptSecrets";

/** Where the mark is kept. Its value says nothing: that it is there does. */
export const OWED_KEY = "muw.sign-out-owed";

/** Between one try that failed and the next: a page that asks ten things
 * at once sends one sign-out, not ten. */
export const RETRY_AFTER_MS = 5_000;

export type OwedSignOut = {
  /** True while the API has not answered a sign-out. */
  owed(): boolean;
  /** A sign-out is about to leave: owed from now. */
  owe(): void;
  /** The API answered it. */
  paid(): void;
  /**
   * Sends what is owed with `send` (true when the API answered it), unless
   * a try failed less than RETRY_AFTER_MS ago. One try at a time: who asks
   * meanwhile waits for the same one. True when nothing is owed any more.
   */
  settle(send: () => Promise<boolean>): Promise<boolean>;
  /** The same wait for a sign-out the app itself is sending. */
  during(sending: Promise<boolean>): Promise<boolean>;
};

/**
 * `kept` is the browser's `localStorage` (`browserKept()`): the mark must
 * outlive the page. Without one, or with one that refuses, it lasts as long
 * as the page does. `now` is a clock in milliseconds.
 */
export function owedSignOut(
  kept: Kept | null,
  now: () => number = Date.now,
): OwedSignOut {
  // Owed by this page alone: only when the browser would not keep the
  // mark. Otherwise the kept mark is the one truth, for every page of the
  // browser: a sign-out another page got through is owed here no more, and
  // is not sent again over a session opened since.
  let here = false;
  let trying: Promise<boolean> | null = null;
  let failedAt: number | null = null;

  function owed(): boolean {
    if (here) {
      return true;
    }
    try {
      return kept !== null && kept.getItem(OWED_KEY) !== null;
    } catch {
      return false;
    }
  }

  function owe(): void {
    try {
      if (kept !== null) {
        kept.setItem(OWED_KEY, "1");
        return;
      }
    } catch {
      // Kept by the page alone, then.
    }
    here = true;
  }

  function paid(): void {
    here = false;
    failedAt = null;
    try {
      kept?.removeItem(OWED_KEY);
    } catch {
      // A mark that cannot be removed was not written either.
    }
  }

  function during(sending: Promise<boolean>): Promise<boolean> {
    const one: Promise<boolean> = sending
      .catch(() => false)
      .then((answered) => {
        if (trying === one) {
          trying = null;
        }
        if (answered) {
          paid();
        } else {
          failedAt = now();
        }
        return !owed();
      });
    trying = one;
    return one;
  }

  function settle(send: () => Promise<boolean>): Promise<boolean> {
    if (trying !== null) {
      return trying;
    }
    if (!owed()) {
      return Promise.resolve(true);
    }
    if (failedAt !== null && now() - failedAt < RETRY_AFTER_MS) {
      return Promise.resolve(false);
    }
    let sending: Promise<boolean>;
    try {
      sending = send();
    } catch {
      sending = Promise.resolve(false);
    }
    return during(sending);
  }

  return { owed, owe, paid, settle, during };
}
