import list from "@shaperoute/shared-types/fixtures/recommended-routes.json";

import type { RecommendedRoute } from "./recommendedRoutes";
import {
  fetchSeason,
  interleaved,
  MOST_SEASON_CARDS,
  SEASON_RADIUS_M,
  seasonUrl,
} from "./seasonRoutes";

const routes = list.routes as RecommendedRoute[];
const TRENTO: [number, number] = [46.067, 11.1215];

const route = (id: string): RecommendedRoute => ({ ...routes[0], id });

test("asks the API for one figure within 50 km, a word in capitals", () => {
  expect(seasonUrl("http://api", TRENTO, "candy_cane")).toBe(
    `http://api/recommended-routes?lat=46.07&lon=11.12&radius_m=${SEASON_RADIUS_M}&shape=candy_cane`,
  );
  expect(seasonUrl("http://api", TRENTO, "NOEL")).toContain("&shape=NOEL");
  expect(seasonUrl("http://api", TRENTO, "heart", "cycling")).toContain(
    "&shape=heart&activity=cycling",
  );
});

test("shows the best of each figure first, each route once, up to the most", () => {
  const a = [route("a1"), route("a2"), route("a3")];
  const b = [route("b1"), route("a2")];
  const c: RecommendedRoute[] = [];
  expect(interleaved([a, b, c]).map((r) => r.id)).toEqual(["a1", "b1", "a2", "a3"]);
  const many = Array.from({ length: 20 }, (_, i) => route(`m${i}`));
  expect(interleaved([many])).toHaveLength(MOST_SEASON_CARDS);
  expect(interleaved([])).toEqual([]);
});

test("asks every figure with the key; one failing leaves the others", async () => {
  const fetchFn = jest.fn((url: RequestInfo | URL) =>
    String(url).includes("shape=NOEL")
      ? Promise.reject(new Error("offline"))
      : Promise.resolve(
          Response.json({
            routes: [
              {
                ...routes[0],
                shape: new URL(String(url)).searchParams.get("shape"),
                id: String(url),
              },
            ],
          }),
        ),
  );
  const found = await fetchSeason(
    "http://api",
    TRENTO,
    ["candy_cane", "NOEL", "stocking"],
    {
      fetchFn,
      key: "k",
    },
  );
  expect(fetchFn).toHaveBeenCalledTimes(3);
  expect(found.map((r) => r.id)).toEqual([
    seasonUrl("http://api", TRENTO, "candy_cane"),
    seasonUrl("http://api", TRENTO, "stocking"),
  ]);
  const init = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
  expect(Object.values(init[1].headers as Record<string, string>)).toContain("k");
});

test("a bad answer is no routes, never a throw", async () => {
  const fetchFn = jest.fn(() =>
    Promise.resolve(Response.json({ nope: 1 }, { status: 500 })),
  );
  await expect(
    fetchSeason("http://api", TRENTO, ["heart"], { fetchFn }),
  ).resolves.toEqual([]);
});

test("keeps only the routes of the figure asked for", async () => {
  // An API, or a test's stand-in, that answers with other shapes: none.
  const fetchFn = jest.fn(() => Promise.resolve(Response.json(list)));
  expect(
    await fetchSeason("http://api", TRENTO, ["christmas_tree"], { fetchFn }),
  ).toEqual([]);
  const hearts = await fetchSeason("http://api", TRENTO, ["heart"], { fetchFn });
  expect(hearts.length).toBeGreaterThan(0);
  expect(hearts.every((r) => r.shape === "heart")).toBe(true);
  const words = await fetchSeason("http://api", TRENTO, ["CIAO"], { fetchFn });
  expect(words.every((r) => r.word === "CIAO")).toBe(true);
});
