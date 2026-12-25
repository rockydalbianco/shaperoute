import { type LngLat, toLngLat } from "../map/coordinates";
import { type Mark, isApproximate } from "./marks";

/**
 * The marks as points for the map's page (TASK-687, ADR-0497). The page gets
 * the id, to say which one was touched, and what it needs to draw it: never
 * the note, which stays in the app. Who shows them says each one's kind, so
 * the map knows no sport.
 */

export type MarkFeature = {
  type: "Feature";
  properties: {
    id: string;
    kind: string;
    /** Drawn as roughly known, within `accuracyM` metres. */
    approximate: boolean;
    accuracyM: number | null;
  };
  geometry: { type: "Point"; coordinates: LngLat };
};

export type MarkFeatures = { type: "FeatureCollection"; features: MarkFeature[] };

export function markFeatures(
  marks: readonly Mark[],
  kindOf: (mark: Mark) => string,
): MarkFeatures {
  return {
    type: "FeatureCollection",
    features: marks.map((mark) => ({
      type: "Feature",
      properties: {
        id: mark.id,
        kind: kindOf(mark),
        approximate: isApproximate(mark),
        accuracyM: mark.accuracyM,
      },
      geometry: { type: "Point", coordinates: toLngLat(mark.point) },
    })),
  };
}
