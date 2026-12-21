import { answers, apiError } from "../account/testing";
import { fetchSurfaceWinds, isSurfaceWinds } from "./surfaceWinds";

const URL = "http://api";
const options = (fetchFn: jest.Mock) => ({ fetchFn, key: null });

// Made-up winds, in the form of GET /winds/surface.
const WINDS = {
  source: "icon-d2",
  run: "2026-12-05T06:00:00Z",
  attribution: "DWD ICON-D2, CC BY 4.0",
  lat: 45.87,
  lon: 10.87,
  hours: [
    { time: "2026-12-05T07:00:00Z", speed_ms: 5, from_deg: 200, gust_ms: null },
    { time: "2026-12-05T08:00:00Z", speed_ms: 6.5, from_deg: 210, gust_ms: 9 },
  ],
};

test("the surface winds of the API are what the app reads", () => {
  expect(isSurfaceWinds(WINDS)).toBe(true);
  expect(isSurfaceWinds({ ...WINDS, hours: [] })).toBe(true);
  expect(
    isSurfaceWinds({ ...WINDS, hours: [{ ...WINDS.hours[0], time: "soon" }] }),
  ).toBe(false);
  expect(
    isSurfaceWinds({ ...WINDS, hours: [{ ...WINDS.hours[0], speed_ms: null }] }),
  ).toBe(false);
  expect(isSurfaceWinds({ ...WINDS, attribution: undefined })).toBe(false);
  expect(isSurfaceWinds(null)).toBe(false);
});

test("the place goes rounded to about a kilometre, without a token", async () => {
  const fetchFn = answers({ status: 200, body: WINDS });
  expect(await fetchSurfaceWinds(URL, [45.87321, 10.86789], options(fetchFn))).toEqual({
    kind: "ok",
    value: WINDS,
  });
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe("http://api/winds/surface?lat=45.87&lon=10.87");
  expect((init?.headers as Record<string, string>).Authorization).toBeUndefined();
});

test("no fresh run is an error, not a calm", async () => {
  const fetchFn = answers({ status: 503, body: apiError("http_503") });
  expect((await fetchSurfaceWinds(URL, [39.2, 9.17], options(fetchFn))).kind).toBe(
    "api_error",
  );
});
