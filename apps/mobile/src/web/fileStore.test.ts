import { type Depot, markOf, openFileStore, type Pages } from "./fileStore";
import { CACHE_ROOT, DOCUMENT_ROOT, inFolder } from "./memoryFiles";

const NOTE = inFolder(DOCUMENT_ROOT, "note.json");
const TILE = inFolder(CACHE_ROOT, "tile.png");

function bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/** A browser's store as a Map: every call is recorded, and can be refused. */
function fakeDepot(kept: [string, string][] = []) {
  const entries = new Map<string, Uint8Array>(
    kept.map(([uri, text]) => [uri, bytes(text)]),
  );
  const calls: string[] = [];
  const state = { refusing: false, unreadable: false };
  const depot: Depot = {
    async all() {
      if (state.unreadable) {
        throw new Error("The operation is insecure.");
      }
      return [...entries];
    },
    async keys() {
      calls.push("keys");
      return [...entries.keys()];
    },
    async get(uri) {
      calls.push(`get ${uri}`);
      if (state.unreadable) {
        throw new Error("The operation is insecure.");
      }
      return entries.get(uri) ?? null;
    },
    async put(uri, content) {
      calls.push(`put ${uri} ${new TextDecoder().decode(content)}`);
      if (state.refusing) {
        throw new Error("QuotaExceededError");
      }
      entries.set(uri, content);
    },
    async remove(uri) {
      calls.push(`remove ${uri}`);
      if (state.refusing) {
        throw new Error("QuotaExceededError");
      }
      entries.delete(uri);
    },
  };
  const text = (uri: string): string | null => {
    const content = entries.get(uri);
    return content === undefined ? null : new TextDecoder().decode(content);
  };
  return { depot, calls, state, text };
}

describe("openFileStore", () => {
  it("gives the files the store kept, to read at once", async () => {
    const { depot } = fakeDepot([[NOTE, "kept"]]);
    const store = await openFileStore(depot);
    expect(store.readable).toBe(true);
    expect(store.files.text(NOTE)).toBe("kept");
  });

  it("keeps every write and removal, given to the store at once and in order", async () => {
    const { depot, calls, text } = fakeDepot();
    const store = await openFileStore(depot);
    store.files.write(NOTE, "one");
    store.files.write(NOTE, "two");
    store.files.remove(NOTE);
    store.files.write(NOTE, "three");
    // Memory answers at once, and the store was given each change as it
    // was made (G5-6), not when the ones before it were done.
    expect(store.files.text(NOTE)).toBe("three");
    expect(calls).toHaveLength(4);

    await store.settled();
    expect(calls).toEqual([
      `put ${NOTE} one`,
      `put ${NOTE} two`,
      `remove ${NOTE}`,
      `put ${NOTE} three`,
    ]);
    expect(text(NOTE)).toBe("three");
    expect(store.unsaved()).toEqual([]);
  });

  it("keeps the bytes of the write, not what the file became after", async () => {
    const { depot, calls } = fakeDepot();
    const store = await openFileStore(depot);
    store.files.write(NOTE, "first");
    store.files.write(NOTE, "second");
    await store.settled();
    expect(calls[0]).toBe(`put ${NOTE} first`);
  });

  it("leaves the cache out of the store, both ways", async () => {
    const { depot, calls } = fakeDepot([[TILE, "old tile"]]);
    const store = await openFileStore(depot);
    expect(store.files.exists(TILE)).toBe(false);
    store.files.write(TILE, "tile");
    store.files.remove(TILE);
    await store.settled();
    expect(calls).toEqual([]);
  });

  it("works for the visit when the store cannot be read", async () => {
    const { depot, state } = fakeDepot([[NOTE, "kept"]]);
    state.unreadable = true;
    const store = await openFileStore(depot);
    expect(store.readable).toBe(false);
    expect(store.files.exists(NOTE)).toBe(false);
    store.files.write(NOTE, "for now");
    expect(store.files.text(NOTE)).toBe("for now");
  });

  it("names the files a full store refused, and never rejects", async () => {
    const { depot, state, text } = fakeDepot([[NOTE, "kept"]]);
    const store = await openFileStore(depot);
    state.refusing = true;
    store.files.write(NOTE, "new");
    await expect(store.settled()).resolves.toBeUndefined();
    expect(store.unsaved()).toEqual([NOTE]);
    // In memory the file is as written; kept, it is as it was.
    expect(store.files.text(NOTE)).toBe("new");
    expect(text(NOTE)).toBe("kept");
  });

  it("goes on with the next file after one was refused", async () => {
    const { depot, state, text } = fakeDepot();
    const other = inFolder(DOCUMENT_ROOT, "other.json");
    const store = await openFileStore(depot);
    state.refusing = true;
    store.files.write(NOTE, "refused");
    await store.settled();
    state.refusing = false;
    store.files.write(other, "kept");
    await store.settled();
    expect(text(other)).toBe("kept");
    expect(store.unsaved()).toEqual([NOTE]);
  });

  it("forgets a refusal when the same file is later kept", async () => {
    const { depot, state, text } = fakeDepot();
    const store = await openFileStore(depot);
    state.refusing = true;
    store.files.write(NOTE, "refused");
    await store.settled();
    state.refusing = false;
    store.files.write(NOTE, "kept");
    await store.settled();
    expect(store.unsaved()).toEqual([]);
    expect(text(NOTE)).toBe("kept");
  });

  it("tries the refused files again, as memory holds them now", async () => {
    const { depot, state, text } = fakeDepot([[NOTE, "kept"]]);
    const gone = inFolder(DOCUMENT_ROOT, "gone.json");
    const store = await openFileStore(depot);
    state.refusing = true;
    store.files.write(NOTE, "new");
    store.files.write(gone, "x");
    store.files.remove(gone);
    await store.settled();
    expect(store.unsaved()).toEqual([gone, NOTE]);
    expect(await store.retry()).toBe(false);

    state.refusing = false;
    expect(await store.retry()).toBe(true);
    expect(text(NOTE)).toBe("new");
    expect(text(gone)).toBeNull();
    expect(store.unsaved()).toEqual([]);
  });

  it("stops keeping what is written after it was closed", async () => {
    const { depot, calls } = fakeDepot();
    const store = await openFileStore(depot);
    store.close();
    store.files.write(NOTE, "memory only");
    await store.settled();
    expect(calls).toEqual([]);
    expect(store.files.text(NOTE)).toBe("memory only");
  });
});

