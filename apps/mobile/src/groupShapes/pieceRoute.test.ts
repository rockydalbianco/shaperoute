import type { GroupShape } from "@shaperoute/shared-types";
import fixture from "@shaperoute/shared-types/fixtures/group-shape.json";

import { favoriteOfPiece } from "./pieceRoute";

const shape = fixture as unknown as GroupShape;

test("a piece goes on the map as a route of its own, titled by the shape", () => {
  const piece = shape.pieces[1];
  const detail = favoriteOfPiece(shape, piece);
  expect(detail).toMatchObject({
    id: `group-shape-${shape.id}-2`,
    city: shape.city,
    shape: null,
    word: null,
    title: "A heart for the river · Piece 2",
    distance_m: piece.length_m,
    route_m: piece.length_m,
    activity: "running",
  });
  // Only the piece's stretch, never the whole shape.
  expect(detail.points).toEqual(piece.points);
  expect(detail.points).not.toEqual(shape.points);
});
