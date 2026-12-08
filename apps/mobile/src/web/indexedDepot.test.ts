import { openFileStore } from "./fileStore";
import { DEPOT_NAME, DEPOT_STORE, indexedDepot } from "./indexedDepot";
import { DOCUMENT_ROOT, inFolder } from "./memoryFiles";

const NOTE = inFolder(DOCUMENT_ROOT, "note.json");
const OTHER = inFolder(DOCUMENT_ROOT, "a.json");

function bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

type Handler = (() => void) | null;

/**
 * As much of IndexedDB as the depot uses, in memory: databases with object
 * stores, requests that answer later, transactions that apply their writes
 * together or not at all. Opening and writing can be made to fail.
 */
function fakeIndexedDB() {
  const databases = new Map<string, Map<string, Map<unknown, unknown>>>();
  const state = { failOpen: false, fullDisk: false, opens: 0 };
  const later = (run: () => void) => void Promise.resolve().then(run);

  function database(stores: Map<string, Map<unknown, unknown>>) {
    return {
      objectStoreNames: { contains: (name: string) => stores.has(name) },
      createObjectStore: (name: string) => void stores.set(name, new Map()),
      transaction(name: string, mode: string) {
        const entries = stores.get(name);
        if (entries === undefined) {
          throw new Error("NotFoundError");
        }
        const writes: (() => void)[] = [];
        const transaction = {
          error: null as Error | null,
          oncomplete: null as Handler,
          onerror: null as Handler,
          onabort: null as Handler,
          objectStore: () => ({
            getAllKeys: () => ({ result: sortedKeys() }),
            getAll: () => ({ result: sortedKeys().map((key) => entries.get(key)) }),
            put: (value: unknown, key: unknown) =>
              // A browser keeps a copy of what it is given.
              void writes.push(() =>
                entries.set(
                  key,
                  ArrayBuffer.isView(value) ? (value as Uint8Array).slice() : value,
                ),
              ),
            delete: (key: unknown) => void writes.push(() => entries.delete(key)),
          }),
        };
        const sortedKeys = () => [...entries.keys()].sort();
        later(() => {
          if (mode === "readwrite" && state.fullDisk) {
            transaction.error = new Error("QuotaExceededError");
            transaction.onabort?.();
            return;
          }
          writes.forEach((write) => write());
          transaction.oncomplete?.();
        });
        return transaction;
      },
    };
  }

  const factory = {
    open(name: string) {
      state.opens += 1;
      const request = {
        result: undefined as unknown,
        error: null as Error | null,
        onupgradeneeded: null as Handler,
        onsuccess: null as Handler,
        onerror: null as Handler,
        onblocked: null as Handler,
      };
      later(() => {
        if (state.failOpen) {
          request.error = new Error("The operation is insecure.");
          request.onerror?.();
          return;
        }
        const isNew = !databases.has(name);
        const stores = databases.get(name) ?? new Map<string, Map<unknown, unknown>>();
        databases.set(name, stores);
        request.result = database(stores);
        if (isNew) {
          request.onupgradeneeded?.();
        }
        request.onsuccess?.();
      });
      return request;
    },
  };

  return {
    factory: factory as unknown as IDBFactory,
    state,
    /** The entries of the depot's store, as the browser holds them. */
    entries: (name: string = DEPOT_NAME) => databases.get(name)?.get(DEPOT_STORE),
  };
}

