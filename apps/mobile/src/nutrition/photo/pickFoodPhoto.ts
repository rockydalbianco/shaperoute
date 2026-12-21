import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

import { base64Bytes } from "../../route/pickImage";
import { FOOD_PHOTO_LIMITS } from "./foodPhotoApi";

/**
 * The photo of a meal, chosen from the library (TASK-489 part M, ADR-0397
 * note 10): made at most 1024 px on its long side and written again as a
 * JPEG before anything is sent, so it weighs little and carries none of
 * the shot's own data (place, time, phone). The same file is what the
 * phone keeps beside the meal (mealPhotos.ts).
 *
 * From the library only: the system picker asks no permission and hands
 * over the one photo chosen. Taking a photo inside MuW comes with the
 * native build (part M6).
 */

/** The photo as it goes to the API and as the phone keeps it. */
export type FoodPhoto = {
  /** The JPEG among the phone's temporary files. */
  uri: string;
  base64: string;
  width: number;
  height: number;
};

export type PickedFoodPhoto =
  | { kind: "picked"; photo: FoodPhoto }
  | { kind: "cancelled" }
  /** Still over the API's size at the strongest compression. */
  | { kind: "too_large" }
  | { kind: "pick_failed" };

/** The photo comes whole and is made smaller below: the picker's own
 * compression would keep its size in pixels. */
export const FOOD_PHOTO_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  base64: false,
  quality: 1,
  allowsEditing: false,
  exif: false,
};

/** How much the JPEG is compressed: the first that fits the API's size. A
 * photo of 1024 px fits at the first; the others are for the odd one. */
export const FOOD_PHOTO_QUALITIES = [0.8, 0.6, 0.4] as const;

/** The side to give the manipulator: the long one, so the other follows;
 * null when the photo is small enough already. */
export function foodPhotoSide(
  width: number,
  height: number,
): { width: number } | { height: number } | null {
  if (Math.max(width, height) <= FOOD_PHOTO_LIMITS.side) {
    return null;
  }
  return width >= height
    ? { width: FOOD_PHOTO_LIMITS.side }
    : { height: FOOD_PHOTO_LIMITS.side };
}

/** The photo at `uri` as a JPEG of at most 1024 px, never made larger. A
 * small JPEG is written again too: what goes is never the file chosen. */
export async function shrinkFoodPhoto(
  uri: string,
  width: number,
  height: number,
  quality: number,
): Promise<FoodPhoto> {
  const context = ImageManipulator.manipulate(uri);
  const side = foodPhotoSide(width, height);
  const image = await (side === null ? context : context.resize(side)).renderAsync();
  const saved = await image.saveAsync({
    base64: true,
    compress: quality,
    format: SaveFormat.JPEG,
  });
  if (!saved.base64) {
    throw new Error("The photo could not be made a JPEG.");
  }
  return {
    uri: saved.uri,
    base64: saved.base64,
    width: saved.width,
    height: saved.height,
  };
}

type Picker = Pick<typeof ImagePicker, "launchImageLibraryAsync">;

/**
 * Lets the user choose the photo of a meal and makes it what the API
 * takes. Never throws.
 */
export async function pickFoodPhoto(
  picker: Picker = ImagePicker,
  shrink: typeof shrinkFoodPhoto = shrinkFoodPhoto,
): Promise<PickedFoodPhoto> {
  let result: ImagePicker.ImagePickerResult;
  try {
    result = await picker.launchImageLibraryAsync(FOOD_PHOTO_OPTIONS);
  } catch {
    return { kind: "pick_failed" };
  }
  if (result.canceled) {
    return { kind: "cancelled" };
  }
  const asset = result.assets[0];
  if (!asset) {
    return { kind: "pick_failed" };
  }
  try {
    for (const quality of FOOD_PHOTO_QUALITIES) {
      const photo = await shrink(asset.uri, asset.width, asset.height, quality);
      if (base64Bytes(photo.base64) <= FOOD_PHOTO_LIMITS.bytes) {
        return { kind: "picked", photo };
      }
    }
  } catch {
    return { kind: "pick_failed" };
  }
  return { kind: "too_large" };
}
