import type { LatLon } from "@shaperoute/shared-types";
import { useEffect, useMemo, useState } from "react";

import { t } from "../i18n";
import type { Language } from "../i18n/languages";
import { altitudeText, type FlightUnits, UNIT_LABEL, varioText } from "./flightUnits";
import {
  dotsNear,
  type FlightThermals,
  myThermalsStep,
  type MyThermalsShelf,
  phoneThermalsShelf,
  type ThermalDot,
} from "./myThermals";
import { MY_THERMALS_ON } from "./myThermalsSwitch";
import { distanceM } from "./taskRoute";

/**
 * «My thermals» on the flight map (TASK-625 part B, ADR-0388 precisazione
 * TASK-625): whether the pilot has kept flights (the button shows only
 * then), and, while the layer is on, the dots near them. The kept flights'
 * thermals are worked out a flight at a time, after the map is drawn and
 * only once the layer is on; the dots are worked out again only when the
 * pilot is MOVED_M from where they were last, not at every fix.
 */

/** The dots are worked out again once the pilot is this far from where
 * they were last worked out, metres. */
export const MOVED_M = 5_000;

export type MyThermalsNow = {
  /** Flights kept whole on the phone. */
  flights: number;
  /** The dots near the pilot; empty while the layer is off. */
  dots: ThermalDot[];
};

export type MyThermalsOptions = { on?: boolean; shelf?: MyThermalsShelf };

/** Null while the switch is off: no button, nothing read or written. */
export function useMyThermals(
  at: LatLon | null,
  shown: boolean,
  { on = MY_THERMALS_ON, shelf = phoneThermalsShelf }: MyThermalsOptions = {},
): MyThermalsNow | null {
  const [flights] = useState(() => (on ? shelf.flights().length : 0));
  const [kept, setKept] = useState<FlightThermals[]>([]);
  const [anchor, setAnchor] = useState<LatLon | null>(null);
  const working = on && shown && flights > 0;

  useEffect(() => {
    if (!working) {
      return;
    }
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const next = () => {
      if (stopped) {
        return;
      }
      const step = myThermalsStep(shelf);
      setKept(step.flights);
      if (step.pending > 0) {
        // One flight a turn: the map and the instruments go on meanwhile.
        timer = setTimeout(next, 0);
      }
    };
    timer = setTimeout(next, 0);
    return () => {
      stopped = true;
      if (timer !== null) {
        clearTimeout(timer);
      }
    };
  }, [working, shelf]);

  // Where the dots were last worked out: moved on while rendering, as
  // React's own pattern for state that follows a prop.
  if (
    at !== null &&
    (anchor === null || distanceM(anchor, at, "faiSphere") > MOVED_M)
  ) {
    setAnchor(at);
  }

  const dots = useMemo(
    () => (working && anchor !== null ? dotsNear(kept, anchor) : []),
    [working, anchor, kept],
  );

  return on ? { flights, dots } : null;
}

/** The dot's day, short, in the app's language; with the year when it is
 * not this year's. */
export function dotDay(ms: number, language: Language, nowMs: number): string {
  const day = new Date(ms);
  return day.toLocaleDateString(language, {
    day: "numeric",
    month: "short",
    year: day.getFullYear() === new Date(nowMs).getFullYear() ? undefined : "numeric",
  });
}

/**
 * The line of a touched dot: «+2.1 m/s · up to 2150 m · 3 times · last 14
 * Aug», or for one thermal «+2.1 m/s · up to 2150 m · 14 Aug». In the
 * flight screen's units. Past numbers, never advice.
 */
export function thermalDotLine(
  dot: ThermalDot,
  units: FlightUnits,
  language: Language,
  nowMs: number,
): string {
  const climb = `${varioText(dot.climbMps, units.vario)} ${UNIT_LABEL[units.vario]}`;
  const upTo = t("up to {altitude}", {
    altitude: `${altitudeText(dot.exitAltM, units.altitude)} ${UNIT_LABEL[units.altitude]}`,
  });
  const day = dotDay(dot.lastMs, language, nowMs);
  return (
    dot.times > 1
      ? [
          climb,
          upTo,
          t("{n} times", { n: String(dot.times) }),
          t("last {date}", { date: day }),
        ]
      : [climb, upTo, day]
  ).join(" · ");
}
