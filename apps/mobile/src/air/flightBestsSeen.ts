import type { FlightBests } from "../api/flightBests";
import { bestsAmong, type FlownFlight } from "./flightRecords";

/**
 * What the phone knows of the records of the air before a flight (TASK-665):
 * the last answer of `GET /me/flight-bests`, read on the page with «Record
 * your flight» (useFlightData.ts), and the flights ended since then. So
 * where a flight lands without a network its end can still say which records
 * it beat. In memory only, of one account at a time: an app opened again in
 * the air knows nothing, and says nothing.
 */
let owner: number | null = null;
let read: FlightBests | null = null;
const flown = new Map<string, FlightBests>();

/** What is held is of `who` from now on: another account's goes. */
function holdFor(who: number): void {
  if (who !== owner) {
    owner = who;
    read = null;
    flown.clear();
  }
}

/** The records the API gave the account `who`. */
export function seeFlightBests(who: number, bests: FlightBests): void {
  holdFor(who);
  read = bests;
}

/** A flight of `who` has ended here. */
export function seeFlight(who: number, flight: FlownFlight): void {
  holdFor(who);
  flown.set(flight.id, flight.bests);
}

/**
 * The records of `who` before the flight `own`; null when the phone does not
 * know them. The flights of `waiting`, saved but still on the phone, count
 * with the API's: the second flight of a day without a network does not beat
 * a record the first one has already taken higher. A flight discarded is not
 * among them, and does not count.
 */
export function flightBestsBefore(
  who: number | null,
  own: string,
  waiting: readonly string[],
): FlightBests | null {
  if (who === null || who !== owner || read === null) {
    return null;
  }
  const here = waiting.flatMap((id) => flown.get(id) ?? []);
  return bestsAmong([read, ...here], own);
}

/** Forgets it all, for the tests. */
export function forgetFlightBests(): void {
  owner = null;
  read = null;
  flown.clear();
}
