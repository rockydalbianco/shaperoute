/**
 * `expo-file-system/legacy` in the browser (TASK-594, ADR-0460, part A2b).
 *
 * The app takes one thing from it: `createDownloadResumable`, for the maps
 * and the route engine a phone keeps to work offline (`engine/zones.ts`).
 * The browser has neither (`hiddenOnWeb.ts`, «offlineMaps»): a download
 * started here says so, as a download that fails does on the phone.
 */

/** What every call says. */
export const NOT_IN_THE_BROWSER =
  "Downloads to a file are not available in the browser";

/** A download that can be paused: here, one that never starts. */
export function createDownloadResumable(): {
  downloadAsync(): Promise<never>;
  pauseAsync(): Promise<never>;
  resumeAsync(): Promise<never>;
  cancelAsync(): Promise<void>;
} {
  const refuse = (): Promise<never> => Promise.reject(new Error(NOT_IN_THE_BROWSER));
  return {
    downloadAsync: refuse,
    pauseAsync: refuse,
    resumeAsync: refuse,
    // Calling off what never started is done.
    cancelAsync: () => Promise.resolve(),
  };
}
