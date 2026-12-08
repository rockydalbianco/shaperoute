/**
 * The phone's files, in memory (TASK-594, ADR-0460): what the browser has in
 * place of a file system. The app reads its files at once, without waiting
 * (`File.textSync`, `File.exists`), and a browser has nothing to answer that
 * way; so the files live here, read and written at once, and `fileStore`
 * keeps them from one visit to the next.
 *
 * Nothing in the app imports this yet: the browser's stand-in for
 * `expo-file-system` will, in the part that compiles the app for the web.
 *
 * A file is its address and its bytes. A folder is there when it was made,
 * or when something lies inside it. Addresses are compared as written: the
 * app builds them from the same two roots every time.
 */

/** Where the app's own files are, as `Paths.document` is on the phone. */
export const DOCUMENT_ROOT = "file:///document/";

/** Where files that may go at any time are, as `Paths.cache` is. */
export const CACHE_ROOT = "file:///cache/";

/** What a change was: the file's new bytes, or null when it is gone. */
export type FileChange = { uri: string; bytes: Uint8Array | null };

export type CreateOptions = {
  /** Empties a file that is already there; without it, creating one throws. */
  overwrite?: boolean;
};

export type MemoryFiles = {
  /** True for a file, and for a folder made or with something inside. */
  exists(uri: string): boolean;
  isFolder(uri: string): boolean;
  /** The file as text. Throws when there is no such file. */
  text(uri: string): string;
  /** The file's bytes, its own copy. Throws when there is no such file. */
  bytes(uri: string): Uint8Array;
  /** How many bytes the file holds; 0 when there is no such file. */
  size(uri: string): number;
  /** An empty file. Throws when one is there and `overwrite` is not set. */
  create(uri: string, options?: CreateOptions): void;
  /** Puts `content` in the file, making it when it is not there. */
  write(uri: string, content: string | Uint8Array): void;
  makeFolder(uri: string): void;
  /** Removes a file, or a folder with all that is inside. Throws when there
   * is nothing at `uri`. */
  remove(uri: string): void;
  /** Throws when `from` is not a file; a file at `to` is written over. */
  move(from: string, to: string): void;
  copy(from: string, to: string): void;
  /** The names right inside a folder, files and folders, sorted. */
  list(folderUri: string): string[];
  /** Every file, with its bytes: what a store keeps. */
  entries(): [string, Uint8Array][];
  /** Told of every file written or removed, in order. Returns the way to
   * stop being told. */
  onChange(listener: (change: FileChange) => void): () => void;
};

/** A folder's address ends with a slash; a file's does not. */
export function folderUri(uri: string): string {
  return uri.endsWith("/") ? uri : `${uri}/`;
}

/** The address of `name` inside a folder. */
export function inFolder(folder: string, name: string): string {
  return `${folderUri(folder)}${name.replace(/^\/+/, "")}`;
}

/** The last part of an address: a file's name, or a folder's. */
export function nameOf(uri: string): string {
  const parts = uri.split("/").filter((part) => part !== "");
  return parts.length === 0 ? "" : parts[parts.length - 1];
}

function missing(uri: string): Error {
  return new Error(`No such file: ${uri}`);
}

/**
 * Files in memory, starting from `kept`: what a store read when the page
 * opened. The bytes given and returned are copies, so nothing outside can
 * change a file without `write`.
 */
export function memoryFiles(kept: Iterable<[string, Uint8Array]> = []): MemoryFiles {
  const files = new Map<string, Uint8Array>();
  const folders = new Set<string>([DOCUMENT_ROOT, CACHE_ROOT]);
  const listeners = new Set<(change: FileChange) => void>();
  for (const [uri, bytes] of kept) {
    files.set(uri, bytes.slice());
  }

  function tell(uri: string, bytes: Uint8Array | null): void {
    for (const listener of [...listeners]) {
      try {
        listener({ uri, bytes: bytes === null ? null : bytes.slice() });
      } catch {
        // A listener that fails does not undo the write, nor stop the others.
      }
    }
  }

  function isFolder(uri: string): boolean {
    const folder = folderUri(uri);
    if (folders.has(folder)) {
      return true;
    }
    for (const file of files.keys()) {
      if (file.startsWith(folder)) {
        return true;
      }
    }
    for (const made of folders) {
      if (made.startsWith(folder)) {
        return true;
      }
    }
    return false;
  }

  function put(uri: string, bytes: Uint8Array): void {
    files.set(uri, bytes);
    tell(uri, bytes);
  }

  function read(uri: string): Uint8Array {
    const bytes = files.get(uri);
    if (bytes === undefined) {
      throw missing(uri);
    }
    return bytes;
  }

  return {
    exists: (uri) => files.has(uri) || isFolder(uri),
    isFolder,
    text: (uri) => new TextDecoder().decode(read(uri)),
    bytes: (uri) => read(uri).slice(),
    size: (uri) => files.get(uri)?.byteLength ?? 0,
    create(uri, options = {}) {
      if (files.has(uri) && options.overwrite !== true) {
        throw new Error(`File already exists: ${uri}`);
      }
      put(uri, new Uint8Array(0));
    },
    write(uri, content) {
      put(
        uri,
        typeof content === "string"
          ? new TextEncoder().encode(content)
          : content.slice(),
      );
    },
    makeFolder(uri) {
      folders.add(folderUri(uri));
    },
    remove(uri) {
      if (files.delete(uri)) {
        tell(uri, null);
        return;
      }
      if (!isFolder(uri)) {
        throw missing(uri);
      }
      const folder = folderUri(uri);
      for (const file of [...files.keys()]) {
        if (file.startsWith(folder)) {
          files.delete(file);
          tell(file, null);
        }
      }
      for (const made of [...folders]) {
        if (made.startsWith(folder) && made !== DOCUMENT_ROOT && made !== CACHE_ROOT) {
          folders.delete(made);
        }
      }
    },
    move(from, to) {
      const bytes = read(from);
      if (from === to) {
        return;
      }
      files.delete(from);
      tell(from, null);
      put(to, bytes);
    },
    copy(from, to) {
      put(to, read(from).slice());
    },
    list(folder) {
      const inside = folderUri(folder);
      const names = new Set<string>();
      for (const uri of [...files.keys(), ...folders]) {
        if (uri.startsWith(inside) && uri !== inside) {
          names.add(uri.slice(inside.length).split("/")[0]);
        }
      }
      return [...names].sort();
    },
    entries: () => [...files].map(([uri, bytes]) => [uri, bytes.slice()]),
    onChange(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
