import { metresOf } from "./energyReader";

/**
 * The metres walked and run in a stretch of time, as Apple Health keeps
 * them (TASK-552 part B6b, ADR-0436): what the phone and the watch counted
 * from the steps, for a match played indoors, where the GPS does not reach
 * (the user's choice of 2026-12-05, «Accesa da subito»). Health counts each
 * source once, as it does for its own day total. Nothing here is kept,
 * sent or shown: the reader only reads, each time it is asked.
 *
 * Apple Health never says whether reading was refused: a permission turned
 * off reads as no metres, and the match keeps only its time (the user's
 * choice «Sì, solo il tempo»).
 */

export const WALKING_RUNNING_TYPE = "HKQuantityTypeIdentifierDistanceWalkingRunning";
export const HEART_RATE_TYPE = "HKQuantityTypeIdentifierHeartRate";

/** What the end of a match asks to read, in one sheet: the metres and the
 * heart rate, and nothing else. */
export const MATCH_READ_TYPES = [WALKING_RUNNING_TYPE, HEART_RATE_TYPE] as const;

type Amount = { readonly unit: string; readonly quantity: number };

/** What MuW uses of `@kingstinct/react-native-healthkit` to read metres. */
export type DistanceKitModule = {
  isHealthDataAvailable(): boolean;
  requestAuthorization(request: {
    toRead: readonly (typeof MATCH_READ_TYPES)[number][];
  }): Promise<boolean>;
  queryStatisticsForQuantity(
    identifier: typeof WALKING_RUNNING_TYPE,
    statistics: readonly ["cumulativeSum"],
    options: {
      filter: { date: { startDate: Date; endDate: Date } };
      unit: "m";
    },
  ): Promise<{ readonly sumQuantity?: Amount }>;
};

export type DistanceReader = {
  store: "apple";
  /** Whether the phone has a health store at all. */
  available: () => Promise<boolean>;
  /** Opens the phone's sheet for reading the metres and the heart rate. It
   * resolves when the sheet goes, whatever was answered. */
  ask: () => Promise<void>;
  /** The metres walked and run in [fromMs, toMs); null when Health has
   * none, or reading was refused. */
  metres: (fromMs: number, toMs: number) => Promise<number | null>;
};

/** Apple Health as a reader of the metres walked and run. */
export function appleDistanceReader(kit: DistanceKitModule): DistanceReader {
  return {
    store: "apple",
    available: async () => kit.isHealthDataAvailable(),
    ask: async () => {
      await kit.requestAuthorization({ toRead: [...MATCH_READ_TYPES] });
    },
    metres: async (fromMs, toMs) => {
      if (!(toMs > fromMs)) {
        return null;
      }
      const sum = await kit.queryStatisticsForQuantity(
        WALKING_RUNNING_TYPE,
        ["cumulativeSum"],
        {
          filter: { date: { startDate: new Date(fromMs), endDate: new Date(toMs) } },
          unit: "m",
        },
      );
      const metres = metresOf(sum.sumQuantity);
      return metres !== null && metres > 0 ? metres : null;
    },
  };
}
