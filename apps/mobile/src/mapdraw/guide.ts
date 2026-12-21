import type { LatLon } from "@shaperoute/shared-types";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useState } from "react";

/**
 * The guide of «Draw on the map» (TASK-347 part E3, the user's choice of
 * 2026-12-04: «Sì, versione semplice»): a photo laid over the map, see-
 * through, to trace by hand with «Draw» and «Line». The fingers move and
 * size it as with «Move»; one setting says how much of it shows. It stays
 * on the phone — never sent to the server, never part of the drawing — and
 * goes with «Draw route».
 */

/** The photo, shrunk to at most this on its long side: enough to trace,
 * light enough for the map page. */
export const GUIDE_LONG_SIDE_PX = 1024;
const GUIDE_QUALITY = 0.7;

/** How much of the photo shows, three steps; the middle one first. */
export const GUIDE_OPACITIES = [0.3, 0.5, 0.75] as const;
export type GuideOpacity = (typeof GUIDE_OPACITIES)[number];
export const GUIDE_OPACITY: GuideOpacity = 0.5;

/** How wide the photo may be on the map, in metres. */
export const GUIDE_MIN_M = 100;
export const GUIDE_MAX_M = 30_000;
/** Without a distance yet: about a 5 km figure. */
const GUIDE_FIRST_M = 1500;

/** The photo as the map page draws it: a JPEG as a data URI, and its width
 * over its height. */
export type GuidePhoto = { uri: string; aspect: number };

export type Guide = GuidePhoto & {
  /** The middle of the photo on the map, and how wide it is there. */
  centre: LatLon;
  widthM: number;
  opacity: GuideOpacity;
  /** While on, the fingers move and size the photo, not the drawing. */
  adjusting: boolean;
};

const EARTH_RADIUS_M = 6_371_008.8;
const RAD = Math.PI / 180;
/** Metres in a degree of latitude, and of longitude at `lat`. */
const metresPerLat = EARTH_RADIUS_M * RAD;
const metresPerLon = (lat: number) => Math.cos(lat * RAD) * EARTH_RADIUS_M * RAD;

const within = (m: number) => Math.min(GUIDE_MAX_M, Math.max(GUIDE_MIN_M, m));

/** As wide as a circle of `distanceM` round: the figure drawn over it is
 * about that size. */
export function guideWidthM(distanceM: number | null): number {
  return distanceM === null || !(distanceM > 0)
    ? GUIDE_FIRST_M
    : within(distanceM / Math.PI);
}

/** The photo put in the middle of the map, to be moved where it goes. */
export function placedGuide(
  photo: GuidePhoto,
  centre: LatLon,
  distanceM: number | null,
): Guide {
  return {
    ...photo,
    centre,
    widthM: guideWidthM(distanceM),
    opacity: GUIDE_OPACITY,
    adjusting: true,
  };
}

/** The photo's corners on the map, north up: top left, top right, bottom
 * right, bottom left — the order of MapLibre's image source. */
export function guideCorners(guide: Guide): LatLon[] {
  const [lat, lon] = guide.centre;
  const halfLat = guide.widthM / guide.aspect / 2 / metresPerLat;
  const halfLon = guide.widthM / 2 / metresPerLon(lat);
  return [
    [lat + halfLat, lon - halfLon],
    [lat + halfLat, lon + halfLon],
    [lat - halfLat, lon + halfLon],
    [lat - halfLat, lon - halfLon],
  ];
}

/** The photo moved by `by` (degrees of latitude and longitude) and sized
 * `factor` times, as the fingers left it. */
export function movedGuide(guide: Guide, by: LatLon, factor: number): Guide {
  const size = Number.isFinite(factor) && factor > 0 ? factor : 1;
  return {
    ...guide,
    centre: [guide.centre[0] + by[0], guide.centre[1] + by[1]],
    widthM: within(guide.widthM * size),
  };
}

