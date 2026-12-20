import {
  CACHE_ROOT,
  type FileChange,
  type MemoryFiles,
  memoryFiles,
  plainUri,
} from "./memoryFiles";

/**
 * The files in memory, kept from one visit to the next (TASK-594, ADR-0460).
 *
 * `memoryFiles` answers at once; a browser's own store (IndexedDB) answers
 * later. So the app reads and writes memory, and every write goes to the
 * store behind it at once, the writes of one file in their order. One file
 * is one entry of the store, written whole: a page closed in between leaves
 * the file as it was or as it is now, never half of it.
 *
 * **Several pages of the same browser share one store** (scan G5-1). Each
 * holds its own copy in memory, so a page told nothing would write its old
 * copy of a file over what another page kept since, and keep showing files
 * another page removed («Delete account» there). So after each write that
 * is kept a page tells the others *which* file changed, and a page told so
 * reads that file from the store again — into memory only: what it heard
 * it never writes back. What goes between pages is a mark of the file's
 * address (`markOf`), never the address itself, a file's content or
 * anything of the person. A page that was set aside heard nothing:
 * `refresh` reads everything again when it is shown again.
 *
 * Known limit: two pages that write the same file in the same instant.
 * Each write is whole, the store keeps the later one, and the page that
 * wrote first learns of it from the other's mark; what its own write added
 * is lost. A list kept as one file (an outbox) can so lose an entry added
 * in two pages at once.
 *
 * The store is behind `Depot` and the other pages behind `Pages`, so this
 * file knows nothing of the browser: the part that compiles the app for
 * the web gives it IndexedDB and a BroadcastChannel, the tests their own.
 */

/** Where the files are kept: a browser's store, one entry a file. */
export type Depot = {
  /** Every file kept, read when the page opens. */
  all(): Promise<[string, Uint8Array][]>;
  /** The addresses of the files kept, without their bytes. */
  keys(): Promise<string[]>;
  /** One file's bytes; null when it is not kept. */
  get(uri: string): Promise<Uint8Array | null>;
  /** Writes one file whole, over what was there. */
  put(uri: string, bytes: Uint8Array): Promise<void>;
  /** Removes one file; nothing happens when it is not there. */
  remove(uri: string): Promise<void>;
};

/** The other pages of the same browser that share the store. */
export type Pages = {
  /** Tells them a file changed, by its mark. */
  tell(mark: string): void;
  /** What they tell; anything can come. Returns the way to stop hearing. */
  listen(heard: (mark: unknown) => void): () => void;
};

export type FileStore = {
  /** The files, as kept, to read and write at once. */
  files: MemoryFiles;
  /** Resolves when every write so far was tried, and every file another
   * page told of was read again. Never rejects. */
  settled(): Promise<void>;
  /** The files the store refused, written or removed: memory has them, the
   * next visit would not. */
  unsaved(): string[];
  /** Tries again the writes the store refused; true when none is left. */
  retry(): Promise<boolean>;
  /**
   * Reads everything from the store again, for a page shown again after
   * being set aside: it heard nothing of what the others kept meanwhile.
   * False when the store could not be read, and memory is left as it was.
   */
  refresh(): Promise<boolean>;
  /** Stops following the files and hearing the other pages: what is
   * written after is memory's only. */
  close(): void;
};

/** A cache may go at any time: it is not worth a place in the store. */
function isKept(uri: string): boolean {
  return !uri.startsWith(CACHE_ROOT);
}

/**
 * A short mark of a file's address (FNV-1a, 32 bits, 8 hex digits): enough
 * for a page to find which of the files it knows is meant, too little to
 * say the address, which can carry an account's number. Two files with one
 * mark are both read again, which costs a read and changes nothing.
 */