/** The pages of one browser: what one tells, the others hear, later. */
function browserPages() {
  const listeners = new Set<(mark: unknown) => void>();
  const told: unknown[] = [];
  function join(): Pages {
    let mine: ((mark: unknown) => void) | null = null;
    return {
      tell(mark) {
        told.push(mark);
        for (const listener of listeners) {
          if (listener !== mine) {
            void Promise.resolve().then(() => listener(mark));
          }
        }
      },
      listen(heard) {
        mine = heard;
        listeners.add(heard);
        return () => void listeners.delete(heard);
      },
    };
  }
  return { join, told, say: (mark: unknown) => listeners.forEach((one) => one(mark)) };
}

/** Lets what was told be heard, and what was heard be read again. */
async function quiet(...stores: { settled(): Promise<void> }[]): Promise<void> {
  for (let round = 0; round < 3; round += 1) {
    await Promise.resolve();
    await Promise.all(stores.map((store) => store.settled()));
  }
}

describe("two pages of one browser on the same store", () => {
  const LIST = inFolder(DOCUMENT_ROOT, "outbox.json");
  const BODY = inFolder(DOCUMENT_ROOT, "body-7.json");

  async function twoPages(kept: [string, string][] = []) {
    const shared = fakeDepot(kept);
    const pages = browserPages();
    const a = await openFileStore(shared.depot, pages.join());
    const b = await openFileStore(shared.depot, pages.join());
    return { ...shared, pages, a, b };
  }

  it("a file one page writes is read again by the other", async () => {
    const { a, b } = await twoPages([[LIST, "[]"]]);
    a.files.write(LIST, '["run"]');
    await quiet(a, b);
    expect(b.files.text(LIST)).toBe('["run"]');
  });

  it("so a page no longer writes its old copy over what the other kept", async () => {
    // G5-1: an outbox kept as one file. Each page adds to what it reads.
    const { a, b, text } = await twoPages([[LIST, "[]"]]);
    const add = (store: typeof a, entry: string): void => {
      const list = JSON.parse(store.files.text(LIST)) as string[];
      store.files.write(LIST, JSON.stringify([...list, entry]));
    };
    add(a, "run");
    await quiet(a, b);
    add(b, "ride");
    await quiet(a, b);
    add(a, "swim");
    await quiet(a, b);
    expect(text(LIST)).toBe('["run","ride","swim"]');
    expect(a.files.text(LIST)).toBe(b.files.text(LIST));
  });

  it("what it heard it reads, and never writes back", async () => {
    const { a, b, calls, pages } = await twoPages();
    a.files.write(LIST, "one");
    await quiet(a, b);
    expect(calls).toEqual([`put ${LIST} one`, "keys", `get ${LIST}`]);
    // One page told, once: the other did not answer with a mark of its own.
    expect(pages.told).toEqual([markOf(LIST)]);
  });

  it("a file one page removes is gone in the other, «Delete account» there", async () => {
    const { a, b, text } = await twoPages([
      [LIST, '["run"]'],
      [BODY, '{"kg":70}'],
      [NOTE, "kept"],
    ]);
    // What deleting the account removes in page A.
    a.files.remove(LIST);
    a.files.remove(BODY);
    await quiet(a, b);
    expect(b.files.addresses()).toEqual([NOTE]);
    // And page B, writing something else after, brings nothing back.
    b.files.write(NOTE, "later");
    await quiet(a, b);
    expect(text(LIST)).toBeNull();
    expect(text(BODY)).toBeNull();
    expect(a.files.addresses()).toEqual([NOTE]);
  });

  it("a file new to a page is found in the store by its mark", async () => {
    const { a, b } = await twoPages();
    a.files.write(BODY, '{"kg":70}');
    await quiet(a, b);
    expect(b.files.text(BODY)).toBe('{"kg":70}');
  });

  it("tells the others a mark, never the address, the content or who it is", async () => {
    const { a, b, pages } = await twoPages();
    a.files.write(BODY, '{"kg":70,"email":"ada@example.test"}');
    b.files.write(LIST, '["run"]');
    a.files.remove(BODY);
    await quiet(a, b);
    expect(pages.told.length).toBe(3);
    for (const mark of pages.told) {
      expect(mark).toMatch(/^[0-9a-f]{8}$/);
    }
    const said = JSON.stringify(pages.told);
    for (const secret of [
      "body",
      "kg",
      "ada",
      "example",
      "outbox",
      "document",
      "file:",
    ]) {
      expect(said).not.toContain(secret);
    }
    expect(pages.told).toEqual([markOf(BODY), markOf(LIST), markOf(BODY)]);
  });

  it("does not tell of a write the store refused, nor of the cache", async () => {
    const { a, b, state, pages } = await twoPages();
    a.files.write(TILE, "png");
    state.refusing = true;
    a.files.write(NOTE, "one");
    await quiet(a, b);
    expect(pages.told).toEqual([]);
    expect(a.unsaved()).toEqual([NOTE]);
  });

  it("its own write, still on its way, stands over what it is told of", async () => {
    // The other's write was kept first; this page's comes after it.
    const { a, b, text } = await twoPages([[LIST, "old"]]);
    a.files.write(LIST, "from a");
    b.files.write(LIST, "from b");
    await quiet(a, b);
    expect(text(LIST)).toBe("from b");
    expect(b.files.text(LIST)).toBe("from b");
    // Known limit: A wrote first and learns of B's; what A added is lost.
    expect(a.files.text(LIST)).toBe("from b");
  });

  it("ignores what is not a mark, and a mark of no file", async () => {
    const { a, b, calls, pages } = await twoPages([[NOTE, "kept"]]);
    for (const odd of [null, 7, {}, [NOTE], NOTE, "ffffffff"]) {
      pages.say(odd);
    }
    await quiet(a, b);
    expect(a.files.text(NOTE)).toBe("kept");
    expect(
      calls.filter((call) => call.startsWith("put") || call.startsWith("remove")),
    ).toEqual([]);
  });

  it("goes on when a file it was told of cannot be read", async () => {
    const { a, b, state } = await twoPages([[NOTE, "kept"]]);
    // The store takes writes, and refuses to be read.
    state.unreadable = true;
    a.files.write(NOTE, "new");
    await quiet(a, b);
    expect(b.files.text(NOTE)).toBe("kept");
    state.unreadable = false;
    a.files.write(NOTE, "newer");
    await quiet(a, b);
    expect(b.files.text(NOTE)).toBe("newer");
  });

  it("hears nothing more, and tells nothing more, once closed", async () => {
    const { a, b, pages } = await twoPages([[NOTE, "kept"]]);
    b.close();
    a.files.write(NOTE, "new");
    b.files.write(LIST, "memory only");
    await quiet(a, b);
    expect(b.files.text(NOTE)).toBe("kept");
    expect(pages.told).toEqual([markOf(NOTE)]);
  });

  it("without other pages keeps to itself, as before", async () => {
    const { depot, calls } = fakeDepot();
    const store = await openFileStore(depot);
    store.files.write(NOTE, "one");
    await store.settled();
    expect(calls).toEqual([`put ${NOTE} one`]);
  });

  it("works when the other pages cannot be told or heard", async () => {
    const { depot, text } = fakeDepot();
    const deaf: Pages = {
      tell() {
        throw new Error("closed channel");
      },
      listen() {
        throw new Error("no channel");
      },
    };
    const store = await openFileStore(depot, deaf);
    store.files.write(NOTE, "one");
    await store.settled();
    expect(text(NOTE)).toBe("one");
    expect(store.unsaved()).toEqual([]);
  });
});

