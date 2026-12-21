/**
 * The opening of the app's page in a browser (TASK-594, ADR-0460, part
 * A2b): what must be in place before any file of the app runs.
 *
 * 1. **Who the page shows** is read, and watched (`sessionWatch.ts`):
 *    another tab that signs in or out starts this page again. Read first,
 *    before anything here writes.
 * 2. **The browser's `fetch` is replaced** by `webFetch.ts`: what goes to
 *    the API leaves with the session's cookie and never with a token, and
 *    a sign-out the API has not heard is sent again, now and whenever the
 *    network is back.
 * 3. **The files the browser kept are read** into memory (`fileStore.ts`
 *    over IndexedDB), and given to the stand-in of `expo-file-system`
 *    (`thisPage.ts`). The app reads its files at once, as on the phone:
 *    so the opening is awaited, and only then is the app loaded
 *    (`index.web.ts`).
 *
 * A page shown again, brought back by «Back» or its tab made visible,
 * heard nothing while it was set aside: who is kept is looked at again,
 * and the files are read again from the store.
 *
 * Everything of the browser comes through `Browser`, so that all of this
 * is tried without one. Nothing of a session is written from here: no log,
 * no address.
 */

import { type Depot, type FileStore, openFileStore, type Pages } from "./fileStore";
import { indexedDepot } from "./indexedDepot";
import { browserKept, type Kept } from "./keptSecrets";
import { BROWSER_CLOCK, type Clock, owedSignOut } from "./owedSignOut";
import { type SessionWatch, type StorageChange, watchSession } from "./sessionWatch";
import { pageOpened } from "./thisPage";
import { type WebFetch, webFetch } from "./webFetch";

/** The channel on which the pages of one browser tell each other which
 * file changed (a mark of its address, never the address: `markOf`). */
export const FILES_CHANNEL = "muw-files";

type Heard = (event: unknown) => void;

type Listens = {
  addEventListener(type: string, heard: Heard): void;
  removeEventListener(type: string, heard: Heard): void;
};

/** What of a `BroadcastChannel` is used. */
export type Channel = Listens & {
  postMessage(message: unknown): void;
};

/** What of a browser's window is used; a test passes its own. */
export type Browser = Listens & {
  localStorage?: Kept;
  indexedDB?: IDBFactory | null;
  BroadcastChannel?: new (name: string) => Channel;
  fetch: typeof fetch;
  document?: Listens & { visibilityState?: string };
  location: { reload(): void };
};

export type OpenedPage = {
  /** The page's `fetch`, already in the browser's place, and its `settle`. */
  web: WebFetch;
  watch: SessionWatch;
  /** The files, and whether the browser's store could be read at all. */
  store: FileStore & { readable: boolean };
  /** Stops watching and hearing, and gives the browser its `fetch` back:
   * for a test. A page of the app is never closed, it is left. */
  close(): void;
};

/**
 * The other pages of the browser, over a `BroadcastChannel`; null where
 * there is none (an older browser), and each page then keeps to itself
 * until it is shown again.
 */
export function channelPages(scope: Pick<Browser, "BroadcastChannel">): Pages | null {
  let channel: Channel;
  try {
    if (typeof scope.BroadcastChannel !== "function") {
      return null;
    }
    channel = new scope.BroadcastChannel(FILES_CHANNEL);
  } catch {
    return null;
  }
  return {
    tell(mark) {
      try {
        channel.postMessage(mark);
      } catch {
        // A channel that is closed tells nobody: the others read the store
        // again when they are shown again.
      }
    },
    listen(heard) {
      const on: Heard = (event) => {
        let mark: unknown;
        try {
          mark = (event as { data?: unknown }).data;
        } catch {
          return;
        }
        heard(mark);
      };
      channel.addEventListener("message", on);
      return () => channel.removeEventListener("message", on);
    },
  };
}

/**
 * Calls `back` when the page is shown again: brought back from the
 * browser's cache (`pageshow` with `persisted`), or its tab made visible.
 * Returns what stops it.
 */
