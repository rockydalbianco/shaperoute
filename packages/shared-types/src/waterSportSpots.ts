/**
 * The spots of the four sports on the water (TASK-533 part E, ADR-0428
 * clarification E, docs/API.md «Water sport spots»): GET /water-sport-spots
 * for a box of the map and GET /water-sport-spots/{id} with «Your outings
 * here». Not the points of «Paddle» (water_spots.py, paddle/waterSpots.ts).
 * The bodies are fixtures/water-sport-spots.json and water-sport-spot.json;
 * the API's side is shaperoute_api/water_sport_spots.py. OpenStreetMap data
 * under the ODbL: the app always shows `attribution` with them. The format
 * is stable: fields are only ever added.
 */

/** The widest box one request reads, in degrees a side (MAX_BOX_DEG). */
export const WATER_SPORT_SPOTS_MAX_BOX_DEG = 5;
/** The most spots one box gives (MAX_SPOTS). */
export const WATER_SPORT_SPOTS_MAX = 1000;
/** An outing is «here» when it started this close (OUTINGS_NEAR_M). */
export const WATER_SPORT_SPOTS_OUTINGS_NEAR_M = 1500;

/** The four sports, in the order a spot's `sports` lists them. */
export const WATER_SPOT_SPORTS = [
  "sailing",
  "windsurfing",
  "kitesurfing",
  "surfing",
] as const;
export type WaterSpotSport = (typeof WATER_SPOT_SPORTS)[number];

/** A spot of `sport=*`, a sailing club or a marina (these are sailing's). */
export const WATER_SPOT_KINDS = ["spot", "club", "marina"] as const;
export type WaterSpotKind = (typeof WATER_SPOT_KINDS)[number];

export interface WaterSportSpot {
  id: number;
  kind: WaterSpotKind;
  /** At least one, in WATER_SPOT_SPORTS' order. */
  sports: WaterSpotSport[];
  lat: number;
  lon: number;
  name: string | null;
  /** The place OSM gives (addr:city, else is_in), when it does. */
  place: string | null;
  /** The object on openstreetmap.org. */
  osm_url: string;
}

/** GET /water-sport-spots?south=…&west=…&north=…&east=…[&sport=…][&limit=…] */
export interface WaterSportSpots {
  spots: WaterSportSpot[];
  /** The box has more spots: ask a smaller one. */
  more: boolean;
  attribution: string;
}

/** GET /water-sport-spots/{id} */
export interface WaterSportSpotDetail {
  spot: WaterSportSpot;
  /** The asker's own outings on the water that started within
   * WATER_SPORT_SPOTS_OUTINGS_NEAR_M; null without a token. */
  outings_here: number | null;
  attribution: string;
}
