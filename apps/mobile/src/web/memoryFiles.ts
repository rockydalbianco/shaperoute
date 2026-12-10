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
 * or when something lies inside it. An address is read in its plain form
 * (`plainUri`): a doubled slash, a slash at the end of a file's or a «.»
 * on the way names the same file.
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
  /** Every file's address, without its bytes. */
  addresses(): string[];
  /** Told of every file written or removed, in order. Returns the way to
   * stop being told. */
  onChange(listener: (change: FileChange) => void): () => void;
  /**
   * A change that was made elsewhere and is already kept (another page of
   * the same browser wrote the store): memory takes it, and **nobody is
   * told**, so that it is not written to the store a second time.
   */
  take(change: FileChange): void;
  /** The same for everything at once: memory becomes `kept`, files and
   * the folders made here too, and nobody is told. */
  takeAll(kept: Iterable<[string, Uint8Array]>): void;
};

/**
 * An address in its plain form: no doubled slash, no slash at the end, no
 * «.», and «..» taken (never above the root). What comes before the path
 * (`file:///`) is left as it is.
 */
export function plainUri(uri: string): string {
  const scheme = /^[a-z][a-z0-9+.-]*:\/{0,3}/i.exec(uri)?.[0] ?? "";
  const parts: string[] = [];
  for (const part of uri.slice(scheme.length).split("/")) {
    if (part === "..") {
      parts.pop();
    } else if (part !== "" && part !== ".") {
      parts.push(part);
    }
  }
  return scheme + parts.join("/");
}

/** A folder's address ends with a slash; a file's does not. */
export function folderUri(uri: string): string {
  const plain = plainUri(uri);
  // A bare scheme (`file:///`) already ends with its slashes.
  return plain.endsWith("/") ? plain : `${plain}/`;
}

/** The address of `name` inside a folder. */
export function inFolder(folder: string, name: string): string {
  return plainUri(`${folderUri(folder)}${name}`);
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
    files.set(plainUri(uri), bytes.slice());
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

  const at = plainUri;

  return {
    exists: (uri) => files.has(at(uri)) || isFolder(uri),
    isFolder,
    text: (uri) => new TextDecoder().decode(read(at(uri))),
    bytes: (uri) => read(at(uri)).slice(),
    size: (uri) => files.get(at(uri))?.byteLength ?? 0,
    create(given, options = {}) {
      const uri = at(given);
      if (files.has(uri) && options.overwrite !== true) {
        throw new Error(`File already exists: ${uri}`);
      }
      put(uri, new Uint8Array(0));
    },
    write(uri, content) {
      put(
        at(uri),
        typeof content === "string"
          ? new TextEncoder().encode(content)
          : content.slice(),
      );
    },
    makeFolder(uri) {
      folders.add(folderUri(uri));
    },
    remove(given) {
      const uri = at(given);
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
    move(givenFrom, givenTo) {
      const from = at(givenFrom);
      const to = at(givenTo);
      const bytes = read(from);
      if (from === to) {
        return;
      }
      files.delete(from);
      tell(from, null);
      put(to, bytes);
    },
    copy(from, to) {
      put(at(to), read(at(from)).slice());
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
    addresses: () => [...files.keys()],
    onChange(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    take({ uri, bytes }) {
      if (bytes === null) {
        files.delete(at(uri));
      } else {
        files.set(at(uri), bytes.slice());
      }
    },
    takeAll(all) {
      files.clear();
      folders.clear();
      folders.add(DOCUMENT_ROOT);
      folders.add(CACHE_ROOT);
      for (const [uri, bytes] of all) {
        files.set(at(uri), bytes.slice());
      }
    },
  };
}
