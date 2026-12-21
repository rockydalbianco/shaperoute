import { File, Paths } from "expo-file-system";

import { COPY_SUFFIX } from "./keptList";

/**
 * A value kept in a file of the phone, written so that a write cut short
 * loses nothing that was there (TASK-566): `keptList`'s way (TASK-252) for
 * any JSON value, in any file, an account's own too (`ownedFile`).
 *
 * Writing a file empties it first: with the phone full, or the app closed
 * in between, what was in it would be gone, and the next save would write
 * over the empty file. So the new value goes first to a copy beside the
 * file, then to the file; reading, a file that is missing, empty or broken
 * gives way to the copy. A file written before the copy existed is read as
 * it is.
 */

export type KeptValue = {
  /** What the file holds, as JSON gives it; null when neither the file nor
   * its copy can be read. The caller checks what it reads. */
  load(): unknown;
  /** Writes `value`; null removes the file and its copy. False when the
   * phone refuses (full, no access): what was read before is still read. */
  save(value: unknown): boolean;
};

function read(fileOf: () => File): unknown {
  try {
    const file = fileOf();
    if (!file.exists) {
      return null;
    }
    return JSON.parse(file.textSync()) as unknown;
  } catch {
    return null;
  }
}

function write(file: File, text: string): void {
  file.create({ overwrite: true });
  file.write(text);
}

/** The value in the file `fileOf` gives, with its copy in the file `copyOf`
 * gives; both are asked again at each read and write, so a file of the
 * account signed in follows the account. */
export function keptValue(fileOf: () => File, copyOf: () => File): KeptValue {
  return {
    load() {
      return read(fileOf) ?? read(copyOf);
    },
    save(value) {
      try {
        if (value === null || value === undefined) {
          // The copy first: stopped in between, the file still has the
          // value of before, and no copy brings an older one back.
          const beside = copyOf();
          if (beside.exists) {
            beside.delete();
          }
          const main = fileOf();
          if (main.exists) {
            main.delete();
          }
          return true;
        }
        const text = JSON.stringify(value);
        write(copyOf(), text);
        write(fileOf(), text);
        return true;
      } catch {
        return false;
      }
    },
  };
}

/** The value in the file `name` of the app's documents, the same for every
 * account. */
export function keptDocument(name: string): KeptValue {
  return keptValue(
    () => new File(Paths.document, name),
    () => new File(Paths.document, `${name}${COPY_SUFFIX}`),
  );
}
