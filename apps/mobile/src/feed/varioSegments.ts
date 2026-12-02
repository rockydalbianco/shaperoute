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

/** A thermal on the drawn line: where it is in the box, and its colour. */
export type ThermalDot = { x: number; y: number; colour: string };

/** A climb this strong or more is a thermal's dot (the flight map's
 * `vario.climb` stop). */
export const THERMAL_MIN_MPS = 0.5;

/**
 * The thermals on the drawn line (the user's choice of 2026-12-02,
 * «Termiche più visibili»): each run of pieces in a row that climb at
 * THERMAL_MIN_MPS or more is one dot, in the middle piece's place and in
 * the colour of the run's best climb. A thermal is flown in circles, so on
 * a line by distance it is short: the dot keeps it in sight.
 */
export function thermalDots(
  line: LatLon[],
  vario: readonly number[],
  width: number,
  height: number,
  pad: number,
  gaps: readonly number[] = [],
): ThermalDot[] {
  const values = pieceVario(line, vario);
  const runs: { from: number; to: number; best: number }[] = [];
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] < THERMAL_MIN_MPS || gaps.includes(i)) {
      continue;
    }
    const last = runs[runs.length - 1];
    if (last !== undefined && last.to === i - 1) {
      last.to = i;
      last.best = Math.max(last.best, values[i]);
    } else {
      runs.push({ from: i, to: i, best: values[i] });
    }
  }
  return runs.flatMap((run) => {
    const middle = Math.round((run.from + run.to) / 2);
    // The middle piece alone, laid out as the whole line is.
    const others = values.flatMap((_, i) => (i > 0 && i !== middle ? [i] : []));
    const [piece] = thumbSegments(line, width, height, pad, others);
    return piece === undefined
      ? []
      : [
          {
            x: piece.left + piece.length / 2,
            y: piece.top,
            colour: varioColour(run.best),
          },
        ];
  });
}
