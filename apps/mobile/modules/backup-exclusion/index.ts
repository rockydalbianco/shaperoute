import { requireOptionalNativeModule } from "expo";

/**
 * The mark that keeps a folder out of the iPhone's backups (TASK-714): the
 * Swift module in `ios/`, present from the 1.3.0 build. Null on a build
 * without it (1.2.2, Expo Go, the tests) and on Android, where the rules of
 * the build do it alone (`plugins/withBackupRules.js`). The app reaches it
 * only through `src/storage/outOfBackup.ts`.
 */
export type NativeBackupExclusion = {
  /** Marks the folder at `uri`, a `file://` address, and says whether the
   * phone has it marked now. False when there is no such folder. */
  excludeFolder(uri: string): boolean;
};

export function nativeBackupExclusion(): NativeBackupExclusion | null {
  return requireOptionalNativeModule<NativeBackupExclusion>("MuWBackupExclusion");
}
