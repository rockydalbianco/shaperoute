/**
 * The sports of the contract (TASK-376, ADR-0320), in its order: those the
 * route engine plans, then those recorded without a shape, then those saved
 * without a track (TASK-385). A new sport is a file of this folder and a
 * line here; index.ts derives its tables.
 */
import { ALPINISM } from "./alpinism.ts";
import { BASKETBALL } from "./basketball.ts";
import { CYCLING } from "./cycling.ts";
import { E_BIKING } from "./e_biking.ts";
import { FOOTBALL } from "./football.ts";
import { FUTSAL } from "./futsal.ts";
import { GOLF } from "./golf.ts";
import { GRAVEL_BIKING } from "./gravel_biking.ts";
import { GYM } from "./gym.ts";
import { HIKING } from "./hiking.ts";
import { INLINE_SKATING } from "./inline_skating.ts";
import { KITESURFING } from "./kitesurfing.ts";
import { MOUNTAIN_BIKING } from "./mountain_biking.ts";
import { PADDLING } from "./paddling.ts";
import { PADEL } from "./padel.ts";
import { PARAGLIDING } from "./paragliding.ts";
import { PILATES } from "./pilates.ts";
import { RUNNING } from "./running.ts";
import { SAILING } from "./sailing.ts";
import { SKI_TOURING } from "./ski_touring.ts";
import { SKIING } from "./skiing.ts";
import { SNOWSHOEING } from "./snowshoeing.ts";
import { STRETCHING } from "./stretching.ts";
import { SURFING } from "./surfing.ts";
import { SWIMMING } from "./swimming.ts";
import { TENNIS } from "./tennis.ts";
import { WALKING } from "./walking.ts";
import { WHEELCHAIR } from "./wheelchair.ts";
import { WINDSURFING } from "./windsurfing.ts";
import { XC_SKIING } from "./xc_skiing.ts";
import { YOGA } from "./yoga.ts";

export {
  activitiesOf,
  type PlannedSport,
  type RecordedSport,
  type TracklessSport,
} from "./base.ts";
export {
  ALPINISM,
  BASKETBALL,
  CYCLING,
  E_BIKING,
  FOOTBALL,
  FUTSAL,
  GOLF,
  GRAVEL_BIKING,
  GYM,
  HIKING,
  INLINE_SKATING,
  KITESURFING,
  MOUNTAIN_BIKING,
  PADDLING,
  PADEL,
  PARAGLIDING,
  PILATES,
  RUNNING,
  SAILING,
  SKI_TOURING,
  SKIING,
  SNOWSHOEING,
  STRETCHING,
  SURFING,
  SWIMMING,
  TENNIS,
  WALKING,
  WHEELCHAIR,
  WINDSURFING,
  XC_SKIING,
  YOGA,
};

export const PLANNED_SPORTS = [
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
] as const;
export const RECORDED_SPORTS = [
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
] as const;
export const TRACKLESS_SPORTS = [GYM, STRETCHING, YOGA, PILATES] as const;
