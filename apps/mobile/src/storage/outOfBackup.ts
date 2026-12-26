import { Directory, Paths } from "expo-file-system";

import { nativeBackupExclusion } from "../../modules/backup-exclusion";

/**
 * The folders of the app's documents that stay out of the phone's backup
 * (TASK-714): the maps for drawing offline, up to 2 GB that can be downloaded
 * again, and what must stay on this phone alone (`cycle/phoneOnlyFile.ts`,
 * ADR-0491). Everything else stays in it.
 *
 * On the iPhone the app marks the folder, and what is in it is out too, also
 * the files that come later or take the place of others. The mark goes away
 * with the folder: whoever makes one of these marks it, every time
 * (`keepOutOfBackup`), and each start of the app marks those already there,
 * made by a build without the module (`keepFoldersOutOfBackup`). Apple calls
 * the mark a guidance to the system, not a guarantee.
 *
 * On Android nothing runs: the rules of the build name the same folders
 * (`plugins/withBackupRules.js`). A folder added here goes there too: the
 * iPhones get it with an update, Android with a new build.
 */
export const OUT_OF_BACKUP = ["engine/zones", "phone-only"] as const;

export type BackupMark =
  /** The folder is marked now. */
  | "marked"
  /** The phone has the module and did not take the mark. */
  | "refused"
  /** Nothing to mark it with: Android, where the rules do it, Expo Go, and
   * the builds before 1.3.0. */
  | "no module";

/** Marks `folder`, one of OUT_OF_BACKUP, just made or there already. Never
 * throws: what a refusal means is of whoever keeps something in the folder. */
export function keepOutOfBackup(folder: { uri: string }): BackupMark {
  try {
    const native = nativeBackupExclusion();
    if (native === null) {
      return "no module";
    }
    return native.excludeFolder(folder.uri) ? "marked" : "refused";
  } catch {
    return "refused";
  }
}

/** Marks the folders of OUT_OF_BACKUP the phone has, once at each start of
 * the app (`engine/PhoneEngineView.tsx`). Never throws. */
export function keepFoldersOutOfBackup(): void {
  try {
    if (nativeBackupExclusion() === null) {
      return;
    }
    for (const name of OUT_OF_BACKUP) {
      // With no such folder the module does nothing.
      keepOutOfBackup(new Directory(Paths.document, name));
    }
  } catch {
    // Marked at the next write in them, or at the next start.
  }
}
