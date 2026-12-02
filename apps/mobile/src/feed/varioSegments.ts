import type { LatLon } from "@shaperoute/shared-types";

import { varioColour } from "../air/FlightCharts";
import { thumbSegments } from "../explore/RouteThumb";

/**
 * A flight's line in the Feed coloured by its vario (TASK-479 part F4b,
 * ADR-0388 addition F; the user's choice 3 of part F): the post carries the
 * vario at even steps of distance along the flight (`flight_numbers.vario`,
 * worked out on the pilot's phone, `air/postFlightNumbers`), and the phone
 * of whoever looks gives each piece of the drawn line the value found at the
 * same share of the way, in the colours of the flight map (`vario` in
 * `theme/tokens`, through `varioColour`). The colour only shows where it
 * climbed: the numbers are under the card.
 */

export type ColouredSegment = ReturnType<typeof thumbSegments>[number] & {
  colour: string;
};

/** The way along `line` to each of its points, flat metres up to a scale:
 * the share of the way is all that counts. */
function along(line: readonly LatLon[]): number[] {
  if (line.length === 0) {
    return [];
  }
  const midLat = line.reduce((sum, [lat]) => sum + lat, 0) / line.length;
  const k = Math.cos((midLat * Math.PI) / 180);
  const out = [0];
  for (let i = 1; i < line.length; i += 1) {
    const dx = (line[i][1] - line[i - 1][1]) * k;
    const dy = line[i][0] - line[i - 1][0];
    out.push(out[i - 1] + Math.hypot(dx, dy));
  }
  return out;
}

/**
 * The vario of each piece of `line` (index i: from point i − 1 to point i;
 * index 0 is none), read in `vario` at the share of the way of the piece's
 * middle. Empty without two points or without values.
 */
export function pieceVario(
  line: readonly LatLon[],
  vario: readonly number[],
): number[] {
  if (line.length < 2 || vario.length === 0) {
    return [];
  }
  const ways = along(line);
  const total = ways[ways.length - 1];
  const out = [Number.NaN];
  for (let i = 1; i < line.length; i += 1) {
    const share = total <= 0 ? 0 : (ways[i - 1] + ways[i]) / 2 / total;
    const at = Math.min(
      vario.length - 1,
      Math.max(0, Math.round(share * (vario.length - 1))),
    );
    out.push(vario[at]);
  }
  return out;
}

/**
 * The drawn line's pieces, each with its colour, laid out as `thumbSegments`
 * lays the whole line: one call per colour, the other colours' pieces left
 * out as gaps, so every piece is where it is on the uncoloured line.
 */
export function varioSegments(
  line: LatLon[],
  vario: readonly number[],
  width: number,
  height: number,
  pad: number,
  gaps: readonly number[] = [],
): ColouredSegment[] {
  const values = pieceVario(line, vario);
  if (values.length === 0) {
    return [];
  }
  const colours = values.map((mps, i) => (i === 0 ? null : varioColour(mps)));
  const shown = [...new Set(colours.filter((c): c is string => c !== null))];
  return shown.flatMap((colour) => {
    const others = colours.flatMap((c, i) => (i > 0 && c !== colour ? [i] : []));
    return thumbSegments(line, width, height, pad, [...gaps, ...others]).map(
      (segment) => ({ ...segment, colour }),
    );
  });
}
