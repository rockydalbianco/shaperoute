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
 * A mark this page did not write is another page's sign-out, or this
 * tab's before it was loaded again, and may still be on its way: the page
 * leaves it `OTHERS_TRY_MS`, counted from when it was written, before
 * sending its own (point C3 of the review of the browser's session).
 * Without that, one sign-out in one tab was sent once more by every other
 * tab the mark started again. So the mark says when it was written, and
 * nothing else: every page counts the same moment, a mark found late has
 * its moment too, and one left by a sign-out made hours before, without a
 * network, holds no page back (review of part A2b, points 2 and 3).
 *
 * The browser's entry file mounts this (`openPage.ts`).
 */

import type { Kept } from "./keptSecrets";

/** Where the mark is kept. That it is there says a sign-out is owed; its
 * value is when it became so (the clock's milliseconds), and tells nobody
 * who signed out. */
export const OWED_KEY = "muw.sign-out-owed";

/** Between one try that failed and the next: a page that asks ten things
 * at once sends one sign-out, not ten. */
export const RETRY_AFTER_MS = 5_000;

/** How long one try may take. A network that neither answers nor fails
 * would otherwise hold every request of the page behind it: past this the
 * try counts as failed, and the page goes on without the cookie. */
export const TRY_LIMIT_MS = 10_000;

/** How long a mark found at opening is left to the page that wrote it: a
 * sign-out is answered in well under a second, and a page that waits this
 * long shows nothing wrong meanwhile, it only asks the API a moment later. */
export const OTHERS_TRY_MS = 2_000;

/** The page's clock: the time, and something to run later. A test passes
 * its own, and moves it. */
export type Clock = {
  now(): number;
  /** Runs `run` in `ms`; what it returns calls it off. */
  later(ms: number, run: () => void): () => void;
};

export const BROWSER_CLOCK: Clock = {
  now: () => Date.now(),
  later: (ms, run) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
};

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
   * A try that takes more than TRY_LIMIT_MS is given up: `signal` aborts.
   * A mark this page did not write is first left OTHERS_TRY_MS, from when
   * it was written, to the page that wrote it: who asks meanwhile waits,
   * and nothing is sent when that page was answered by then.
   */
  settle(send: (signal: AbortSignal) => Promise<boolean>): Promise<boolean>;
  /**
   * The same wait for a sign-out the app itself is sending, with the same
   * limit: past it who waits goes on, and `giveUp` is called. An answer
   * that comes later still pays.
   */
  during(sending: Promise<boolean>, giveUp?: () => void): Promise<boolean>;
};

/**
 * `kept` is the browser's `localStorage` (`browserKept()`): the mark must
 * outlive the page. Without one, or with one that refuses, it lasts as long
 * as the page does. `written` is called after each time the mark is
 * written or taken away from here, with what the browser now keeps (null
 * for no mark): the browser tells a page nothing of what it wrote itself
 * (`sessionWatch.ts`, `ownChange`).
 */
export function owedSignOut(
  kept: Kept | null,
  { now, later }: Clock = BROWSER_CLOCK,
  written: (mark: string | null) => void = () => {},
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

  /** The mark as the browser keeps it; null for none one can read. */
  function mark(): string | null {
    try {
      return kept === null ? null : kept.getItem(OWED_KEY);
    } catch {
      return null;
    }
  }

  // The mark this page wrote itself: nobody else's try to wait for.
  let mine: string | null = null;

  /**
   * What is left of the time given to the page that wrote the mark. Read
   * from the mark each time: one that came after this page opened has its
   * time as well. A mark that does not say when it was written, or says a
   * time still to come (a clock set back), is not waited for: at worst the
   * sign-out is sent twice.
   */
  function othersTimeLeft(): number {
    const value = mark();
    if (here || value === null || value === mine) {
      return 0;
    }
    const since = value.trim() === "" ? NaN : now() - Number(value);
    return since >= 0 && since < OTHERS_TRY_MS ? OTHERS_TRY_MS - since : 0;
  }

  /** Whoever listens must not stop a sign-out. */
  function tell(value: string | null): void {
    try {
      written(value);
    } catch {
      // Its own trouble.
    }
  }

  function owe(): void {
    const value = String(now());
    try {
      if (kept !== null) {
        kept.setItem(OWED_KEY, value);
        mine = value;
        tell(value);
        return;
      }
    } catch {
      // Kept by the page alone, then: the browser was written nothing.
    }
    here = true;
  }

  function paid(): void {
    here = false;
    failedAt = null;
    mine = null;
    try {
      if (kept !== null) {
        kept.removeItem(OWED_KEY);
        tell(null);
      }
    } catch {
      // A mark that cannot be removed was not written either.
    }
  }

  function during(sending: Promise<boolean>, giveUp?: () => void): Promise<boolean> {
    let over = false;
    let callOff = (): void => {};
    const one = new Promise<boolean>((resolve) => {
      const end = (answered: boolean): void => {
        if (over) {
          // Given up, and answered after all: the cookie is gone.
          if (answered) {
            paid();
          }
          return;
        }
        over = true;
        callOff();
        if (trying === one) {
          trying = null;
        }
        if (answered) {
          paid();
        } else {
          failedAt = now();
        }
        resolve(!owed());
      };
      callOff = later(TRY_LIMIT_MS, () => {
        if (!over) {
          end(false);
          giveUp?.();
        }
      });
      sending.then(end, () => end(false));
    });
    trying = one;
    return one;
  }

  function settle(send: (signal: AbortSignal) => Promise<boolean>): Promise<boolean> {
    if (trying !== null) {
      return trying;
    }
    if (!owed()) {
      return Promise.resolve(true);
    }
    if (failedAt !== null && now() - failedAt < RETRY_AFTER_MS) {
      return Promise.resolve(false);
    }
    const left = othersTimeLeft();
    if (left > 0) {
      const waiting: Promise<boolean> = new Promise<boolean>((resolve) => {
        later(left, () => {
          if (trying === waiting) {
            trying = null;
          }
          // Paid meanwhile by the page that owed it, or sent from here.
          resolve(settle(send));
        });
      });
      trying = waiting;
      return waiting;
    }
    const stop = new AbortController();
    let sending: Promise<boolean>;
    try {
      sending = send(stop.signal);
    } catch {
      sending = Promise.resolve(false);
    }
    return during(sending, () => stop.abort());
  }

  return { owed, owe, paid, settle, during };
}
