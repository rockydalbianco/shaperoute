import {
  WATER_SPOT_SPORTS,
  type WaterSportSpot,
  type WaterSpotSport,
} from "@shaperoute/shared-types";

import { t } from "../i18n";

/**
 * The words of a spot (TASK-533 part E, ADR-0428 clarification E): the
 * sports by the names they have in the sports' panel, the name or «Unnamed
 * spot», and the line under it (the user's choice of 2026-12-05): a sailing
 * club or a marina says so, a spot lists its sports, and the place follows
 * only when OpenStreetMap gives one.
 */

/** A sport's name, as in the sports' panel. */
export function sportName(sport: WaterSpotSport): string {
  switch (sport) {
    case "sailing":
      return t("Sailing");
    case "windsurfing":
      return t("Windsurf");
    case "kitesurfing":
      return t("Kitesurf");
    default:
      return t("Surf");
  }
}

/** The four, in the order of the pills. */
export const SPOT_SPORTS: readonly WaterSpotSport[] = WATER_SPOT_SPORTS;

export function spotName(spot: WaterSportSpot): string {
  return spot.name ?? t("Unnamed spot");
}

/** «Windsurf · Sailing · Torbole», «Sailing club · Torbole», «Marina». */
export function spotLine(spot: WaterSportSpot): string {
  const what =
    spot.kind === "club"
      ? [t("Sailing club")]
      : spot.kind === "marina"
        ? [t("Marina")]
        : spot.sports.map(sportName);
  return [...what, ...(spot.place === null ? [] : [spot.place])].join(" · ");
}
