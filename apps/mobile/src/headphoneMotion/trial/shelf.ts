import { Directory, File, Paths } from "expo-file-system";

import { newestFirst, readName } from "./recordingName";

/** The folder of the trial's recordings, in the phone's cache: a tool's
 * files, nobody's data. iOS may clear it when the phone is full. */
export const TRIAL_FOLDER = "airpods-trial";

/**
 * Where the trial keeps its recordings (TASK-627), so one made on the
 * slope is still there at home: before, a second recording threw the
 * first away. The tests give their own.
 */
export type TrialShelf = {
  /** The recordings' names, newest first. */
  list(): string[];
  /** False when the phone would not keep it. */
  write(name: string, text: string): boolean;
  read(name: string): string | null;
  remove(name: string): void;
  /** Where the share sheet finds it. */
  uriOf(name: string): string;
};

function folder(): Directory {
  return new Directory(Paths.cache, TRIAL_FOLDER);
}

/** The phone's cache folder. Nothing here throws: a phone that refuses
 * keeps nothing, and the screen says so. */
export const phoneTrialShelf: TrialShelf = {
  list() {
    try {
      const kept = folder();
      if (!kept.exists) {
        return [];
      }
      return newestFirst(
        kept
          .list()
          .map((item) => item.name)
          .filter((name) => readName(name) !== null),
      );
    } catch {
      return [];
    }
  },
  write(name, text) {
    try {
      folder().create({ idempotent: true, intermediates: true });
      const file = new File(folder(), name);
      file.create({ overwrite: true });
      file.write(text);
      return true;
    } catch {
      return false;
    }
  },
  read(name) {
    try {
      const file = new File(folder(), name);
      return file.exists ? file.textSync() : null;
    } catch {
      return null;
    }
  },
  remove(name) {
    try {
      const file = new File(folder(), name);
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Left behind: the cache is cleared by the phone sooner or later.
    }
  },
  uriOf(name) {
    return new File(folder(), name).uri;
  },
};

/** A shelf in memory, for the tests and for a screen shown without a
 * phone under it. */
export function memoryShelf(
  refuses = false,
): TrialShelf & { kept: Map<string, string> } {
  const kept = new Map<string, string>();
  return {
    kept,
    list: () => newestFirst([...kept.keys()]),
    write: (name, text) => {
      if (refuses) {
        return false;
      }
      kept.set(name, text);
      return true;
    },
    read: (name) => kept.get(name) ?? null,
    remove: (name) => {
      kept.delete(name);
    },
    uriOf: (name) => `memory:///${TRIAL_FOLDER}/${name}`,
  };
}
