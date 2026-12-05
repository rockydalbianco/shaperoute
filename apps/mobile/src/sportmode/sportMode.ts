import type { OutingActivity } from "@shaperoute/shared-types";

import { seasonOf } from "../api/skiSeason";
import type { Sport } from "../settings/sport";
import { isWaterSport } from "../water/waterSport";

/**
 * The sports without «Draw» that get a mode of their own (TASK-526,
 * ADR-0421): each enters it only with the part that draws its pages. Part A
 * brings the «Outings» of cross-country skiing, ski touring and
 * mountaineering; stretching (part B) and paragliding (part C) come later.
 * The four on the water (TASK-533 part C, ADR-0428) have their own «Today»
 * (water/WaterToday) and no «Outings» page.
 */
export const OUTING_SPORTS: Readonly<Record<OutingActivity, Sport>> = {
  xc_skiing: "xc_ski",
  ski_touring: "skimo",
  alpinism: "alpinism",
  sailing: "sail",
  windsurfing: "windsurf",
  kitesurfing: "kitesurf",
  surfing: "surf",
};

/** The activity of `sport` when it has «Outings»; null otherwise. */
export function outingActivityOf(sport: Sport): OutingActivity | null {
  for (const [activity, of] of Object.entries(OUTING_SPORTS)) {
    if (of === sport) {
      return activity as OutingActivity;
    }
  }
  return null;
}

/**
 * What an outing of the sport counts first (the user's choice of
 * 2026-11-29): kilometres and pace on cross-country skis, the climb and the
 * highest point up a mountain.
 */
export type OutingMeasure = "distance" | "climb";

export function measureOf(activity: OutingActivity): OutingMeasure {
  return activity === "xc_skiing" ? "distance" : "climb";
}

/**
 * The days of a sport's season, both counted, and how it is written: a
 * winter from July to June for the snow, as the ski season (api/skiSeason),
 * «2026/27»; a calendar year for mountaineering and on the water, «2026».
 */
export function outingSeasonOf(
  activity: OutingActivity,
  today: Date,
): { from: string; to: string; years: string } {
  if (activity === "alpinism" || isWaterSport(activity)) {
    const year = today.getFullYear();
    return { from: `${year}-01-01`, to: `${year}-12-31`, years: String(year) };
  }
  return seasonOf(today);
}
