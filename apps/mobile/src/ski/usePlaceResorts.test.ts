import resorts from "@shaperoute/shared-types/fixtures/ski-resorts.json";
import { renderHook, waitFor } from "@testing-library/react-native";

import { answers } from "../account/testing";
import type { Place } from "../places/photon";
import { placeName, usePlaceResorts } from "./usePlaceResorts";

// «Near Canazei» (TASK-549 part F1): the place a name is, then the resorts
// near it.

const API = "http://api";
const CANAZEI: Place = {
  label: "Canazei, Trentino-Alto Adige",
  point: [46.4769, 11.7708],
};

test("the place's own name, without its wider area", () => {
  expect(placeName(CANAZEI)).toBe("Canazei");
  expect(placeName({ label: "Livigno", point: [46.5, 10.1] })).toBe("Livigno");
});

test("a name that is a place: the resorts near it", async () => {
  const fetchFn: jest.Mock = answers({ status: 200, body: resorts });
  const placesFn = jest.fn(async () => [CANAZEI]);
  const { result } = await renderHook(() =>
    usePlaceResorts("Canazei", API, { fetchFn, apiKey: null, placesFn }),
  );
  await waitFor(() => expect(result.current.kind).toBe("ready"));
  expect(placesFn).toHaveBeenCalledWith("Canazei", fetchFn);
  expect(fetchFn.mock.calls[0][0]).toBe(`${API}/ski-resorts?lat=46.48&lon=11.77`);
  expect(result.current).toEqual({
    kind: "ready",
    place: "Canazei",
    resorts: resorts.resorts,
  });
});

test("no place, Photon silent or nothing asked: nothing to show", async () => {
  const fetchFn: jest.Mock = answers();
  const none = await renderHook(() =>
    usePlaceResorts("Xyzzy", API, { fetchFn, placesFn: async () => [] }),
  );
  const silent = await renderHook(() =>
    usePlaceResorts("Canazei", API, {
      fetchFn,
      placesFn: async () => {
        throw new Error("Photon answered 503");
      },
    }),
  );
  const nothing = await renderHook(() =>
    usePlaceResorts(null, API, { fetchFn, placesFn: async () => [CANAZEI] }),
  );
  expect(none.result.current).toEqual({ kind: "none" });
  expect(silent.result.current).toEqual({ kind: "none" });
  expect(nothing.result.current).toEqual({ kind: "none" });
  expect(fetchFn).not.toHaveBeenCalled();
});
