/**
 * The other pages of the same browser (TASK-594, ADR-0460; point B3 of the
 * review of the browser's session, C1 of the one after).
 *
 * A phone's token travels with the app that holds it. In a browser the
 * session is a cookie, one for every page of the site, while each page
 * remembers who it showed when it opened. Page A open as one person; in
 * page B that person signs out and another signs in: page A still shows
 * the first, and what it sends is now the second's.
 *
 * So a page keeps what it **shows** (whose session the browser kept when
 * the page read it, and whether a sign-out was owed), and starts again
 * whenever the browser no longer keeps the same:
 *
 * - when another page writes (the browser's `storage` event);
 * - when the page is shown again: brought back by «Back» from the
 *   browser's cache, or its tab made visible. A page set aside hears no
 *   event at all, and comes back as it was.
 *
 * Starting again is reading what is kept, as at any opening. **When in
 * doubt it starts again**: that costs a reload, the other mistake shows
 * one person's page to another.
 *
 * A browser without `localStorage` tells its pages nothing: there each
 * page knows only itself.
 *
 * One change is no reason to start again: the mark of a sign-out owed that
 * **goes** (point C3 of the review). The API answered that sign-out, here
 * or in another page; nobody new is signed in by it, and a session opened
 * since is told by its own key. Starting again there made a tab load up to
 * three times for one sign-out in another.
 *
 * The browser's entry file mounts this (`openPage.ts`: `storage`,
 * `pageshow`, `visibilitychange`, a reload).
 */

import { isRecord } from "../api/guards";

import { type Kept, KEPT_PREFIX } from "./keptSecrets";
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

/**
 * What a page shows: whose session (the user's id, null for nobody) and
 * whether a sign-out was owed. Null when what the browser keeps could not
 * be read at all.
 */
export type Shown = { who: number | null; owed: boolean } | null;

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

/** What the browser keeps now, as a page would show it. Never throws. */
export function whatIsKept(kept: Kept | null): Shown {
  if (kept === null) {
    return null;
  }
  try {
    return {
      who: whoIsKept(kept.getItem(KEPT_PREFIX + SESSION_KEY)),
      owed: kept.getItem(OWED_KEY) !== null,
    };
  } catch {
    return null;
  }
}

/**
 * True when what another page wrote means this page, which shows `shown`,
 * may show the wrong person. Compared with what the page shows, never with
 * the event's «before»: a page can have missed what came between.
 *
 * - Everything kept was emptied, or the event does not read: yes.
 * - The kept session was written: yes, unless it is the session of the
 *   very person the page shows (a name changed, the session renewed). A
 *   session that does not read, or a page that could not read what it
 *   shows, is nobody known: yes.
 * - The mark of a sign-out owed was written where the page read none:
 *   yes. A mark that goes, or is written again: no.
 * - Any other key is not about who is signed in: no.
 */
export function mustStartAgain(change: StorageChange, shown: Shown): boolean {
  const { key, newValue } = change;
  const text = (value: unknown): boolean => value === null || typeof value === "string";
  if (!text(key) || !text(change.oldValue) || !text(newValue) || key === null) {
    return true;
  }
  if (key === KEPT_PREFIX + SESSION_KEY) {
    const who = whoIsKept(newValue);
    return shown === null || who === null || who !== shown.who;
  }
  if (key === OWED_KEY) {
    return shown === null || (newValue !== null && !shown.owed);
  }
  return false;
}

/**
 * What the page shows once it heard `change` and was not started again:
 * the same, but for a mark that went, which the page owes no more. So the
 * next mark written is heard as a new one.
 */
export function afterHeard(change: StorageChange, shown: Shown): Shown {
  return shown !== null && change.key === OWED_KEY && change.newValue === null
    ? { who: shown.who, owed: false }
    : shown;
}

