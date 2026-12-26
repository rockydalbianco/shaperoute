/**
 * The phone's documents in memory, with real folders and, on each, the mark
 * that keeps it out of the iPhone's backup (TASK-714):
 * `jest.mock("expo-file-system", () =>
 * jest.requireActual("../storage/backupDisk.testing"))`, then `resetDisk()`.
 *
 * As strict as the phone: a folder made again after a delete is a new one,
 * without the mark; a file is not made in a folder nobody made, nor moved
 * over one that is there. `inBackup()` is what the phone's backup takes, and
 * `restoreFromBackup()` leaves what a phone restored from it has.
 */
export const files = new Map<string, string>();
/** Each folder there is, and whether it is marked. */
export const folders = new Map<string, boolean>();

const ROOT = "file:///documents/";

export function resetDisk(): void {
  files.clear();
  folders.clear();
  folders.set(ROOT, false);
}

/** The Swift module of `modules/backup-exclusion`, on this disk. */
export const swiftModule = {
  excludeFolder(uri: string): boolean {
    if (!folders.has(uri)) {
      return false;
    }
    folders.set(uri, true);
    return true;
  },
};

/** The files the phone's backup takes: those under no marked folder. */
export function inBackup(): string[] {
  const out = [...folders].filter(([, marked]) => marked).map(([uri]) => uri);
  return [...files.keys()]
    .filter((uri) => !out.some((folder) => uri.startsWith(folder)))
    .sort();
}

/** The folders marked now. */
export function markedFolders(): string[] {
  return [...folders].filter(([, marked]) => marked).map(([uri]) => uri);
}

/** Another phone, restored from the backup of this one. */
export function restoreFromBackup(): void {
  const kept = inBackup().map((uri) => [uri, files.get(uri) ?? ""] as const);
  resetDisk();
  for (const [uri, text] of kept) {
    new File(uri).create({ intermediates: true });
    files.set(uri, text);
  }
}

type Part = string | { uri: string };

function join(parts: Part[]): string {
  return parts
    .map((part) => (typeof part === "string" ? part : part.uri))
    .reduce((left, right) => (left.endsWith("/") ? left + right : `${left}/${right}`));
}

/** The folder `uri` is in. */
function parentOf(uri: string): string {
  return uri.slice(0, uri.lastIndexOf("/", uri.length - 2) + 1);
}

type Making = { idempotent?: boolean; intermediates?: boolean; overwrite?: boolean };

function makeParent(uri: string, options: Making): void {
  const parent = parentOf(uri);
  if (folders.has(parent)) {
    return;
  }
  if (options.intermediates !== true) {
    throw new Error("No such folder");
  }
  new Directory(parent).create({ intermediates: true });
}

export class Directory {
  uri: string;

  constructor(...parts: Part[]) {
    const uri = join(parts);
    this.uri = uri.endsWith("/") ? uri : `${uri}/`;
  }

  get exists(): boolean {
    return folders.has(this.uri);
  }

  create(options: Making = {}): void {
    if (this.exists) {
      if (options.idempotent === true) {
        return;
      }
      throw new Error("The folder is there already");
    }
    makeParent(this.uri, options);
    folders.set(this.uri, false);
  }

  delete(): void {
    if (!this.exists) {
      throw new Error("The path does not exist");
    }
    for (const uri of [...files.keys()]) {
      if (uri.startsWith(this.uri)) {
        files.delete(uri);
      }
    }
    for (const uri of [...folders.keys()]) {
      if (uri.startsWith(this.uri)) {
        folders.delete(uri);
      }
    }
  }
}

export class File {
  uri: string;

  constructor(...parts: Part[]) {
    this.uri = join(parts);
  }

  get exists(): boolean {
    return files.has(this.uri);
  }

  get size(): number {
    return (files.get(this.uri) ?? "").length;
  }

  textSync(): string {
    const text = files.get(this.uri);
    if (text === undefined) {
      throw new Error("No such file");
    }
    return text;
  }

  create(options: Making = {}): void {
    if (this.exists && options.overwrite !== true) {
      throw new Error("The file is there already");
    }
    makeParent(this.uri, options);
    files.set(this.uri, "");
  }

  write(text: string): void {
    if (!folders.has(parentOf(this.uri))) {
      throw new Error("No such folder");
    }
    files.set(this.uri, text);
  }

  delete(): void {
    if (!files.delete(this.uri)) {
      throw new Error("The path does not exist");
    }
  }

  moveSync(target: File): void {
    if (target.exists) {
      throw new Error("The file is there already");
    }
    const text = this.textSync();
    target.write(text);
    files.delete(this.uri);
    this.uri = target.uri;
  }
}

export const Paths = {
  document: new Directory(ROOT),
  cache: new Directory("file:///cache/"),
};
