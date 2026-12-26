/**
 * City search in the browser when the API's own is off (TASK-594, ADR-0460;
 * point W5 of the review of the web's limits).
 *
 * The web app's key is public, so the API gives the web a day's budget of
 * searches (`services/api`, web_limits.py). Past it, GET /cities,
 * /city-suggestions and /nearby-cities answer 503, the answer of an API
 * without the search's key. On the phone that only happens on a server set
 * up without the key; in the browser anybody can bring it about, and
 * «Explore» would show no city to everybody.
 *
 * So in the browser a 503 of those three is answered here, by asking
 * Photon for the same thing, as `places/placeFinder.ts` already does for
 * the places (ADR-0029), in the shape the API gives: `{ places }`. The
 * browser then sends the search itself to Photon, a third party: the
 * position only to about a kilometre, as everywhere else (TASK-254).
 *
 * Coarser than the API's: no photo of the towns, and «near me» is the
 * cities within NEARBY_KM, not the API's choice of towns and villages.
 *
 * Nothing in the app reads this yet (part A2b mounts `webFetch`); the phone
 * never does.
 */

import { isRecord } from "../api/guards";
import {
  MAX_PLACES,
  nearParams,
  parsePhotonResponse,
  PHOTON_URL,
  type Place,
} from "../places/photon";

/** The API's searches of cities, each with its answer here. */
export const CITY_SEARCHES = [
  "/cities",
  "/city-suggestions",
  "/nearby-cities",
] as const;

/** Photon's layer of cities, towns and villages. */
export const CITY_LAYER = "city";
/** «Near me»: as far as the API looks where towns are many, and as many
 * cards as «Explore» shows at most. */
export const NEARBY_KM = 20;
export const NEARBY_LIMIT = 6;

/** The longest text the API takes for a search (places.py,
 * MAX_QUERY_LENGTH): past the day's cap the API answers before it checks,
 * so the length is kept here. */
export const MAX_QUERY_LENGTH = 200;

/** How Photon is asked: the browser does not tell it the page's address
 * (the `Referer`), and sends it no cookie of its own. It does still tell
 * it where the request comes from: a request to another site always
 * carries `Origin`, the app's address without a path, and no setting of
 * the page takes that away (point C4 of the review). */
export const ASKING_PHOTON = {
  referrerPolicy: "no-referrer",
  credentials: "omit",
} as const;

/** Photon's «what is around this point», beside its search. */
export function photonReverseUrl(searchUrl: string = PHOTON_URL): string {
  return searchUrl.replace(/api\/?$/, "reverse");
}

/** The places OpenStreetMap calls a settlement, when Photon says no layer. */
const SETTLEMENTS = new Set(["city", "town", "village", "hamlet", "municipality"]);

/**
 * The question to Photon for a search the API would not answer: `path` and
 * `search` are those of the request («/cities», «q=Par»). Null when it is
 * not one of CITY_SEARCHES, or asks nothing that reads.
 */
export function photonQuestion(path: string, search: string): string | null {
  const asked = new URLSearchParams(search);
  if (path === "/cities" || path === "/city-suggestions") {
    const text = (asked.get("q")?.trim() ?? "").slice(0, MAX_QUERY_LENGTH).trim();
    if (text === "") {
      return null;
    }
    const url = `${PHOTON_URL}?q=${encodeURIComponent(text)}&limit=${MAX_PLACES}`;
    return path === "/cities" ? `${url}&layer=${CITY_LAYER}` : url;
  }
  if (path === "/nearby-cities") {
    const lat = Number(asked.get("lat") ?? "");
    const lon = Number(asked.get("lon") ?? "");
    if (
      asked.get("lat") === null ||
      asked.get("lon") === null ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180
    ) {
      return null;
    }
    // Rounded again here, as every position sent to Photon is (photon.ts):
    // a third party never hears more than the square.
    return (
      `${photonReverseUrl()}?${nearParams([lat, lon])}&radius=${NEARBY_KM}` +
      `&layer=${CITY_LAYER}&limit=${NEARBY_LIMIT}`
    );
  }
  return null;
}

/** True for a feature of Photon that is a city, a town or a village. */
function isSettlement(feature: unknown): boolean {
  const properties = isRecord(feature) ? feature.properties : null;
  if (!isRecord(properties)) {
    return false;
  }
  return (
    properties.type === CITY_LAYER ||
    (properties.osm_key === "place" &&
      typeof properties.osm_value === "string" &&
      SETTLEMENTS.has(properties.osm_value))
  );
}

/**
 * Photon's answer as the API's `{ places }` for `path`: the labels the app
 * makes from Photon everywhere, each once. The suggestions say which is a
 * city and which a place in one, as the API's do (TASK-138).
 */
export function asApiPlaces(path: string, body: unknown): { places: Place[] } {
  if (path !== "/city-suggestions") {
    return { places: parsePhotonResponse(body) };
  }
  const features = isRecord(body) && Array.isArray(body.features) ? body.features : [];
  const places: Place[] = [];
  const labels = new Set<string>();
  for (const feature of features) {
    const [place] = parsePhotonResponse({ features: [feature] });
    if (place !== undefined && !labels.has(place.label)) {
      labels.add(place.label);
      places.push({ ...place, kind: isSettlement(feature) ? "city" : "place" });
    }
  }
  return { places };
}

/**
 * The answer for a city search the API answered «off», from Photon; null
 * when this is not such a search or Photon does not answer either, and the
 * API's own answer then stands. Never throws. `fetchFn` is the browser's
 * own `fetch`: the request carries no key, no cookie and no header of
 * the app's, and does not say which page asked (ASKING_PHOTON).
 */
export async function cityFallback(
  path: string,
  search: string,
  fetchFn: typeof fetch,
  signal?: AbortSignal | null,
): Promise<{ places: Place[] } | null> {
  const question = photonQuestion(path, search);
  if (question === null) {
    return null;
  }
  try {
    const response = await fetchFn(question, {
      ...ASKING_PHOTON,
      ...(signal ? { signal } : {}),
    });
    if (!response.ok) {
      return null;
    }
    return asApiPlaces(path, await response.json());
  } catch {
    return null;
  }
}
