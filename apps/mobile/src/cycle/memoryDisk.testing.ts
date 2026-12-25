/**
 * The phone's documents, in memory, for the tests of «My cycle» (TASK-673
 * part A1): `jest.mock("expo-file-system", () =>
 * jest.requireActual("./memoryDisk.testing"))`, then `resetDisk()`.
 *
 * Unlike `match/memoryFiles.testing.ts` it has folders, and it is as strict
 * as the phone: a file is not made in a folder nobody made. A write can be
 * made to fail after the file was emptied (a full phone, an app closed in
 * between), and so can a delete and the making of a folder.
 */
export const files = new Map<string, string>();
export const folders = new Set<string>();
/** The addresses whose writes fail, after the file was emptied. */
export const failingWrites = new Set<string>();
/** The addresses the phone refuses to delete. */
export const failingDeletes = new Set<string>();
export const failing = { folders: false };
/** How many times a file was looked for or read. */
export const asked = { times: 0 };

const ROOT = "file:///documents/";

export function resetDisk(): void {
  files.clear();
  folders.clear();
  failingWrites.clear();
  failingDeletes.clear();
  failing.folders = false;
  asked.times = 0;
}

function parentOf(uri: string): string {
  return uri.slice(0, uri.lastIndexOf("/") + 1);
}

export class Directory {
  uri: string;
  constructor(parent: { uri: string }, name: string) {
    this.uri = `${parent.uri}${name}/`;
  }
  get exists(): boolean {
    return this.uri === ROOT || folders.has(this.uri);
  }
  create(options: { idempotent?: boolean; intermediates?: boolean } = {}): void {
    if (failing.folders) {
      throw new Error("The folder could not be made");
    }
    if (folders.has(this.uri) && options.idempotent !== true) {
      throw new Error("The folder is there already");
    }
    folders.add(this.uri);
  }
}

export class File {
  uri: string;
  constructor(directory: { uri: string }, name: string) {
    this.uri = `${directory.uri}${name}`;
  }
  get exists(): boolean {
    asked.times += 1;
    return files.has(this.uri);
  }
  create(): void {
    const parent = parentOf(this.uri);
    if (parent !== ROOT && !folders.has(parent)) {
      throw new Error("No such folder");
    }
    files.set(this.uri, "");
  }
  write(text: string): void {
    if (failingWrites.has(this.uri)) {
      throw new Error("No space left on device");
    }
    files.set(this.uri, text);
  }
  textSync(): string {
    asked.times += 1;
    return files.get(this.uri) ?? "";
  }
  delete(): void {
    if (failingDeletes.has(this.uri)) {
      throw new Error("Operation not permitted");
    }
    files.delete(this.uri);
  }
}

export const Paths = {
  document: { uri: ROOT },
  cache: { uri: "file:///cache/" },
};
