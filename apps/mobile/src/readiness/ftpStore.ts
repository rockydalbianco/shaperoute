import type { KeptValue } from "../storage/keptValue";
import { ownedKept } from "../storage/ownedKept";

/**
 * The rider's FTP for «Ready today?» (TASK-603 part C2, ADR-0470; the
 * user's choice of 2026-12-09: written by the rider, or from a 20-minute
 * test): watts, whole, kept on this phone in a file of the account signed
 * in, as the morning face is (`ownedKept`). Nothing goes to the server.
 */

export const FTP_FILE = "readiness-ftp.json";

/** The FTPs MuW takes, in watts; outside them a number is refused. */
export const FTP_MIN_W = 50;
export const FTP_MAX_W = 600;
/** The FTP is this part of the average power of a 20-minute test. */
export const FTP_OF_20_MIN = 0.95;

/** An FTP MuW takes: a whole number of watts within the bounds. */
export function isFtp(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= FTP_MIN_W &&
    value <= FTP_MAX_W
  );
}

/** The FTP from a 20-minute test's average power, rounded; null when the
 * result is not an FTP MuW takes. */
export function ftpFrom20Min(averageW: number): number | null {
  if (!Number.isFinite(averageW)) return null;
  const ftp = Math.round(averageW * FTP_OF_20_MIN);
  return isFtp(ftp) ? ftp : null;
}

/** The FTP the file holds; null for none or anything that does not read. */
export function ftpOf(data: unknown): number | null {
  if (typeof data !== "object" || data === null) return null;
  const { ftpW } = data as { ftpW?: unknown };
  return isFtp(ftpW) ? ftpW : null;
}

export type FtpStore = {
  load(): number | null;
  /** Keeps the FTP; null takes it back. False when the phone refuses or
   * the number is not an FTP MuW takes, and then nothing changes. */
  keep(ftpW: number | null): boolean;
  /** Told after each FTP kept, so today's session follows it. */
  subscribe(listener: () => void): () => void;
};

export function ftpStore(kept: () => KeptValue): FtpStore {
  const listeners = new Set<() => void>();
  return {
    load: () => ftpOf(kept().load()),
    keep: (ftpW) => {
      if (ftpW !== null && !isFtp(ftpW)) return false;
      if (!kept().save(ftpW === null ? null : { ftpW })) return false;
      for (const listener of [...listeners]) listener();
      return true;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

let file: KeptValue | null = null;

/** The store of the account signed in, made the first time it is used. */
export const phoneFtp: FtpStore = ftpStore(() => {
  file ??= ownedKept(FTP_FILE);
  return file;
});
