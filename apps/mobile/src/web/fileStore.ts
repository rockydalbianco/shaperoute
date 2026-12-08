import {
  CACHE_ROOT,
  type FileChange,
  type MemoryFiles,
  memoryFiles,
} from "./memoryFiles";

/**
 * The files in memory, kept from one visit to the next (TASK-594, ADR-0460).
 *
 * `memoryFiles` answers at once; a browser's own store (IndexedDB) answers
 * later. So the app reads and writes memory, and every write goes to the
 * store behind it, one at a time and in order. One file is one entry of the
 * store, written whole: a page closed in between leaves the file as it was
 * or as it is now, never half of it.
 *
 * The store is behind `Depot`, so this file knows nothing of the browser:
 * the part that compiles the app for the web gives it IndexedDB, the tests
 * a Map.
 */

/** Where the files are kept: a browser's store, one entry a file. */
export type Depot = {
  /** Every file kept, read once when the page opens. */
  all(): Promise<[string, Uint8Array][]>;
  /** Writes one file whole, over what was there. */
  put(uri: string, bytes: Uint8Array): Promise<void>;
  /** Removes one file; nothing happens when it is not there. */
  remove(uri: string): Promise<void>;
};

export type FileStore = {
  /** The files, as kept, to read and write at once. */
  files: MemoryFiles;
  /** Resolves when every write so far was tried. Never rejects. */
  settled(): Promise<void>;
  /** The files whose last write the store refused (full, closed, private
   * window): in memory they are as written, kept they are not. */
  unsaved(): string[];
  /** Tries again the writes the store refused; true when none is left. */
  retry(): Promise<boolean>;
  /** Stops following the files: what is written after is memory's only. */
  close(): void;
};

/** A cache may go at any time: it is not worth a place in the store. */
function isKept(uri: string): boolean {
  return !uri.startsWith(CACHE_ROOT);
}

/**
 * Opens the store and gives the files it kept. A store that cannot be read
 * (a private window, a browser that refuses) gives no files and an app that
 * works for this visit: `readable` says which.
 */
export async function openFileStore(
  depot: Depot,
): Promise<FileStore & { readable: boolean }> {
  let kept: [string, Uint8Array][] = [];
  let readable = true;
  try {
    kept = await depot.all();
  } catch {
    readable = false;
  }
  const files = memoryFiles(kept.filter(([uri]) => isKept(uri)));
  const refused = new Set<string>();
  let last: Promise<void> = Promise.resolve();

  function send(change: FileChange): void {
    last = last.then(async () => {
      try {
        if (change.bytes === null) {
          await depot.remove(change.uri);
        } else {
          await depot.put(change.uri, change.bytes);
        }
        refused.delete(change.uri);
      } catch {
        refused.add(change.uri);
      }
    });
  }

  const stop = files.onChange((change) => {
    if (isKept(change.uri)) {
      send(change);
    }
  });

  return {
    files,
    readable,
    settled: () => last,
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
    close: stop,
  };
}
