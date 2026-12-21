import {
  type Drawing,
  isPostFlightNumbers,
  POST_VARIO_MAX,
  POST_VARIO_MAX_MPS,
  type PostFlightNumbers,
  type PostXc,
} from "@shaperoute/shared-types";

import type { PostRow } from "../feed/postSections";
import { decimal, t } from "../i18n";
import { analysisOf, CHART_VARIO_MS } from "./flightAnalysis";
import type { FlightFix } from "./flightArchive";
import {
  altitudeText,
  type FlightUnits,
  NO_VALUE,
  UNIT_LABEL,
  varioText,
} from "./flightUnits";
import { distanceM } from "./taskRoute";
import { xcScoreOf } from "./xcScore";

/**
 * A flight's numbers in its post (TASK-479 part F4, ADR-0388 addition F;
 * the user's choice 3 of part F): the XC score (points and kind), the
 * highest point, the best thermal's climb and the vario along the way,
 * worked out on the pilot's phone from the flight kept whole there
 * (`flightArchive`) and sent with the post (`flight_numbers`, F4a on the
 * server). In the Feed, whoever looks reads them under the card, and the
 * line takes the vario's colours (`feed/varioSegments`). Numbers only,
 * never advice; the XC score always with «Calculated on your phone · not an
 * official score».
 */

const round1 = (value: number) => Math.round(value * 10) / 10 || 0;

/** The way flown to each fix. */
function wayTo(fixes: readonly FlightFix[]): number[] {
  const out = [0];
  for (let i = 1; i < fixes.length; i += 1) {
    out.push(out[i - 1] + distanceM(fixes[i - 1].point, fixes[i].point, "faiSphere"));
  }
  return out;
}

/** The climb at fix `i` over the CHART_VARIO_MS before it, as the charts of
 * «Flight analysis» count it; null without heights or time enough. */
function climbAt(fixes: readonly FlightFix[], i: number): number | null {
  const fix = fixes[i];
  let back = i;
  while (back > 0 && fix.timeMs - fixes[back].timeMs < CHART_VARIO_MS) {
    back -= 1;
  }
  const old = fixes[back];
  const span = fix.timeMs - old.timeMs;
  if (fix.altM === null || old.altM === null || span < CHART_VARIO_MS / 2) {
    return null;
  }
  return (fix.altM - old.altM) / (span / 1000);
}

/**
 * The vario at `most` even steps of the way, from the first fix to the
 * last, within ±POST_VARIO_MAX_MPS and to a decimal; a step without a
 * climb of its own (the first seconds) takes the nearest one before or
 * after it. Null without heights.
 */
export function varioAlong(
  fixes: readonly FlightFix[],
  most: number = POST_VARIO_MAX,
): number[] | null {
  if (fixes.length < 2 || most < 2) {
    return null;
  }
  const ways = wayTo(fixes);
  const total = ways[ways.length - 1];
  const steps = Math.min(most, fixes.length);
  const raw: (number | null)[] = [];
  let i = 0;
  for (let k = 0; k < steps; k += 1) {
    const target = (total * k) / (steps - 1);
    while (i < fixes.length - 1 && ways[i] < target) {
      i += 1;
    }
    raw.push(climbAt(fixes, i));
  }
  if (raw.every((v) => v === null)) {
    return null;
  }
  const filled = raw.map((v, k) => {
    if (v !== null) {
      return v;
    }
    for (let d = 1; d < raw.length; d += 1) {
      const near = raw[k - d] ?? raw[k + d];
      if (near !== null && near !== undefined) {
        return near;
      }
    }
    return 0;
  });
  return filled.map((v) =>
    round1(Math.max(-POST_VARIO_MAX_MPS, Math.min(POST_VARIO_MAX_MPS, v))),
  );
}

/** The flight's numbers for its post; null with fewer than two fixes. */
export function postFlightNumbersOf(
  fixes: readonly FlightFix[],
): PostFlightNumbers | null {
  if (fixes.length < 2) {
    return null;
  }
  const xc = xcScoreOf(fixes.map((fix) => fix.point));
  const analysis = analysisOf(fixes);
  const best = analysis?.bestClimbMps ?? null;
  return {
    xc:
      xc === null
        ? null
        : {
            points: Math.round(xc.points * 100) / 100,
            kind: xc.kind,
            closed: xc.closed,
          },
    max_alt_m: analysis?.maxAltM == null ? null : Math.round(analysis.maxAltM),
    best_climb_mps: best === null || best < 0 ? null : round1(best),
    vario: varioAlong(fixes),
  };
}

/** A member's post's flight numbers, when the API sent them whole. */
export function feedFlightNumbers(drawing: Drawing): PostFlightNumbers | null {
  const numbers = drawing.flight_numbers;
  return isPostFlightNumbers(numbers) ? numbers : null;
}

/**
 * The flight's numbers as boxes under the card, as its distance and time
 * (the user's choice of 2026-12-02, «Numeri in riquadri»): «XC score»
 * «38.42 pt», «Max altitude» «2741 m», «Best climb» «+3.4 m/s», in the
 * viewer's units; each only when the post has it.
 */
export function flightRows(numbers: PostFlightNumbers, units: FlightUnits): PostRow[] {
  const rows: PostRow[] = [];
  if (numbers.xc !== null) {
    rows.push({
      label: t("XC score"),
      value: t("{points} pt", { points: decimal(numbers.xc.points, 2) }),
    });
  }
  const alt = altitudeText(numbers.max_alt_m, units.altitude);
  if (alt !== NO_VALUE) {
    rows.push({
      label: t("Max altitude"),
      value: `${alt} ${UNIT_LABEL[units.altitude]}`,
    });
  }
  const climb = varioText(numbers.best_climb_mps, units.vario);
  if (climb !== NO_VALUE) {
    rows.push({ label: t("Best climb"), value: `${climb} ${UNIT_LABEL[units.vario]}` });
  }
  return rows;
}

/** «FAI triangle · closed · Calculated on your phone · not an official
 * score»: what the XC score was, and whose it is. */
export function xcNote(xc: PostXc): string {
  const kind =
    xc.kind === "free"
      ? t("Free distance")
      : xc.kind === "flat"
        ? t("Flat triangle")
        : t("FAI triangle");
  return [
    kind,
    xc.closed ? t("closed") : null,
    t("Calculated on your phone · not an official score"),
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");
}
