import { PHOTON_URL } from "../places/photon";

import {
  ASKING_PHOTON,
  asApiPlaces,
  CITY_SEARCHES,
  cityFallback,
  MAX_QUERY_LENGTH,
  photonQuestion,
  photonReverseUrl,
} from "./cityFallback";

/** Photon's GeoJSON, as its documentation shows it. */
function feature(
  name: string,
  lonLat: [number, number],
  more: Record<string, unknown> = {},
): unknown {
  return {
    type: "Feature",
    geometry: { type: "Point", coordinates: lonLat },
    properties: { name, country: "Italy", ...more },
  };
}

const PARMA = feature("Parma", [10.33, 44.8], {
  type: "city",
  osm_key: "place",
  osm_value: "city",
});
const ARENA = feature("Arena di Verona", [10.994, 45.439], {
  type: "house",
  osm_key: "historic",
  osm_value: "monument",
  city: "Verona",
});
const TOWN = feature("Rovereto", [11.04, 45.89], {
  osm_key: "place",
  osm_value: "town",
});

function photon(features: unknown[], status: number = 200): jest.Mock {
  return jest.fn(async () => Response.json({ features }, { status }));
}

describe("the question to Photon", () => {
  it("asks only its cities for GET /cities", () => {
    expect(photonQuestion("/cities", "q=Par")).toBe(
      `${PHOTON_URL}?q=Par&limit=5&layer=city`,
    );
  });

  it("asks cities and places for the suggestions while typing", () => {
    expect(photonQuestion("/city-suggestions", "q=arena%20di%20ver")).toBe(
      `${PHOTON_URL}?q=arena%20di%20ver&limit=5`,
    );
  });

  it("asks the cities around a point, to about a kilometre, for «near me»", () => {
    expect(photonQuestion("/nearby-cities", "lat=46.07&lon=11.12")).toBe(
      "https://photon.komoot.io/reverse?lat=46.07&lon=11.12&radius=20&layer=city&limit=6",
    );
    // Whatever came, a third party hears the square only.
    expect(photonQuestion("/nearby-cities", "lat=46.0712345&lon=11.1198765")).toBe(
      "https://photon.komoot.io/reverse?lat=46.07&lon=11.12&radius=20&layer=city&limit=6",
    );
  });

  it("carries the text as the person typed it, and nothing else of the request", () => {
    expect(
      photonQuestion("/cities", "q=%20S%C3%A3o%20Paulo%20&session=abc&key=k"),
    ).toBe(`${PHOTON_URL}?q=S%C3%A3o%20Paulo&limit=5&layer=city`);
  });

  it("cuts the text to the length the API itself takes", () => {
    const long = "a".repeat(MAX_QUERY_LENGTH + 50);
    expect(photonQuestion("/cities", `q=${long}`)).toBe(
      `${PHOTON_URL}?q=${"a".repeat(MAX_QUERY_LENGTH)}&limit=5&layer=city`,
    );
    expect(MAX_QUERY_LENGTH).toBe(200);
  });

  it("asks nothing for an empty text, a point that does not read, another path", () => {
    expect(photonQuestion("/cities", "")).toBeNull();
    expect(photonQuestion("/cities", "q=%20")).toBeNull();
    expect(photonQuestion("/nearby-cities", "lat=46.07")).toBeNull();
    expect(photonQuestion("/nearby-cities", "lat=x&lon=11")).toBeNull();
    expect(photonQuestion("/nearby-cities", "lat=91&lon=11")).toBeNull();
    expect(photonQuestion("/nearby-cities", "lat=46&lon=181")).toBeNull();
    expect(photonQuestion("/places", "q=Par")).toBeNull();
    expect(photonQuestion("/cities/1", "q=Par")).toBeNull();
  });

  it("names the service in one place: its reverse is beside its search", () => {
    expect(photonReverseUrl()).toBe("https://photon.komoot.io/reverse");
    expect(photonReverseUrl("https://example.org/api")).toBe(
      "https://example.org/reverse",
    );
  });

  it("has a question for each of the API's city searches", () => {
    expect([...CITY_SEARCHES]).toEqual([
      "/cities",
      "/city-suggestions",
      "/nearby-cities",
    ]);
    expect(photonQuestion("/cities", "q=a")).not.toBeNull();
    expect(photonQuestion("/city-suggestions", "q=a")).not.toBeNull();
    expect(photonQuestion("/nearby-cities", "lat=1&lon=1")).not.toBeNull();
  });
});

