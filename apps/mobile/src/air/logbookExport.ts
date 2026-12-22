import type { Gear } from "@shaperoute/shared-types";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import type { AccountOutcome } from "../api/accounts";
import { fetchActivityGear } from "../api/gear";
import { gearTitle } from "../gear/gearKinds";
import { t } from "../i18n";
import type { Language } from "../i18n/languages";
import type { Units } from "../units/units";
import { type LogbookFlight, takeoffsOf } from "./logbook";
import { type CsvFlight, logbookCsv, logbookFileName } from "./logbookCsv";
import { type BeforeMuw, beforeCsvFields } from "./logbookBefore";
import { type LogbookStore, keptTakeoffName } from "./logbookData";
import { flightsText } from "./LogbookSums";
import {
  type FlightNotes,
  type NotesShelf,
  noteCsvText,
  phoneNotesShelf,
  withoutOrphans,
} from "./flightNotes";
import { FLIGHT_NOTE_ON } from "./flightNotesSwitch";

/**
 * «Export CSV» of the logbook (TASK-617 part A3, the user's answer 5 of
 * 2026-12-17; the Coordinatore's condition b): the file is made on the
 * phone, shared like the IGC through the share sheet, and deleted as soon
 * as the sheet closes: nothing is left on the phone. The wing of each
 * flight is asked only now (GET /me/activities/{key}/gear), a few at a
 * time; nothing new goes to the server.
 *
 * With the flight note on (TASK-659), the pilot's notes are read from this
 * phone and written in an eighth column; the notes of flights the account
 * no longer has, older than 7 days, go then, when the logbook has every
 * flight.
 */

/** Flights whose gear is asked at the same time. */
export const GEAR_AT_ONCE = 4;

/** The gear of a flight, from the API or a test. */
export type AskGear = (key: string) => Promise<AccountOutcome<Gear[]>>;

/** The wing of each flight: its paragliders' names, «+» between two;
 * null without one. Null for all when one of them could not be read: the
 * file would say «no wing» where there is one. */
export async function wingsOfFlights(
  flights: readonly LogbookFlight[],
  askGear: AskGear,
): Promise<Map<string, string | null> | null> {
  const wings = new Map<string, string | null>();
  for (let i = 0; i < flights.length; i += GEAR_AT_ONCE) {
    const batch = flights.slice(i, i + GEAR_AT_ONCE);
    const answers = await Promise.all(batch.map((flight) => askGear(flight.key)));
    for (const [j, answer] of answers.entries()) {
      const key = batch[j]?.key;
      if (key === undefined) {
        continue;
      }
      // 404: an activity the API no longer has; it has no wing then.
      if (answer.kind === "api_error" && answer.code === "http_error") {
        wings.set(key, null);
        continue;
      }
      if (answer.kind !== "ok") {
        return null;
      }
      const names = answer.value
        .filter((item) => item.kind === "paraglider")
        .map((item) => gearTitle(item));
      wings.set(key, names.length === 0 ? null : names.join(" + "));
    }
  }
  return wings;
}

/** The lines of the file: each flight with its takeoff's name and wing. */
export function csvFlightsOf(
  store: LogbookStore,
  wings: ReadonlyMap<string, string | null>,
  notes: FlightNotes | null = null,
): CsvFlight[] {
  const takeoffOf = new Map<string, string | null>();
  for (const group of takeoffsOf(store.flights)) {
    const name = keptTakeoffName(store, group);
    for (const key of group.keys) {
      takeoffOf.set(key, name);
    }
  }
  return store.flights.map((flight) => ({
    flight,
    takeoff: takeoffOf.get(flight.key) ?? null,
    wing: wings.get(flight.key) ?? null,
    ...(notes === null ? {} : { note: noteCsvText(notes[flight.key]) }),
  }));
}

/** The file's text, with the headings in the app's language. */
export function logbookText(
  flights: readonly CsvFlight[],
  units: Units,
  language: Language,
  before: BeforeMuw | null = null,
  withNotes = false,
): string {
  return logbookCsv(flights, {
    leadRow:
      before === null
        ? undefined
        : beforeCsvFields(before, {
            beforeMuw: t("Before MuW"),
            flights: flightsText(before.flights),
          }),
    headings: {
      date: t("Date"),
      takeoffTime: t("Takeoff time"),
      duration: t("Duration"),
      distance: t("Distance"),
      takeoff: t("Takeoff"),
      place: t("Place"),
      wing: t("Wing"),
      ...(withNotes ? { note: t("Notes") } : {}),
    },
    units,
    language,
  });
}

/** What came of «Export CSV». */
export type ExportOutcome = "shared" | "noSheet" | "failed";

/** Shares a file's text; how it went. */
export type ShareCsv = (text: string, fileName: string) => Promise<ExportOutcome>;

/** The phone's share sheet with the file, deleted from the cache when the
 * sheet closes, shared or not (condition b). */
export const shareCsv: ShareCsv = async (text, fileName) => {
  if (!(await Sharing.isAvailableAsync())) {
    return "noSheet";
  }
  const file = new File(Paths.cache, fileName);
  try {
    file.create({ overwrite: true });
    file.write(text);
    await Sharing.shareAsync(file.uri, {
      mimeType: "text/csv",
      UTI: "public.comma-separated-values-text",
      dialogTitle: t("Export CSV"),
    });
    return "shared";
  } catch {
    return "failed";
  } finally {
    try {
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Nothing more to do: the cache is the phone's to empty.
    }
  }
};

export type ExportAsk = {
  store: LogbookStore;
  baseUrl: string;
  token: string;
  units: Units;
  language: Language;
  nowMs: number;
  /** The flights before MuW, a line before the flights (TASK-645). */
  before?: BeforeMuw | null;
  /** The notes' file (TASK-659); read only with FLIGHT_NOTE_ON. */
  notesShelf?: NotesShelf;
  /** Whether the notes' column is there: FLIGHT_NOTE_ON, or a test's. */
  withNotes?: boolean;
  fetchFn?: typeof fetch;
  share?: ShareCsv;
};

/** The whole «Export CSV»: the wings, the file, the share sheet. */
export async function exportLogbook(ask: ExportAsk): Promise<ExportOutcome> {
  const {
    store,
    baseUrl,
    token,
    units,
    language,
    nowMs,
    before = null,
    notesShelf = phoneNotesShelf,
    withNotes = FLIGHT_NOTE_ON,
    fetchFn,
    share = shareCsv,
  } = ask;
  const wings = await wingsOfFlights(store.flights, (key) =>
    fetchActivityGear(baseUrl, token, key, { fetchFn }),
  );
  if (wings === null) {
    return "failed";
  }
  const notes = withNotes ? notesOfStore(store, notesShelf, nowMs) : null;
  const text = logbookText(
    csvFlightsOf(store, wings, notes),
    units,
    language,
    before,
    withNotes,
  );
  return share(text, logbookFileName(nowMs));
}

/** The notes for the file; with every flight of the account read, the
 * notes of flights it no longer has, older than 7 days, go (TASK-659). */
function notesOfStore(
  store: LogbookStore,
  shelf: NotesShelf,
  nowMs: number,
): FlightNotes {
  const notes = shelf.load();
  if (store.partial) {
    return notes;
  }
  const kept = withoutOrphans(
    notes,
    new Set(store.flights.map((flight) => flight.key)),
    nowMs,
  );
  if (kept !== notes) {
    shelf.save(kept);
  }
  return kept;
}