export type PickedGuide =
  { kind: "picked"; photo: GuidePhoto } | { kind: "cancelled" } | { kind: "failed" };

type Picker = Pick<typeof ImagePicker, "launchImageLibraryAsync">;

/** The long side down to `GUIDE_LONG_SIDE_PX`: the other follows. */
export function guideResize(
  width: number,
  height: number,
): { width: number } | { height: number } | null {
  if (Math.max(width, height) <= GUIDE_LONG_SIDE_PX) {
    return null;
  }
  return width >= height
    ? { width: GUIDE_LONG_SIDE_PX }
    : { height: GUIDE_LONG_SIDE_PX };
}

async function shrunk(uri: string, width: number, height: number): Promise<GuidePhoto> {
  const context = ImageManipulator.manipulate(uri);
  const resize = guideResize(width, height);
  const image = await (
    resize === null ? context : context.resize(resize)
  ).renderAsync();
  const saved = await image.saveAsync({
    compress: GUIDE_QUALITY,
    format: SaveFormat.JPEG,
    base64: true,
  });
  if (!saved.base64 || !(saved.width > 0) || !(saved.height > 0)) {
    throw new Error("no photo");
  }
  return {
    uri: `data:image/jpeg;base64,${saved.base64}`,
    aspect: saved.width / saved.height,
  };
}

/** Lets the user choose a photo from the library to trace. The library
 * needs no permission on iOS. Never throws. */
export async function pickGuide(
  picker: Picker = ImagePicker,
  shrink: typeof shrunk = shrunk,
): Promise<PickedGuide> {
  try {
    const result = await picker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      base64: false,
      quality: 1,
      allowsEditing: false,
      exif: false,
    });
    if (result.canceled) {
      return { kind: "cancelled" };
    }
    const asset = result.assets[0];
    if (!asset) {
      return { kind: "failed" };
    }
    return {
      kind: "picked",
      photo: await shrink(asset.uri, asset.width, asset.height),
    };
  } catch {
    return { kind: "failed" };
  }
}

/** The guide and what «Trace» does with it. */
export type GuideState = {
  guide: Guide | null;
  /** «Trace a photo»: a photo from the library, in the middle of the map. */
  choose: () => void;
  /** The fingers on the photo, or back on the drawing. */
  adjust: (on: boolean) => void;
  /** How much of it shows. */
  show: (opacity: GuideOpacity) => void;
  /** No photo any more. */
  remove: () => void;
  /** The photo chosen could not be opened. */
  failed: boolean;
};

/**
 * The guide of a canvas: put where `centre()` says the map is, as wide as
 * `distanceM` makes a figure, moved by the page with `move`.
 */
export function useGuide(
  centre: () => LatLon | null,
  distanceM: number | null,
  pick: () => Promise<PickedGuide> = pickGuide,
): GuideState & { move: (by: LatLon, factor: number) => void } {
  const [guide, setGuide] = useState<Guide | null>(null);
  const [failed, setFailed] = useState(false);
  const choose = useCallback(() => {
    setFailed(false);
    void pick().then((picked) => {
      if (picked.kind === "failed") {
        setFailed(true);
        return;
      }
      const middle = centre();
      if (picked.kind === "picked" && middle !== null) {
        setGuide(placedGuide(picked.photo, middle, distanceM));
      }
    });
  }, [centre, distanceM, pick]);
  const adjust = useCallback(
    (on: boolean) =>
      setGuide((now) => (now === null ? now : { ...now, adjusting: on })),
    [],
  );
  const show = useCallback(
    (opacity: GuideOpacity) =>
      setGuide((now) => (now === null ? now : { ...now, opacity })),
    [],
  );
  const remove = useCallback(() => {
    setGuide(null);
    setFailed(false);
  }, []);
  const move = useCallback(
    (by: LatLon, factor: number) =>
      setGuide((now) => (now === null ? now : movedGuide(now, by, factor))),
    [],
  );
  return { guide, choose, adjust, show, remove, failed, move };
}