describe("indexedDepot", () => {
  it("makes its store at the first opening, and finds nothing kept", async () => {
    const browser = fakeIndexedDB();
    const depot = indexedDepot(browser.factory);
    expect(browser.state.opens).toBe(0);
    await expect(depot.all()).resolves.toEqual([]);
    expect(browser.entries()).toEqual(new Map());
  });

  it("keeps a file whole under its address, and gives it back", async () => {
    const browser = fakeIndexedDB();
    const depot = indexedDepot(browser.factory);
    await depot.put(NOTE, bytes("kept"));
    await depot.put(OTHER, bytes("too"));
    await depot.put(NOTE, bytes("kept again"));
    // In the order of the addresses, each with its own bytes.
    await expect(depot.all()).resolves.toEqual([
      [OTHER, bytes("too")],
      [NOTE, bytes("kept again")],
    ]);
  });

  it("removes a file, and does not mind one that is not there", async () => {
    const browser = fakeIndexedDB();
    const depot = indexedDepot(browser.factory);
    await depot.put(NOTE, bytes("kept"));
    await depot.remove(NOTE);
    await expect(depot.remove(NOTE)).resolves.toBeUndefined();
    await expect(depot.all()).resolves.toEqual([]);
  });

  it("opens the database once, however many calls", async () => {
    const browser = fakeIndexedDB();
    const depot = indexedDepot(browser.factory);
    await Promise.all([depot.all(), depot.put(NOTE, bytes("x")), depot.all()]);
    await depot.remove(NOTE);
    expect(browser.state.opens).toBe(1);
  });

  it("finds at the next visit what was kept in this one", async () => {
    const browser = fakeIndexedDB();
    await indexedDepot(browser.factory).put(NOTE, bytes("kept"));
    const nextVisit = indexedDepot(browser.factory);
    await expect(nextVisit.all()).resolves.toEqual([[NOTE, bytes("kept")]]);
  });

  it("keeps to its own database", async () => {
    const browser = fakeIndexedDB();
    await indexedDepot(browser.factory, "other").put(NOTE, bytes("theirs"));
    await expect(indexedDepot(browser.factory).all()).resolves.toEqual([]);
  });

  it("refuses when the browser will not open, and tries again after", async () => {
    const browser = fakeIndexedDB();
    const depot = indexedDepot(browser.factory);
    browser.state.failOpen = true;
    await expect(depot.all()).rejects.toThrow("insecure");
    await expect(depot.put(NOTE, bytes("x"))).rejects.toThrow("insecure");
    browser.state.failOpen = false;
    await expect(depot.all()).resolves.toEqual([]);
    expect(browser.state.opens).toBe(3);
  });

  it("refuses a write the browser has no room for, and loses nothing", async () => {
    const browser = fakeIndexedDB();
    const depot = indexedDepot(browser.factory);
    await depot.put(NOTE, bytes("kept"));
    browser.state.fullDisk = true;
    await expect(depot.put(NOTE, bytes("new"))).rejects.toThrow("QuotaExceededError");
    await expect(depot.remove(NOTE)).rejects.toThrow("QuotaExceededError");
    browser.state.fullDisk = false;
    await expect(depot.all()).resolves.toEqual([[NOTE, bytes("kept")]]);
  });

  it("refuses everything in a window that has no IndexedDB", async () => {
    for (const none of [null, undefined]) {
      const depot = indexedDepot(none);
      await expect(depot.all()).rejects.toThrow("keeps no files");
      await expect(depot.put(NOTE, bytes("x"))).rejects.toThrow("keeps no files");
    }
  });

  it("leaves out entries that are not the app's files", async () => {
    const browser = fakeIndexedDB();
    const depot = indexedDepot(browser.factory);
    await depot.put(NOTE, bytes("kept"));
    const entries = browser.entries();
    entries?.set(7, bytes("a number for a key"));
    entries?.set(OTHER, "text, not bytes");
    entries?.set(inFolder(DOCUMENT_ROOT, "b.bin"), bytes("as a buffer").buffer);
    await expect(depot.all()).resolves.toEqual([
      [inFolder(DOCUMENT_ROOT, "b.bin"), bytes("as a buffer")],
      [NOTE, bytes("kept")],
    ]);
  });
});

describe("with fileStore", () => {
  it("brings the app's files from one visit to the next", async () => {
    const browser = fakeIndexedDB();
    const visit = await openFileStore(indexedDepot(browser.factory));
    visit.files.write(NOTE, '{"sport":"run"}');
    visit.files.write(OTHER, "gone by the end");
    visit.files.remove(OTHER);
    await visit.settled();
    expect(visit.unsaved()).toEqual([]);

    const next = await openFileStore(indexedDepot(browser.factory));
    expect(next.readable).toBe(true);
    expect(next.files.text(NOTE)).toBe('{"sport":"run"}');
    expect(next.files.exists(OTHER)).toBe(false);
  });

  it("goes on in memory when the browser keeps nothing", async () => {
    const visit = await openFileStore(indexedDepot(undefined));
    expect(visit.readable).toBe(false);
    visit.files.write(NOTE, "for now");
    await visit.settled();
    expect(visit.files.text(NOTE)).toBe("for now");
    expect(visit.unsaved()).toEqual([NOTE]);
  });
});