describe("Photon's answer in the API's shape", () => {
  it("is the places, labelled as the app labels Photon's", () => {
    expect(asApiPlaces("/cities", { features: [PARMA, TOWN] })).toEqual({
      places: [
        { label: "Parma, Italy", point: [44.8, 10.33] },
        { label: "Rovereto, Italy", point: [45.89, 11.04] },
      ],
    });
  });

  it("says which suggestion is a city and which a place in one", () => {
    expect(
      asApiPlaces("/city-suggestions", { features: [PARMA, ARENA, TOWN] }),
    ).toEqual({
      places: [
        { label: "Parma, Italy", point: [44.8, 10.33], kind: "city" },
        { label: "Arena di Verona, Verona", point: [45.439, 10.994], kind: "place" },
        { label: "Rovereto, Italy", point: [45.89, 11.04], kind: "city" },
      ],
    });
  });

  it("gives each label once, and skips what has no name or no point", () => {
    const nameless = {
      type: "Feature",
      geometry: { coordinates: [1, 2] },
      properties: {},
    };
    const pointless = { type: "Feature", geometry: {}, properties: { name: "X" } };
    for (const path of CITY_SEARCHES) {
      expect(
        asApiPlaces(path, { features: [PARMA, PARMA, nameless, pointless, 7, null] })
          .places,
      ).toHaveLength(1);
    }
  });

  it("reads anything else as no places", () => {
    for (const body of [null, "x", {}, { features: "x" }]) {
      expect(asApiPlaces("/cities", body)).toEqual({ places: [] });
      expect(asApiPlaces("/city-suggestions", body)).toEqual({ places: [] });
    }
  });
});

describe("cityFallback", () => {
  it("asks Photon once, with no key, no cookie and no header", async () => {
    const fetchFn = photon([PARMA]);
    await expect(cityFallback("/cities", "q=Par", fetchFn)).resolves.toEqual({
      places: [{ label: "Parma, Italy", point: [44.8, 10.33] }],
    });
    expect(fetchFn.mock.calls).toEqual([
      [
        `${PHOTON_URL}?q=Par&limit=5&layer=city`,
        { referrerPolicy: "no-referrer", credentials: "omit" },
      ],
    ]);
  });

  it("does not tell Photon which page asked", async () => {
    expect(ASKING_PHOTON).toEqual({
      referrerPolicy: "no-referrer",
      credentials: "omit",
    });
  });

  it("stops with the search that asked", async () => {
    const fetchFn = photon([]);
    const { signal } = new AbortController();
    await cityFallback("/city-suggestions", "q=Par", fetchFn, signal);
    expect(fetchFn.mock.calls[0]?.[1]).toEqual({ ...ASKING_PHOTON, signal });
  });

  it("answers no towns where Photon knows none", async () => {
    await expect(
      cityFallback("/nearby-cities", "lat=0&lon=0", photon([])),
    ).resolves.toEqual({ places: [] });
  });

  it("is null, and asks nobody, for what is not a city search", async () => {
    const fetchFn = photon([PARMA]);
    await expect(cityFallback("/places", "q=Par", fetchFn)).resolves.toBeNull();
    await expect(cityFallback("/cities", "q=", fetchFn)).resolves.toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("is null when Photon does not answer either, and never throws", async () => {
    await expect(cityFallback("/cities", "q=Par", photon([], 429))).resolves.toBeNull();
    const down = jest.fn(async () => {
      throw new TypeError("Network request failed");
    });
    await expect(cityFallback("/cities", "q=Par", down)).resolves.toBeNull();
    const notJson = jest.fn(async () => new Response("<html>", { status: 200 }));
    await expect(cityFallback("/cities", "q=Par", notJson)).resolves.toBeNull();
  });
});
