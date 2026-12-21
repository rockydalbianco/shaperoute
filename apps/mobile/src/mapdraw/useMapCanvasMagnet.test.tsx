import type { ImageRouteRequest, LatLon } from "@shaperoute/shared-types";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import { strokeMatchesOnServer } from "../api/strokeMatches";
import { matchStroke } from "../engine/matchOnPhone";
import { fromPlane } from "./plane";
import { type MapCanvasOptions, useMapCanvas } from "./useMapCanvas";

/** The magnet of «Draw on the map» (TASK-347 part E1, ADR-0300): there for
 * a figure asked anchored, «Roads» at first; a new position anchors every
 * stroke again with its `fit`, and «Draw route» asks with it. */

jest.mock("../api/imageOutlines", () => ({ requestImageOutline: jest.fn() }));
jest.mock("../api/strokeMatches", () => ({
  ...jest.requireActual<typeof import("../api/strokeMatches")>("../api/strokeMatches"),
  strokeMatchesOnServer: jest.fn(),
}));
jest.mock("../engine/matchOnPhone", () => ({
  ...jest.requireActual<typeof import("../engine/matchOnPhone")>(
    "../engine/matchOnPhone",
  ),
  matchStroke: jest.fn(async () => ({ kind: "none" })),
}));

const TRENTO: LatLon = [46.0671, 11.1214];
const MIDDLE: LatLon = [46.07, 11.13];
const PX_M = 2;

function setUp(options: Partial<MapCanvasOptions> = {}) {
  return renderHook(() =>
    useMapCanvas({
      apiUrl: "http://api.test",
      penUp: true,
      activity: "running",
      limitsM: [1000, 21_000],
      distanceM: 5000,
      start: TRENTO,
      ...options,
    }),
  );
}

/** A round line about 600 m wide around the middle. */
function roundLine(): LatLon[] {
  return Array.from({ length: 120 }, (_, i) => {
    const a = (2 * Math.PI * 0.97 * i) / 119;
    return fromPlane(MIDDLE, [600 * Math.cos(a), 600 * Math.sin(a)]);
  });
}

function fitSent(): (number | undefined)[] {
  return jest.mocked(matchStroke).mock.calls.map(([, request]) => request.fit);
}

beforeEach(() => {
  jest.mocked(strokeMatchesOnServer).mockReset();
  jest.mocked(matchStroke).mockClear();
});

test("a hand drawing starts on «Roads»; «Faithful» anchors it again tighter", async () => {
  jest.mocked(strokeMatchesOnServer).mockResolvedValue(true);
  const { result } = await setUp();
  expect(result.current.anchoring.magnet).toBeUndefined();
  await act(async () =>
    result.current.onCanvas({ type: "drawn", line: roundLine(), metresPerPx: PX_M }),
  );
  await waitFor(() =>
    expect((result.current.request as ImageRouteRequest).placement).toBe("anchored"),
  );
  expect(result.current.anchoring.magnet?.magnet).toBe("roads");
  expect("fit" in (result.current.request ?? {})).toBe(false);
  expect(fitSent().every((fit) => fit === undefined)).toBe(true);

  jest.mocked(matchStroke).mockClear();
  await act(async () => result.current.anchoring.magnet?.setMagnet("faithful"));
  expect(result.current.anchoring.magnet?.magnet).toBe("faithful");
  expect(result.current.request).toMatchObject({ placement: "anchored", fit: 0.3 });
  await waitFor(() => expect(matchStroke).toHaveBeenCalled());
  expect(fitSent().every((fit) => fit === 0.3)).toBe(true);
  // Sized from the route, it keeps the magnet.
  let sized: unknown = null;
  await act(async () => {
    sized = result.current.sizeTo(6000);
  });
  expect(sized).toMatchObject({ placement: "anchored", fit: 0.3 });
});

test("a shape has the magnet too, and asks with it", async () => {
  jest.mocked(strokeMatchesOnServer).mockResolvedValue(true);
  const { result } = await setUp();
  await act(async () => result.current.pick("heart"));
  expect(result.current.anchoring.magnet?.magnet).toBe("roads");
  await act(async () => result.current.anchoring.magnet?.setMagnet("normal"));
  await waitFor(() =>
    expect(result.current.request).toMatchObject({ placement: "anchored", fit: 0.6 }),
  );
  // A shape sends no strokes, whatever the magnet.
  expect(matchStroke).not.toHaveBeenCalled();
});

test("on the water, where nothing is anchored, no magnet", async () => {
  jest.mocked(strokeMatchesOnServer).mockResolvedValue(true);
  const { result } = await setUp({ activity: "paddling" });
  await act(async () => result.current.pick("heart"));
  expect(result.current.anchoring.magnet).toBeUndefined();
  expect("fit" in (result.current.request ?? {})).toBe(false);
});
