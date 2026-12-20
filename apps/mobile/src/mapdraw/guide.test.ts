import type { LatLon } from "@shaperoute/shared-types";
import { act, renderHook } from "@testing-library/react-native";

import {
  GUIDE_LONG_SIDE_PX,
  GUIDE_MAX_M,
  GUIDE_MIN_M,
  GUIDE_OPACITY,
  type Guide,
  guideCorners,
  guideResize,
  guideWidthM,
  movedGuide,
  pickGuide,
  type PickedGuide,
  placedGuide,
  useGuide,
} from "./guide";

// The photo to trace on «Draw on the map» (TASK-347 part E3): where it lies,
// how the fingers move it, and how it is chosen — never sent anywhere.

const PHOTO = { uri: "data:image/jpeg;base64,AAAA", aspect: 2 };
const TRENTO: LatLon = [46.07, 11.12];

const metresPerLat = (6_371_008.8 * Math.PI) / 180;

test("as wide as a circle of the distance round, within bounds", () => {
  expect(guideWidthM(5000)).toBeCloseTo(5000 / Math.PI);
  expect(guideWidthM(null)).toBe(1500);
  expect(guideWidthM(50)).toBe(GUIDE_MIN_M);
  expect(guideWidthM(1_000_000)).toBe(GUIDE_MAX_M);
});

test("put in the middle of the map, half see-through, to be moved first", () => {
  expect(placedGuide(PHOTO, TRENTO, 5000)).toEqual({
    ...PHOTO,
    centre: TRENTO,
    widthM: 5000 / Math.PI,
    opacity: GUIDE_OPACITY,
    adjusting: true,
  });
});

test("its corners north up, as wide as said and as high as its shape", () => {
  const guide: Guide = { ...placedGuide(PHOTO, TRENTO, null), widthM: 2000 };
  const [topLeft, topRight, bottomRight, bottomLeft] = guideCorners(guide);
  expect(topLeft[0]).toBe(topRight[0]);
  expect(bottomLeft[0]).toBe(bottomRight[0]);
  expect(topLeft[1]).toBe(bottomLeft[1]);
  // 1000 m high for a photo twice as wide as high.
  expect((topLeft[0] - bottomLeft[0]) * metresPerLat).toBeCloseTo(1000);
  const metresPerLon = Math.cos((TRENTO[0] * Math.PI) / 180) * metresPerLat;
  expect((topRight[1] - topLeft[1]) * metresPerLon).toBeCloseTo(2000);
  // Round its middle.
  expect((topLeft[0] + bottomRight[0]) / 2).toBeCloseTo(TRENTO[0]);
  expect((topLeft[1] + bottomRight[1]) / 2).toBeCloseTo(TRENTO[1]);
});

test("moved and sized as the fingers left it, within bounds", () => {
  const guide: Guide = { ...placedGuide(PHOTO, TRENTO, null), widthM: 2000 };
  const moved = movedGuide(guide, [0.01, -0.02], 1.5);
  expect(moved.centre[0]).toBeCloseTo(46.08);
  expect(moved.centre[1]).toBeCloseTo(11.1);
  expect(moved.widthM).toBe(3000);
  expect(movedGuide(guide, [0, 0], 1000).widthM).toBe(GUIDE_MAX_M);
  expect(movedGuide(guide, [0, 0], 0.001).widthM).toBe(GUIDE_MIN_M);
  expect(movedGuide(guide, [0, 0], Number.NaN).widthM).toBe(2000);
});

test("the long side down to the guide's size, the small ones left", () => {
  expect(guideResize(4032, 3024)).toEqual({ width: GUIDE_LONG_SIDE_PX });
  expect(guideResize(3024, 4032)).toEqual({ height: GUIDE_LONG_SIDE_PX });
  expect(guideResize(800, 600)).toBeNull();
});

type Picker = Parameters<typeof pickGuide>[0];
const asset = { uri: "file:///photo.heic", width: 4032, height: 3024 };

test("a photo from the library, shrunk: no base64 asked of the picker", async () => {
  const launch = jest.fn().mockResolvedValue({ canceled: false, assets: [asset] });
  const shrink = jest.fn().mockResolvedValue(PHOTO);
  const picked = await pickGuide(
    { launchImageLibraryAsync: launch } as unknown as Picker,
    shrink,
  );
  expect(picked).toEqual({ kind: "picked", photo: PHOTO });
  expect(launch).toHaveBeenCalledWith(
    expect.objectContaining({ mediaTypes: ["images"], base64: false }),
  );
  expect(shrink).toHaveBeenCalledWith(asset.uri, 4032, 3024);
});

test("cancelled, or a photo that does not open, never throws", async () => {
  const cancelled = jest.fn().mockResolvedValue({ canceled: true, assets: null });
  expect(
    await pickGuide({ launchImageLibraryAsync: cancelled } as unknown as Picker),
  ).toEqual({ kind: "cancelled" });
  const ok = jest.fn().mockResolvedValue({ canceled: false, assets: [asset] });
  expect(
    await pickGuide({ launchImageLibraryAsync: ok } as unknown as Picker, () =>
      Promise.reject(new Error("no")),
    ),
  ).toEqual({ kind: "failed" });
  const broken = jest.fn().mockRejectedValue(new Error("no picker"));
  expect(
    await pickGuide({ launchImageLibraryAsync: broken } as unknown as Picker),
  ).toEqual({ kind: "failed" });
});

