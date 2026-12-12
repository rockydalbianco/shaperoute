import type { Depot } from "./fileStore";

/**
 * Where the browser keeps the app's files: IndexedDB (TASK-594, ADR-0460).
 *
 * `fileStore` keeps the files in memory from one visit to the next behind a
 * `Depot`; this is the real one. One database, one object store, one entry
 * a file: its address the key, its bytes the value. A write is done when
 * its transaction is complete, not when it was asked: a page closed in
 * between leaves the entry as it was.
 *
 * A connection does not last for ever (scan G5-2): the browser closes it
 * when it clears the site's data, and another page asks this one to let go
 * when it opens the database at a newer version. Either way the connection
 * is forgotten and the next call opens a new one; a call that finds the
 * connection gone opens one and tries once more. A page older than the
 * database's version then gets a refusal at each call, which `fileStore`
 * names as files not kept: it is a page to load again.
 *
 * The browser's `indexedDB` is given, not taken: a window that has none (a
 * private one, in some browsers) gives a depot that refuses, and the app
 * goes on in memory for the visit (`openFileStore`'s `readable`).
 *
 * Nothing in the app imports this yet: the part that compiles the app for
 * the web will.
 */

/** The database's name: it is seen in the browser's developer tools. */
export const DEPOT_NAME = "muw-files";

/** The one object store in it. */
export const DEPOT_STORE = "files";

/** Raised only when the store's shape changes, with a step to carry over. */
export const DEPOT_VERSION = 1;

function failure(error: unknown, what: string): Error {
  return error instanceof Error ? error : new Error(what);
}

/**
 * Bytes as kept: an entry that is not bytes is not one of the app's files.
 * Asked by kind, not by `instanceof`: what a store gives back may come from
 * another window's own `Uint8Array`.
 */
function asBytes(value: unknown): Uint8Array | null {
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  if (Object.prototype.toString.call(value) === "[object ArrayBuffer]") {
    return new Uint8Array(value as ArrayBuffer);
  }
  return null;
}

/**
 * A depot in `factory`, the window's `indexedDB`. The database is opened at
 * the first call and once; an opening that fails is tried again at the next
 * call, so that one refusal does not last the whole visit.
 */
export function indexedDepot(
  factory: IDBFactory | null | undefined,
  name: string = DEPOT_NAME,
): Depot {
  let opening: Promise<IDBDatabase> | null = null;

  function open(): Promise<IDBDatabase> {
    if (factory === null || factory === undefined) {
      return Promise.reject(new Error("This browser keeps no files"));
    }
    if (opening === null) {
      const mine: Promise<IDBDatabase> = new Promise<IDBDatabase>((resolve, reject) => {
        let request: IDBOpenDBRequest;
        try {
          request = factory.open(name, DEPOT_VERSION);
        } catch (error) {
          reject(failure(error, "The files could not be opened"));
          return;
        }
        request.onupgradeneeded = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains(DEPOT_STORE)) {
            database.createObjectStore(DEPOT_STORE);
          }
        };
        request.onsuccess = () => {
          const database = request.result;
          const forget = (): void => {
            if (opening === mine) {
              opening = null;
            }
          };
          // The browser closed it (the site's data cleared, the disk gone).
          database.onclose = forget;
          // Another page opens a newer version: this one lets go, or that
          // page would wait for ever and have no files at all.
          database.onversionchange = () => {
            forget();
            try {
              database.close();
            } catch {
              // Already closed.
            }
          };
          resolve(database);
        };
        request.onerror = () =>
          reject(failure(request.error, "The files could not be opened"));
        request.onblocked = () =>
          reject(new Error("The files are held by another tab"));
      });
      opening = mine;
      mine.catch(() => {
        if (opening === mine) {
          opening = null;
        }
      });
    }
    return opening;
  }

  /** One transaction: resolves when it is complete, with what `work` read. */
  async function within<T>(
    mode: IDBTransactionMode,
    work: (store: IDBObjectStore) => () => T,
    again: boolean = true,
  ): Promise<T> {
    const asked = open();
    const database = await asked;
    let read: () => T;
    let transaction: IDBTransaction;
    try {
      transaction = database.transaction(DEPOT_STORE, mode);
      read = work(transaction.objectStore(DEPOT_STORE));
    } catch (error) {
      // A connection that is gone cannot start a transaction: it is
      // forgotten, and the call tried once more on a new one.
      if (opening === asked) {
        opening = null;
      }
      if (again) {
        return within(mode, work, false);
      }
      throw failure(error, "The files could not be reached");
    }
    return new Promise<T>((resolve, reject) => {
      transaction.oncomplete = () => resolve(read());
      transaction.onerror = () =>
        reject(failure(transaction.error, "The file could not be kept"));
      transaction.onabort = () =>
        reject(failure(transaction.error, "The file could not be kept"));
    });
  }

  return {
    async all() {
      const { keys, values } = await within("readonly", (store) => {
        const keysRequest = store.getAllKeys();
        const valuesRequest = store.getAll();
        // Both in key order, read in one transaction: the same entries.
        return () => ({ keys: keysRequest.result, values: valuesRequest.result });
      });
      const kept: [string, Uint8Array][] = [];
      keys.forEach((key, index) => {
        const bytes = asBytes(values[index]);
        if (typeof key === "string" && bytes !== null) {
          kept.push([key, bytes]);
        }
      });
      return kept;
    },
    async keys() {
      const read = await within("readonly", (store) => {
        const request = store.getAllKeys();
        return () => request.result;
      });
      return read.filter((key): key is string => typeof key === "string");
    },
    async get(uri) {
      const read = await within("readonly", (store) => {
        const request = store.get(uri);
        return () => request.result as unknown;
      });
      return asBytes(read);
    },
    async put(uri, bytes) {
      await within("readwrite", (store) => {
        store.put(bytes, uri);
        return () => undefined;
      });
    },
    async remove(uri) {
      await within("readwrite", (store) => {
        store.delete(uri);
        return () => undefined;
      });
    },
  };
}
