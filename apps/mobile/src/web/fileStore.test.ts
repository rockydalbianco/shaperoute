import { type Depot, openFileStore } from "./fileStore";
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

  it("keeps every write and removal, one at a time and in order", async () => {
    const { depot, calls, text } = fakeDepot();
    const store = await openFileStore(depot);
    store.files.write(NOTE, "one");
    store.files.write(NOTE, "two");
    store.files.remove(NOTE);
    store.files.write(NOTE, "three");
    // Memory answers before the store has been asked anything.
    expect(store.files.text(NOTE)).toBe("three");
    expect(calls).toEqual([]);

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