export function whenShownAgain(scope: Browser, back: () => void): () => void {
  const shown: Heard = (event) => {
    let persisted: boolean;
    try {
      persisted = (event as { persisted?: unknown }).persisted === true;
    } catch {
      // Not readable: looked at as a page brought back, which only checks.
      persisted = true;
    }
    if (persisted) {
      back();
    }
  };
  const visible: Heard = () => {
    if (scope.document?.visibilityState === "visible") {
      back();
    }
  };
  scope.addEventListener("pageshow", shown);
  scope.document?.addEventListener("visibilitychange", visible);
  return () => {
    scope.removeEventListener("pageshow", shown);
    scope.document?.removeEventListener("visibilitychange", visible);
  };
}

/**
 * The browser's `storage` events as `sessionWatch` takes them. An event of
 * another storage than `kept` (a frame's `sessionStorage`) is not about
 * what the app keeps. One that cannot be looked at is given as «everything
 * emptied», which starts the page again: when in doubt, again.
 */
function storageChanges(
  scope: Browser,
  kept: Kept | null,
  heard: (change: StorageChange) => void,
): () => void {
  const on: Heard = (event) => {
    let change: StorageChange;
    try {
      const { key, oldValue, newValue, storageArea } = event as StorageChange & {
        storageArea?: unknown;
      };
      if (storageArea !== undefined && storageArea !== null && storageArea !== kept) {
        return;
      }
      change = { key, oldValue, newValue };
    } catch {
      change = { key: null, oldValue: null, newValue: null };
    }
    heard(change);
  };
  scope.addEventListener("storage", on);
  return () => scope.removeEventListener("storage", on);
}

/** The window's IndexedDB; null where even asking for it throws. */
function factoryOf(scope: Browser): IDBFactory | null {
  try {
    return scope.indexedDB ?? null;
  } catch {
    return null;
  }
}

/**
 * Opens the page. `apiUrl` is where the API is (`apiUrl()`), `headers`
 * what every request of the app to it carries (`keyHeaders()`, the web's
 * public key). `scope` is the window; `depot` the store of the files, by
 * default the window's IndexedDB.
 *
 * Resolves when the files are in memory. Never rejects: a browser that
 * keeps nothing gives an app that works for this visit (`store.readable`).
 */
export async function openPage({
  apiUrl,
  headers,
  scope = globalThis as unknown as Browser,
  depot,
  clock = BROWSER_CLOCK,
}: {
  apiUrl: string | null;
  headers: Record<string, string>;
  scope?: Browser;
  depot?: Depot;
  clock?: Clock;
}): Promise<OpenedPage> {
  const kept = browserKept(scope);
  const stops: (() => void)[] = [];

  // 1. Who the page shows, read before anything below writes.
  const watch = watchSession({
    kept,
    listen: (heard) => storageChanges(scope, kept, heard),
    shownAgain: (back) => whenShownAgain(scope, back),
    startAgain: () => scope.location.reload(),
  });
  stops.push(() => watch.stop());

  // 2. The page's fetch. The mark of a sign-out owed is written from
  // here: the browser sends this page no event for it.
  const signOut = owedSignOut(kept, clock, () => watch.ownChange());
  const browsersFetch = scope.fetch;
  const web = webFetch({
    apiUrl,
    // The browser's own refuses to be called off its window.
    fetchFn: (input, init) => browsersFetch.call(scope, input, init),
    headers,
    signOut,
    now: clock.now,
  });
  scope.fetch = web.fetch;
  stops.push(() => {
    scope.fetch = browsersFetch;
  });

  const settle: Heard = () => {
    web.settle().catch(() => undefined);
  };
  settle(null);
  scope.addEventListener("online", settle);
  stops.push(() => scope.removeEventListener("online", settle));

  // 3. The files.
  const store = await openFileStore(
    depot ?? indexedDepot(factoryOf(scope)),
    channelPages(scope),
  );
  pageOpened({ files: store.files, ownChange: () => watch.ownChange() });
  // After the session's own look, which was set up first: a page that
  // starts again needs no files.
  stops.push(
    whenShownAgain(scope, () => {
      store.refresh().catch(() => false);
    }),
  );
  stops.push(() => store.close());

  return {
    web,
    watch,
    store,
    close() {
      stops.splice(0).forEach((stop) => stop());
    },
  };
}