function hook(picked: PickedGuide, centre: LatLon | null = TRENTO) {
  const pick = jest.fn().mockResolvedValue(picked);
  return renderHook(() => useGuide(() => centre, 5000, pick));
}

test("chosen, the photo is in the middle of the map, then moved and shown less", async () => {
  const { result } = await hook({ kind: "picked", photo: PHOTO });
  expect(result.current.guide).toBeNull();
  await act(async () => result.current.choose());
  expect(result.current.guide).toMatchObject({ centre: TRENTO, adjusting: true });
  await act(async () => result.current.move([0.01, 0], 2));
  expect(result.current.guide?.centre[0]).toBeCloseTo(46.08);
  expect(result.current.guide?.widthM).toBeCloseTo((2 * 5000) / Math.PI);
  await act(async () => result.current.adjust(false));
  await act(async () => result.current.show(0.3));
  expect(result.current.guide).toMatchObject({ adjusting: false, opacity: 0.3 });
  await act(async () => result.current.remove());
  expect(result.current.guide).toBeNull();
});

test("a photo that does not open says so; a new try clears it", async () => {
  const { result } = await hook({ kind: "failed" });
  await act(async () => result.current.choose());
  expect(result.current.failed).toBe(true);
  expect(result.current.guide).toBeNull();
  await act(async () => result.current.remove());
  expect(result.current.failed).toBe(false);
});

test("cancelled, or with no map yet, nothing changes", async () => {
  const cancelled = await hook({ kind: "cancelled" });
  await act(async () => cancelled.result.current.choose());
  expect(cancelled.result.current.guide).toBeNull();
  const nowhere = await hook({ kind: "picked", photo: PHOTO }, null);
  await act(async () => nowhere.result.current.choose());
  expect(nowhere.result.current.guide).toBeNull();
});

test("with no photo, moving, showing and placing do nothing", async () => {
  const { result } = await hook({ kind: "cancelled" });
  await act(async () => {
    result.current.move([1, 1], 2);
    result.current.show(0.75);
    result.current.adjust(true);
  });
  expect(result.current.guide).toBeNull();
});

// On the canvas of «Draw on the map»: the photo from the library, shrunk,
// lies in the middle of the map under the figure; the page's moves move it.
jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: "file:///photo.heic", width: 4032, height: 3024 }],
  })),
}));
jest.mock("expo-image-manipulator", () => {
  const saved = { base64: "BBBB", width: 1024, height: 768 };
  type MockContext = { resize: jest.Mock; renderAsync: jest.Mock };
  const context: MockContext = {
    resize: jest.fn((): MockContext => context),
    renderAsync: jest.fn(async () => ({ saveAsync: jest.fn(async () => saved) })),
  };
  return {
    SaveFormat: { JPEG: "jpeg" },
    ImageManipulator: { manipulate: jest.fn(() => context) },
  };
});
jest.mock("../api/imageOutlines", () => ({ requestImageOutline: jest.fn() }));

test("on the canvas: chosen, shrunk, under the figure, moved by the page", async () => {
  const { useMapCanvas } =
    jest.requireActual<typeof import("./useMapCanvas")>("./useMapCanvas");
  const view = await renderHook(() =>
    useMapCanvas({
      apiUrl: "http://api.test",
      penUp: true,
      activity: "running",
      limitsM: [1000, 21_000],
      distanceM: 5000,
      start: TRENTO,
    }),
  );
  expect(view.result.current.canvas.guide).toBeUndefined();
  const MIDDLE: LatLon = [46.08, 11.14];
  await act(async () =>
    view.result.current.onCanvas({ type: "centre", point: MIDDLE }),
  );
  await act(async () => view.result.current.guide.choose());
  const shown = view.result.current.canvas.guide;
  expect(shown).toMatchObject({
    url: "data:image/jpeg;base64,BBBB",
    opacity: GUIDE_OPACITY,
    adjusting: true,
  });
  const middleOf = (corners: LatLon[]) => [
    (corners[0][0] + corners[2][0]) / 2,
    (corners[0][1] + corners[2][1]) / 2,
  ];
  expect(middleOf(shown!.corners)[0]).toBeCloseTo(MIDDLE[0]);
  expect(middleOf(shown!.corners)[1]).toBeCloseTo(MIDDLE[1]);
  await act(async () =>
    view.result.current.onCanvas({ type: "guide", by: [0.01, 0], factor: 1 }),
  );
  expect(middleOf(view.result.current.canvas.guide!.corners)[0]).toBeCloseTo(46.09);
  // Never part of the drawing, nor of the request.
  expect(view.result.current.placed).toBeNull();
  expect(view.result.current.request).toBeNull();
  await act(async () => view.result.current.guide.remove());
  expect(view.result.current.canvas.guide).toBeUndefined();
});