/**
 * True when a page that shows `shown` no longer shows what the browser
 * keeps `now` (`whatIsKept`): for a page shown again, which heard nothing
 * while it was set aside. Two readings that both failed are the same
 * nothing: a page that could never read is not started again for ever.
 * A mark that went meanwhile is not a difference (`mustStartAgain`).
 */
/** What this page itself just wrote in what the browser keeps. */
export type OwnChange = { key: string; newValue: string | null };

/**
 * What the page shows after it wrote `wrote` itself: who is signed in, or
 * whether a sign-out is owed, as the page left it. Taken from what was
 * written, never read again from the browser: what another tab wrote in
 * the same moment must still come as another's (review of part A2b, 5).
 */
export function afterOwn(wrote: OwnChange, shown: Shown): Shown {
  if (shown === null) {
    return shown;
  }
  if (wrote.key === KEPT_PREFIX + SESSION_KEY) {
    return { who: whoIsKept(wrote.newValue), owed: shown.owed };
  }
  if (wrote.key === OWED_KEY) {
    return { who: shown.who, owed: wrote.newValue !== null };
  }
  return shown;
}

export function noLongerShown(shown: Shown, now: Shown): boolean {
  if (shown === null || now === null) {
    return shown !== now;
  }
  return shown.who !== now.who || (now.owed && !shown.owed);
}

export type SessionWatch = {
  /** Stops watching. */
  stop(): void;
  /**
   * This page itself changed what is kept (it signed in, or out), and
   * says what it wrote: that is what it shows from now, so that its own
   * change is not taken for another's when it is shown again. The browser
   * sends a page no event for what it wrote itself. Told nothing, or where
   * what is kept could not be read before, everything is read again.
   */
  ownChange(wrote?: OwnChange): void;
};

/**
 * Starts the page again when it no longer shows who the browser holds.
 * What it shows is read from `kept` (`browserKept()`) here, at opening.
 *
 * - `listen` is the browser's `storage` event;
 * - `shownAgain` tells when the page is shown again: `pageshow` with
 *   `persisted`, and `visibilitychange` to visible;
 * - `startAgain` reloads the page.
 *
 * Each of the first two returns what stops it. Once: a page that is
 * starting again watches no more. An event that cannot even be looked at
 * starts it again too. Nothing of a session is written anywhere from
 * here: no log, no address.
 */
export function watchSession({
  kept,
  listen,
  shownAgain,
  startAgain,
}: {
  kept: Kept | null;
  listen(heard: (change: StorageChange) => void): () => void;
  shownAgain(back: () => void): () => void;
  startAgain(): void;
}): SessionWatch {
  let shown = whatIsKept(kept);
  let done = false;
  let stops: (() => void)[] = [];

  function stop(): void {
    done = true;
    const all = stops;
    stops = [];
    all.forEach((one) => one());
  }

  function when(wrong: () => boolean): void {
    if (done) {
      return;
    }
    let again: boolean;
    try {
      again = wrong();
    } catch {
      again = true;
    }
    if (again) {
      stop();
      startAgain();
    }
  }

  stops.push(
    listen((change) => {
      when(() => mustStartAgain(change, shown));
      if (!done) {
        try {
          shown = afterHeard(change, shown);
        } catch {
          // What cannot be looked at started the page again already.
        }
      }
    }),
  );
  stops.push(
    shownAgain(() => {
      if (done) {
        return;
      }
      const now = whatIsKept(kept);
      when(() => noLongerShown(shown, now));
      if (!done && shown !== null && now !== null && shown.owed && !now.owed) {
        // The mark went while the page was set aside.
        shown = { who: shown.who, owed: false };
      }
    }),
  );
  if (done) {
    // Told to start again while still being set up.
    stop();
  }

  return {
    stop,
    ownChange(wrote) {
      if (done) {
        return;
      }
      try {
        shown =
          wrote === undefined || shown === null
            ? whatIsKept(kept)
            : afterOwn(wrote, shown);
      } catch {
        shown = whatIsKept(kept);
      }
    },
  };
}