describe("a page shown again after being set aside", () => {
  it("reads everything again: what the others wrote, and removed", async () => {
    const shared = fakeDepot([
      [NOTE, "kept"],
      [inFolder(DOCUMENT_ROOT, "gone.json"), "x"],
    ]);
    // Set aside: it hears nothing (no pages given).
    const page = await openFileStore(shared.depot);
    const other = await openFileStore(shared.depot);
    other.files.write(NOTE, "new");
    other.files.remove(inFolder(DOCUMENT_ROOT, "gone.json"));
    other.files.write(inFolder(DOCUMENT_ROOT, "added.json"), "y");
    await other.settled();
    expect(page.files.text(NOTE)).toBe("kept");

    await expect(page.refresh()).resolves.toBe(true);
    expect(page.files.addresses().sort()).toEqual(
      [inFolder(DOCUMENT_ROOT, "added.json"), NOTE].sort(),
    );
    expect(page.files.text(NOTE)).toBe("new");
    // Read, not written: the store got nothing from this page.
    expect(shared.calls.filter((call) => call.startsWith("put"))).toHaveLength(2);
  });

  it("after the account was deleted elsewhere, holds none of its files", async () => {
    const shared = fakeDepot([
      [NOTE, "kept"],
      [inFolder(DOCUMENT_ROOT, "body-7.json"), "{}"],
    ]);
    const page = await openFileStore(shared.depot);
    const other = await openFileStore(shared.depot);
    other.files.remove(NOTE);
    other.files.remove(inFolder(DOCUMENT_ROOT, "body-7.json"));
    await other.settled();
    await page.refresh();
    expect(page.files.entries()).toEqual([]);
    // And a page started again (sessionWatch) opens on what is kept now.
    page.close();
    const again = await openFileStore(shared.depot);
    expect(again.files.entries()).toEqual([]);
  });

  it("keeps the cache, and what the store refused from this page", async () => {
    const shared = fakeDepot([[NOTE, "kept"]]);
    const page = await openFileStore(shared.depot);
    page.files.write(TILE, "png");
    shared.state.refusing = true;
    const mine = inFolder(DOCUMENT_ROOT, "mine.json");
    page.files.write(mine, "unsaved");
    page.files.remove(NOTE);
    await page.settled();
    shared.state.refusing = false;

    await expect(page.refresh()).resolves.toBe(true);
    expect(page.files.text(TILE)).toBe("png");
    expect(page.files.text(mine)).toBe("unsaved");
    // Its removal was refused too: the file is not brought back.
    expect(page.files.exists(NOTE)).toBe(false);
    expect(page.unsaved()).toEqual([mine, NOTE].sort());
  });

  it("waits for its own writes, and includes them", async () => {
    const shared = fakeDepot();
    const page = await openFileStore(shared.depot);
    page.files.write(NOTE, "mine");
    await expect(page.refresh()).resolves.toBe(true);
    expect(page.files.text(NOTE)).toBe("mine");
  });

  it("leaves memory as it was when the store cannot be read", async () => {
    const shared = fakeDepot([[NOTE, "kept"]]);
    const page = await openFileStore(shared.depot);
    shared.state.unreadable = true;
    await expect(page.refresh()).resolves.toBe(false);
    expect(page.files.text(NOTE)).toBe("kept");
  });
});

