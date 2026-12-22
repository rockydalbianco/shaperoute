import { File } from "expo-file-system";

import { MAX_FILE_BYTES } from "./importFile";
import type { Picked } from "./pickActivityFile";

/**
 * Many flight files at once, as the pilot picks them in «Files» (TASK-642,
 * docs/IMPORTAZIONI.md §3 bis). The picker copies them all to the app's
 * cache; each is read only when its turn comes, and its copy deleted at
 * once, so a hundred flights are never in memory together. Nothing is
 * sent: each flight goes as a single import does.
 *
 * Only for an app built with expo-document-picker, as «From a file»
 * (`pickActivityFile.ts`, `filePickerAvailable`).
 */

type ExpoDocumentPicker = typeof import("expo-document-picker");

/** expo-document-picker, loaded at its first use (see pickActivityFile). */
function documentPicker(): ExpoDocumentPicker {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("expo-document-picker") as ExpoDocumentPicker;
}

/** The most files one go takes (the user's choice, 2026-12-22). */
export const MAX_FLIGHT_FILES = 100;

/** One file picked, not read yet. */
export type FlightFile = {
  /** Its name, as «Files» shows it: the summary lists it when not read. */
  name: string;
  /** Its bytes, read once; the copy is deleted after. */
  read: () => Promise<Picked>;
  /** Deletes the copy without reading it (after «Stop»). */
  drop: () => void;
};

/** What came of the picking: the files; nothing chosen; more than
 * MAX_FLIGHT_FILES (none kept); or a picker that failed. */
export type PickedFlights =
  | { kind: "picked"; files: FlightFile[] }
  | { kind: "canceled" }
  | { kind: "too_many" }
  | { kind: "unreadable" };

/** A function that picks the files, the phone's or a test's. */
export type PickFlightFiles = () => Promise<PickedFlights>;

/** Deletes a copy in the cache; the system empties it too. */
function deleteCopy(file: File): void {
  try {
    file.delete();
  } catch {
    // Already gone, or the system's to empty.
  }
}

/** One asset of the picker as a file read on demand. */
function flightFile(asset: { uri: string; name: string; size?: number }): FlightFile {
  const file = new File(asset.uri);
  return {
    name: asset.name,
    read: async () => {
      try {
        if ((asset.size ?? file.size) > MAX_FILE_BYTES) {
          return { kind: "too_big" };
        }
        return { kind: "picked", bytes: await file.bytes() };
      } catch {
        return { kind: "unreadable" };
      } finally {
        deleteCopy(file);
      }
    },
    drop: () => deleteCopy(file),
  };
}

/**
 * Opens «Files» for many files of any kind: an IGC has no type every phone
 * knows, and the content says what it is. More than MAX_FLIGHT_FILES: all
 * copies deleted, none read.
 */
export const pickFlightFiles: PickFlightFiles = async () => {
  try {
    const result = await documentPicker().getDocumentAsync({
      type: "*/*",
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (result.canceled || result.assets.length === 0) {
      return { kind: "canceled" };
    }
    const files = result.assets.map(flightFile);
    if (files.length > MAX_FLIGHT_FILES) {
      files.forEach((file) => file.drop());
      return { kind: "too_many" };
    }
    return { kind: "picked", files };
  } catch {
    return { kind: "unreadable" };
  }
};
