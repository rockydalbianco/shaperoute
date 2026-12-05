import type { SkiResort } from "@shaperoute/shared-types";
import { useEffect, useRef, useState } from "react";

import { findSkiResorts } from "../api/skiResorts";
import { type Place, searchPlaces } from "../places/photon";

/** The resorts near the place a search names, or none to show. */
export type PlaceResorts =
  { kind: "none" } | { kind: "ready"; place: string; resorts: SkiResort[] };

const NONE: PlaceResorts = { kind: "none" };

/** «Canazei» of «Canazei, Trentino-Alto Adige»: the place's own name. */
export function placeName(place: Place): string {
  return place.label.split(", ")[0] ?? place.label;
}

export type PlaceOptions = {
  fetchFn?: typeof fetch;
  apiKey?: string | null;
  /** The places of a text: Photon, as the search of places. */
  placesFn?: (query: string, fetchFn?: typeof fetch) => Promise<Place[]>;
};

/**
 * «Near Canazei» (TASK-549 part F1, ADR-0433): a name searched may be a
 * place and not a resort. Its first place from Photon (the same service as
 * the search of places, no position sent), then the resorts near it from
 * the API. Nothing while it is asked, when no place has the name, or when
 * either does not answer: the resorts by name are there anyway.
 */
export function usePlaceResorts(
  asked: string | null,
  apiUrl: string | null,
  { fetchFn, apiKey, placesFn = searchPlaces }: PlaceOptions = {},
): PlaceResorts {
  const [read, setRead] = useState<{ asked: string; shown: PlaceResorts } | null>(null);
  const last = useRef(0);
  // The latest, without asking again when only the function is new.
  const places = useRef(placesFn);
  useEffect(() => {
    places.current = placesFn;
  }, [placesFn]);
  useEffect(() => {
    if (asked === null || apiUrl === null) {
      return;
    }
    const request = ++last.current;
    const keep = (shown: PlaceResorts) => {
      if (request === last.current) {
        setRead({ asked, shown });
      }
    };
    void (async () => {
      let place: Place | undefined;
      try {
        place = (await places.current(asked, fetchFn))[0];
      } catch {
        place = undefined;
      }
      if (place === undefined) {
        keep(NONE);
        return;
      }
      const outcome = await findSkiResorts(
        apiUrl,
        { near: place.point },
        { fetchFn, key: apiKey },
      );
      keep(
        outcome.kind === "ok"
          ? { kind: "ready", place: placeName(place), resorts: outcome.value.resorts }
          : NONE,
      );
    })();
  }, [asked, apiKey, apiUrl, fetchFn]);
  return asked !== null && read !== null && read.asked === asked ? read.shown : NONE;
}