describe("writes on their way", () => {
  /** A store whose writes the test completes when it wants. */
  function slowDepot() {
    const entries = new Map<string, Uint8Array>();
    const waiting: { uri: string; done(ok: boolean): void }[] = [];
    const depot: Depot = {
      all: async () => [...entries],
      keys: async () => [...entries.keys()],
      get: async (uri) => entries.get(uri) ?? null,
      put: (uri, content) =>
        new Promise<void>((resolve, reject) => {
          waiting.push({
            uri,
            done(ok) {
              if (ok) {
                entries.set(uri, content);
                resolve();
              } else {
                reject(new Error("QuotaExceededError"));
              }
            },
          });
        }),
      remove: async (uri) => void entries.delete(uri),
    };
    return { depot, waiting, entries };
  }

  it("leave at once, each without waiting for the one before (G5-6)", async () => {
    const { depot, waiting } = slowDepot();
    const store = await openFileStore(depot);
    store.files.write(NOTE, "one");
    store.files.write(inFolder(DOCUMENT_ROOT, "b.json"), "two");
    store.files.write(NOTE, "three");
    // All three were given to the browser before any was done: a page
    // closed now has lost none of them to a queue of its own.
    expect(waiting.map((write) => write.uri)).toEqual([
      NOTE,
      inFolder(DOCUMENT_ROOT, "b.json"),
      NOTE,
    ]);
    waiting.forEach((write) => write.done(true));
    await store.settled();
    expect(store.unsaved()).toEqual([]);
  });

  it("only the latest write of a file says whether it is kept", async () => {
    const { depot, waiting } = slowDepot();
    const store = await openFileStore(depot);
    store.files.write(NOTE, "one");
    store.files.write(NOTE, "two");
    // The later one is kept first, then the earlier one is refused.
    waiting[1]?.done(true);
    waiting[0]?.done(false);
    await store.settled();
    expect(store.unsaved()).toEqual([]);

    store.files.write(NOTE, "three");
    store.files.write(NOTE, "four");
    waiting[2]?.done(true);
    waiting[3]?.done(false);
    await store.settled();
    expect(store.unsaved()).toEqual([NOTE]);
  });

  it("settled waits for all of them, and for what was started meanwhile", async () => {
    const { depot, waiting } = slowDepot();
    const store = await openFileStore(depot);
    store.files.write(NOTE, "one");
    let done = false;
    const first = store.settled().then(() => {
      done = true;
    });
    await Promise.resolve();
    store.files.write(NOTE, "two");
    waiting[0]?.done(true);
    for (let turn = 0; turn < 10; turn += 1) {
      await Promise.resolve();
    }
    expect(done).toBe(false);
    waiting[1]?.done(true);
    await first;
    expect(done).toBe(true);
  });

  it("a store that throws at once is a write refused, not a crash", async () => {
    const { depot } = fakeDepot();
    const throwing: Depot = {
      ...depot,
      put() {
        throw new Error("InvalidStateError");
      },
    };
    const store = await openFileStore(throwing);
    expect(() => store.files.write(NOTE, "one")).not.toThrow();
    await store.settled();
    expect(store.unsaved()).toEqual([NOTE]);
  });
});

describe("the mark of a file", () => {
  it("is eight hex digits, the same for the same address, and says nothing of it", () => {
    expect(markOf(NOTE)).toMatch(/^[0-9a-f]{8}$/);
    expect(markOf(NOTE)).toBe(markOf(NOTE));
    expect(markOf(NOTE)).not.toBe(markOf(TILE));
    expect(markOf("")).toBe("811c9dc5");
  });
});
