import { Directory, File, Paths } from "expo-file-system";

import { currentOwner, ownerFile } from "../account/currentOwner";
import { COPY_SUFFIX } from "../storage/keptList";
import { type KeptValue, keptValue } from "../storage/keptValue";
import { keepOutOfBackup } from "../storage/outOfBackup";

/**
 * The folder of what stays on this phone and nowhere else (TASK-673,
 * ADR-0491, the user's choice 10 «Sì, fuori dal backup»). A folder of its
 * own, kept out of the phone's backup whole (TASK-714,
 * `storage/outOfBackup.ts`); nothing else of the app is written here.
 *
 * Its name and the names of its files say nothing of what they hold (the
 * Coordinatore's condition 5): an error of the phone that names a path
 * names no section of the app.
 */
export const PHONE_ONLY_FOLDER = "phone-only";

/** The file `name` of this folder for the account `who`, named as the other
 * files of an account are (`ownerFile`): «days.json» is «days.12.json». */
function fileOf(name: string, who: number): File {
  return new File(Paths.document, ownerFile(`${PHONE_ONLY_FOLDER}/${name}`, who));
}

/**
 * The value kept in the file `name` of this folder, for the account signed
 * in and through a copy beside it (`keptValue`): each account has its own,
 * and a write cut short leaves what was there.
 *
 * Unlike the other files of an account (`ownedFile`), nothing here is read
 * or written with nobody signed in, and a file with no account in its name
 * is nobody's: none is ever handed to the first account that signs in.
 */
export function phoneOnlyKept(name: string): KeptValue {
  const keptOf = (who: number): KeptValue =>
    keptValue(
      () => fileOf(name, who),
      () => fileOf(`${name}${COPY_SUFFIX}`, who),
    );
  return {
    load() {
      const who = currentOwner();
      return who === null ? null : keptOf(who).load();
    },
    save(value) {
      const who = currentOwner();
      if (who === null) {
        return false;
      }
      if (value !== null && value !== undefined) {
        try {
          const folder = new Directory(Paths.document, PHONE_ONLY_FOLDER);
          folder.create({ idempotent: true, intermediates: true });
          // Before anything is written in it, and again at each write: the
          // mark is of this folder, not of its name. An iPhone that does not
          // take it keeps nothing: the page says that this is not in the
          // backup, and shows a save that was refused.
          if (keepOutOfBackup(folder) === "refused") {
            return false;
          }
        } catch {
          return false;
        }
      }
      return keptOf(who).save(value);
    },
  };
}

/** Deletes the file `name` of `who`; whether it is no longer on the phone. */
function gone(name: string, who: number): boolean {
  try {
    const file = fileOf(name, who);
    if (file.exists) {
      file.delete();
    }
    return !file.exists;
  } catch {
    return false;
  }
}

/**
 * Deletes the file `name` of this folder and its copy, of the account
 * `who`, and looks again: true only when neither is on the phone any more.
 * The copy goes first: stopped in between, the file still reads whole and
 * nothing looks deleted that is not. Either is tried even when the other
 * stays.
 */
export function forgetPhoneOnly(name: string, who: number): boolean {
  const copyGone = gone(`${name}${COPY_SUFFIX}`, who);
  const fileGone = gone(name, who);
  return copyGone && fileGone;
}