export function markOf(uri: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < uri.length; i += 1) {
    hash ^= uri.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * Opens the store and gives the files it kept. A store that cannot be read
 * (a private window, a browser that refuses) gives no files and an app that
 * works for this visit: `readable` says which. `pages` are the other pages
 * of the browser; without them this page keeps to itself.
 */
export async function openFileStore(
  depot: Depot,
  pages: Pages | null = null,
): Promise<FileStore & { readable: boolean }> {
  let kept: [string, Uint8Array][] = [];
  let readable = true;
  try {
    kept = await depot.all();
  } catch {
    readable = false;
  }
  const files = memoryFiles(kept.filter(([uri]) => isKept(plainUri(uri))));
  const refused = new Set<string>();
  // How many times this page changed each file, and how many of its writes
  // are still on their way: what another page kept before them is older.
  const changes = new Map<string, number>();
  const onTheirWay = new Map<string, number>();
  let last: Promise<void> = Promise.resolve();
  let open = true;

  /** `work` counted in `settled`; what it throws ends there. */
  function follow(work: Promise<unknown>): void {
    const done = work.then(
      () => undefined,
      () => undefined,
    );
    last = Promise.all([last, done]).then(() => undefined);
  }

  function send(change: FileChange): void {
    const { uri } = change;
    const turn = (changes.get(uri) ?? 0) + 1;
    changes.set(uri, turn);
    onTheirWay.set(uri, (onTheirWay.get(uri) ?? 0) + 1);
    let writing: Promise<void>;
    try {
      // Now, not behind the writes before it: a page closed meanwhile has
      // lost at most what the browser had not taken yet.
      writing =
        change.bytes === null ? depot.remove(uri) : depot.put(uri, change.bytes);
    } catch (error) {
      writing = Promise.reject(error);
    }
    follow(
      writing
        .then(
          () => true,
          () => false,
        )
        .then((written) => {
          const left = (onTheirWay.get(uri) ?? 1) - 1;
          if (left === 0) {
            onTheirWay.delete(uri);
          } else {
            onTheirWay.set(uri, left);
          }
          // Only the latest write of a file says whether it is kept.
          if (changes.get(uri) === turn) {
            if (written) {
              refused.delete(uri);
            } else {
              refused.add(uri);
            }
          }
          if (written && open) {
            try {
              pages?.tell(markOf(uri));
            } catch {
              // Pages that cannot be told find out when they are shown again.
            }
          }
        }),
    );
  }

  const stopFollowing = files.onChange((change) => {
    if (isKept(change.uri)) {
      send(change);
    }
  });

  /** One file another page kept, read into memory; never written back. */
  async function readAgain(uri: string): Promise<void> {
    if (!isKept(uri) || onTheirWay.has(uri)) {
      // This page's own write comes after what it was told of: it stands.
      return;
    }
    const before = changes.get(uri);
    const bytes = await depot.get(uri);
    if (open && changes.get(uri) === before && !onTheirWay.has(uri)) {
      files.take({ uri, bytes });
    }
  }

  async function heard(mark: unknown): Promise<void> {
    if (typeof mark !== "string" || !open) {
      return;
    }
    let meant = files.addresses().filter((uri) => markOf(uri) === mark);
    if (meant.length === 0) {
      // A file this page never had: the store says which.
      meant = (await depot.keys()).map(plainUri).filter((uri) => markOf(uri) === mark);
    }
    await Promise.all(meant.map(readAgain));
  }

  let stopHearing = (): void => {};
  try {
    stopHearing = pages?.listen((mark) => follow(heard(mark))) ?? stopHearing;
  } catch {
    // No way to hear the others: as without them.
  }

  async function refresh(): Promise<boolean> {
    // What this page wrote first: it is part of what the store holds.
    await last;
    const before = [...changes.values()].reduce((sum, turns) => sum + turns, 0);
    let all: [string, Uint8Array][];
    try {
      all = await depot.all();
    } catch {
      return false;
    }
    const after = [...changes.values()].reduce((sum, turns) => sum + turns, 0);
    if (!open) {
      return false;
    }
    if (after !== before) {
      // Written here while the store was being read: read it once more.
      return refresh();
    }
    // Memory becomes the store, but for what is memory's alone: the cache,
    // and what the store refused from this page, written or removed.
    const own = files.entries().filter(([uri]) => !isKept(uri) || refused.has(uri));
    files.takeAll([
      ...all.filter(([uri]) => isKept(plainUri(uri)) && !refused.has(plainUri(uri))),
      ...own,
    ]);
    return true;
  }

  return {
    files,
    readable,
    settled: async () => {
      // What was started while waiting is waited for too.
      let seen: Promise<void> | null = null;
      while (seen !== last) {
        seen = last;
        await seen;
      }
    },
    unsaved: () => [...refused].sort(),
    async retry() {
      await last;
      // What memory holds now is what to keep: a file refused and since
      // removed is removed, one written again is written as it is now.
      for (const uri of [...refused]) {
        const there = files.exists(uri) && !files.isFolder(uri);
        send({ uri, bytes: there ? files.bytes(uri) : null });
      }
      await last;
      return refused.size === 0;
    },
    refresh,
    close() {
      open = false;
      stopFollowing();
      stopHearing();
    },
  };
}
