import type { GroupRunRides } from "@shaperoute/shared-types";

import type { AccountOutcome } from "../../api/accounts";
import { t, tPlural } from "../../i18n";
import { groupRunProblem } from "../GroupRunForm";

/** «3 seats», «1 seat», or «Full» at 0 (the user's choice D2). */
export function seatsLabel(seats: number): string {
  return seats === 0 ? t("Full") : tPlural(seats, "1 seat", "{count} seats");
}

/**
 * The line over the rides: «2 drivers · 5 seats · 3 looking for a ride»,
 * each piece only when it has someone; «Full» when no driver has a seat
 * left. Null when there is no ride yet. Only counts: never a place.
 */
export function ridesSummary(rides: GroupRunRides): string | null {
  const parts: string[] = [];
  if (rides.drivers.length > 0) {
    const seats = rides.drivers.reduce((sum, one) => sum + (one.seats ?? 0), 0);
    parts.push(tPlural(rides.drivers.length, "1 driver", "{count} drivers"));
    parts.push(seatsLabel(seats));
  }
  if (rides.looking.length > 0) {
    parts.push(
      tPlural(
        rides.looking.length,
        "1 looking for a ride",
        "{count} looking for a ride",
      ),
    );
  }
  return parts.length === 0 ? null : parts.join(" · ");
}

/** The API's words for a ride refused, as the user approved them
 * (2026-12-21, tasks/TASK-626.md), in the app's language. */
const SAY_GOING = "Say «I'm going» first.";
const MEMBERS_ONLY = "Rides are only for the group's members.";
const CLOSED = "Rides close when the outing starts.";

export function ridesProblem(outcome: AccountOutcome<unknown>): string | null {
  if (outcome.kind === "api_error") {
    if (outcome.message === SAY_GOING) {
      return t("Say «I'm going» first.");
    }
    if (outcome.message === MEMBERS_ONLY) {
      return t("Rides are only for the group's members.");
    }
    if (outcome.message === CLOSED) {
      return t("Rides close when the outing starts.");
    }
  }
  return groupRunProblem(outcome);
}
