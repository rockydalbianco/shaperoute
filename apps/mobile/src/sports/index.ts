import type { Activity, RunActivity } from "@shaperoute/shared-types";

import { ALPINISM } from "./alpinism";
import { BASKETBALL } from "./basketball";
import type { SportProfile } from "./base";
import { CYCLING } from "./cycling";
import { E_BIKING } from "./e_biking";
import { FOOTBALL } from "./football";
import { FUTSAL } from "./futsal";
import { GOLF } from "./golf";
import { GRAVEL_BIKING } from "./gravel_biking";
import { GYM } from "./gym";
import { HIKING } from "./hiking";
import { INLINE_SKATING } from "./inline_skating";
import { KITESURFING } from "./kitesurfing";
import { MOUNTAIN_BIKING } from "./mountain_biking";
import { PADDLING } from "./paddling";
import { PADEL } from "./padel";
import { PARAGLIDING } from "./paragliding";
import { PILATES } from "./pilates";
import { RUNNING } from "./running";
import { SAILING } from "./sailing";
import { SKI_TOURING } from "./ski_touring";
import { SKIING } from "./skiing";
import { SNOWSHOEING } from "./snowshoeing";
import { STRETCHING } from "./stretching";
import { SURFING } from "./surfing";
import { SWIMMING } from "./swimming";
import { TENNIS } from "./tennis";
import { WALKING } from "./walking";
import { WHEELCHAIR } from "./wheelchair";
import { WINDSURFING } from "./windsurfing";
import { XC_SKIING } from "./xc_skiing";
import { YOGA } from "./yoga";

export type { Energy, InUnits, MetBand, Network, SportProfile } from "./base";

/**
 * Every sport of the app, in the order of RUN_ACTIVITIES (TASK-376 part B3,
 * ADR-0320): a new sport is a file of its own and one line here.
 */
export const SPORT_PROFILES: readonly SportProfile[] = [
  RUNNING,
  CYCLING,
  PADDLING,
  SWIMMING,
  HIKING,
  MOUNTAIN_BIKING,
  INLINE_SKATING,
  SNOWSHOEING,
  WHEELCHAIR,
  WALKING,
  GRAVEL_BIKING,
  E_BIKING,
  SKIING,
  XC_SKIING,
  SKI_TOURING,
  PARAGLIDING,
  ALPINISM,
  SAILING,
  WINDSURFING,
  KITESURFING,
  SURFING,
  FOOTBALL,
  FUTSAL,
  BASKETBALL,
  GOLF,
  TENNIS,
  PADEL,
  GYM,
  STRETCHING,
  YOGA,
  PILATES,
];

/** The activity a request without one is: its request keeps no field. */
export const DEFAULT_ACTIVITY: Activity = "running";

export function profileOf(activity: RunActivity): SportProfile {
  const profile = SPORT_PROFILES.find((sport) => sport.activity === activity);
  if (profile === undefined) {
    throw new Error(`no sport profile for ${activity}`);
  }
  return profile;
}

/** The profile of `activity` as the API writes it, or undefined for one the
 * app does not know (a sport newer than the app). */
export function findProfile(activity: string | undefined): SportProfile | undefined {
  return SPORT_PROFILES.find((sport) => sport.activity === activity);
}

/**
 * A table of the sports that have `value`, in their order: the activity to
 * what it gives. A sport for which it gives undefined is left out.
 */
export function tableOf<T>(
  value: (sport: SportProfile) => T | undefined,
): Readonly<Partial<Record<RunActivity, T>>> {
  const table: Partial<Record<RunActivity, T>> = {};
  for (const sport of SPORT_PROFILES) {
    const given = value(sport);
    if (given !== undefined) {
      table[sport.activity] = given;
    }
  }
  return table;
}
