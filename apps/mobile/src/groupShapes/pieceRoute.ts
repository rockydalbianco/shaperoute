import type { GroupShape, GroupShapePiece } from "@shaperoute/shared-types";

import type { FavoriteDetail } from "../api/favorites";
import { t } from "../i18n";

/**
 * A piece of a group shape as the map shows a route, as a favorite: «Start»
 * runs it, with the map's own recording. Its title says the shape and the
 * piece; the line is only the piece's stretch, as the API cut it.
 */
export function favoriteOfPiece(
  shape: GroupShape,
  piece: GroupShapePiece,
): FavoriteDetail {
  return {
    id: `group-shape-${shape.id}-${piece.n}`,
    city: shape.city,
    shape: null,
    word: null,
    style: null,
    title: `${shape.title} · ${t("Piece {n}", { n: piece.n })}`,
    distance_m: piece.length_m,
    route_m: piece.length_m,
    similarity: shape.similarity,
    created_at: shape.starts_at,
    points: piece.points,
    activity: shape.activity,
  };
}
