import {
  CACHE_ROOT,
  DOCUMENT_ROOT,
  folderUri,
  inFolder,
  type MemoryFiles,
  nameOf,
} from "./memoryFiles";

/**
 * `File`, `Directory` and `Paths` as the app knows them from
 * `expo-file-system`, over the files in memory (TASK-594, ADR-0460).
 *
 * The app's files are written with these three names in some eighty places.
 * In the browser the package's own build has nothing behind them, so this
 * file stands in: the same names, the same members the app calls, answering
 * from `memoryFiles`. The part that compiles the app for the web tells the
 * bundler to give this in place of the package; until then nothing imports
 * it.
 *
 * What is here is what the app uses, not the whole package. Where the phone
 * throws, this throws: creating a file that is there without `overwrite`,
 * a folder that is there without `idempotent`, deleting what is not there.
 * One thing is easier than on the phone: a file can be created in a folder
 * nobody made, `intermediates` or not, since a folder here is only a name.
 *
 * Opening a file to read it in pieces and watching a folder are not here:
 * they serve the maps kept on the phone, which the browser does not have
 * (`hiddenOnWeb`).
 *
 * Downloading to a file and uploading one are **not here yet**, and the
 * browser does need them: a message's photo or video (`api/messageMedia`),
 * a picture saved from the viewer (`feed/PhotoViewer`), the copy of one's
 * data (`api/dataCopy`). Until the slices that bring those screens write
 * them — over `fetch`, so that they go with the browser's session as every
 * other request to the API does (`webFetch`) — they refuse, and say so.
 * `UploadType` is here already, so that importing it breaks nothing.
 */

/** How a file is uploaded, with the package's own numbers. */
export const UploadType = { BINARY_CONTENT: 0, MULTIPART: 1 } as const;

/** A place given as an address, or as something that has one. */
export type Place = string | { uri: string };

export type FileCreateOptions = { overwrite?: boolean; intermediates?: boolean };

export type DirectoryCreateOptions = {
  intermediates?: boolean;
  idempotent?: boolean;
};

const MIME: Record<string, string> = {
  ".json": "application/json",
  ".gpx": "application/gpx+xml",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".txt": "text/plain",
  ".zip": "application/zip",
};

/** The address the parts make: the first is a place, the others names
 * inside it, as `new File(Paths.document, "zones", "trento.bin")`. */
function joined(parts: Place[]): string {
  if (parts.length === 0) {
    throw new Error("A file or a directory needs an address");
  }
  const [first, ...names] = parts.map((part) =>
    typeof part === "string" ? part : part.uri,
  );
  return names.reduce((uri, name) => inFolder(uri, name), first);
}

/** The folder an address lies in, with its last slash. */
function parentOf(uri: string): string {
  const bare = uri.replace(/\/+$/, "");
  return bare.slice(0, bare.lastIndexOf("/") + 1);
}

/** `.json` for `note.json`; nothing for a name without a dot inside. */
function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot <= 0 ? "" : name.slice(dot);
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  // In pieces: a long file as arguments of one call would be too many.
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return btoa(binary);
}

function notInBrowser(what: string): Error {
  return new Error(`${what} is not available in the browser`);
}

/** For what the browser will have, in the slice that needs it. */
function notYet(what: string): Error {
  return new Error(`${what} is not available in the browser yet`);
}

/** The three names, answering from `files`. */
export function expoFiles(files: MemoryFiles) {
  const isFile = (uri: string): boolean => files.exists(uri) && !files.isFolder(uri);

  class Directory {
    readonly uri: string;

    constructor(...parts: Place[]) {
      this.uri = folderUri(joined(parts));
    }

    get name(): string {
      return nameOf(this.uri);
    }

    get exists(): boolean {
      return files.isFolder(this.uri);
    }

    get parentDirectory(): Directory {
      return new Directory(parentOf(this.uri));
    }

    /** The bytes of all the files inside, however deep. */
    get size(): number {
      return files
        .entries()
        .filter(([uri]) => uri.startsWith(this.uri))
        .reduce((sum, [, bytes]) => sum + bytes.byteLength, 0);
    }

    create(options: DirectoryCreateOptions = {}): void {
      if (this.exists && options.idempotent !== true) {
        throw new Error(`Directory already exists: ${this.uri}`);
      }
      files.makeFolder(this.uri);
    }

    delete(): void {
      files.remove(this.uri);
    }

    list(): (Directory | File)[] {
      return files.list(this.uri).map((name) => {
        const uri = inFolder(this.uri, name);
        return isFile(uri) ? new File(uri) : new Directory(uri);
      });
    }

    createFile(name: string): File {
      const file = new File(this, name);
      file.create();
      return file;
    }

    createDirectory(name: string): Directory {
      const directory = new Directory(this, name);
      directory.create();
      return directory;
    }
  }

  class File {
    /** Where the file is now: `move` and `rename` change it. */
    uri: string;

    constructor(...parts: Place[]) {
      this.uri = joined(parts).replace(/\/+$/, "");
    }

    static downloadFileAsync(): Promise<File> {
      return Promise.reject(notYet("Downloading to a file"));
    }

    get name(): string {
      return nameOf(this.uri);
    }

    get extension(): string {
      return extensionOf(this.name);
    }

    get exists(): boolean {
      return isFile(this.uri);
    }

    get size(): number {
      return files.size(this.uri);
    }

    get type(): string {
      return MIME[this.extension.toLowerCase()] ?? "application/octet-stream";
    }

    get parentDirectory(): Directory {
      return new Directory(parentOf(this.uri));
    }

    textSync(): string {
      return files.text(this.uri);
    }

    async text(): Promise<string> {
      return this.textSync();
    }

    bytesSync(): Uint8Array {
      return files.bytes(this.uri);
    }

    async bytes(): Promise<Uint8Array> {
      return this.bytesSync();
    }

    base64Sync(): string {
      return toBase64(files.bytes(this.uri));
    }

    async base64(): Promise<string> {
      return this.base64Sync();
    }

    write(content: string | Uint8Array): void {
      files.write(this.uri, content);
    }

    create(options: FileCreateOptions = {}): void {
      files.create(this.uri, { overwrite: options.overwrite });
    }

    delete(): void {
      if (!this.exists) {
        throw new Error(`No such file: ${this.uri}`);
      }
      files.remove(this.uri);
    }

    /** Into a folder with its own name, or to a file's place. */
    moveSync(destination: Place): void {
      const to = placeIn(destination, this.name);
      files.move(this.uri, to);
      this.uri = to;
    }

    async move(destination: Place): Promise<void> {
      this.moveSync(destination);
    }

    copySync(destination: Place): void {
      files.copy(this.uri, placeIn(destination, this.name));
    }

    async copy(destination: Place): Promise<void> {
      this.copySync(destination);
    }

    rename(newName: string): void {
      this.moveSync(inFolder(parentOf(this.uri), newName));
    }

    open(): never {
      throw notInBrowser("Opening a file to read it in pieces");
    }

    upload(): Promise<never> {
      return Promise.reject(notYet("Uploading a file"));
    }
  }

  /** A folder's address ends with a slash: the file goes inside it. */
  function placeIn(destination: Place, name: string): string {
    const uri = typeof destination === "string" ? destination : destination.uri;
    return uri.endsWith("/") ? inFolder(uri, name) : uri;
  }

  const Paths = {
    get document(): Directory {
      return new Directory(DOCUMENT_ROOT);
    },
    get cache(): Directory {
      return new Directory(CACHE_ROOT);
    },
  };

  return { File, Directory, Paths, UploadType };
}
