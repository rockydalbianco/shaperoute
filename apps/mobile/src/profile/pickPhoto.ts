import { MAX_IMAGE_BYTES } from "@shaperoute/shared-types";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

import { base64Bytes, type ImageSource } from "../route/pickImage";

/** The side a profile or group picture leaves the phone at (TASK-537,
 * O15): twice the 256 px the API keeps, so nothing that shows is lost and
 * the upload is tens of KB instead of a few MB. */
export const PHOTO_SIDE = 512;
export const PHOTO_QUALITY = 0.7;

export type PickedPhoto =
  | { kind: "picked"; base64: string }
  | { kind: "cancelled" }
  /** The camera was refused: it can be allowed in the phone's Settings. */
  | { kind: "denied" }
  | { kind: "too_large" }
  | { kind: "pick_failed" };

/**
 * A profile picture is a square: the phone's own editor crops it, so the
 * person chooses what stays in. The picker hands over the cropped file; the
 * shrinking below makes the JPEG in base64 (TASK-537).
 */
export const PHOTO_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  base64: false,
  quality: 1,
  allowsEditing: true,
  aspect: [1, 1],
  exif: false,
};

export type ShrinkPhoto = (
  uri: string,
  width: number,
  height: number,
) => Promise<string>;

/** The side to give the manipulator: the long one, so the other follows;
 * null when the picture is small enough already. */
export function photoSide(
  width: number,
  height: number,
): { width: number } | { height: number } | null {
  if (Math.max(width, height) <= PHOTO_SIDE) {
    return null;
  }
  return width >= height ? { width: PHOTO_SIDE } : { height: PHOTO_SIDE };
}

/** At most PHOTO_SIDE px on its long side, never larger, a JPEG (a HEIC of
 * the phone too) without EXIF, in base64. */
export async function shrinkProfilePhoto(
  uri: string,
  width: number,
  height: number,
): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  const side = photoSide(width, height);
  const image = await (side === null ? context : context.resize(side)).renderAsync();
  const saved = await image.saveAsync({
    base64: true,
    compress: PHOTO_QUALITY,
    format: SaveFormat.JPEG,
  });
  if (!saved.base64) {
    throw new Error("The picture could not be made a JPEG.");
  }
  return saved.base64;
}

/**
 * Lets the user choose a picture or take a photo for the profile
 * (TASK-178) or a group, and shrinks it. The library needs no permission on iOS: the system picker
 * only hands over the one chosen. Never throws.
 */
export async function pickPhoto(
  source: ImageSource,
  picker: Pick<
    typeof ImagePicker,
    "launchImageLibraryAsync" | "launchCameraAsync" | "requestCameraPermissionsAsync"
  > = ImagePicker,
  shrink: ShrinkPhoto = shrinkProfilePhoto,
): Promise<PickedPhoto> {
  let result: ImagePicker.ImagePickerResult;
  try {
    if (source === "camera") {
      const permission = await picker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        return { kind: "denied" };
      }
      result = await picker.launchCameraAsync(PHOTO_OPTIONS);
    } else {
      result = await picker.launchImageLibraryAsync(PHOTO_OPTIONS);
    }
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
  let base64: string;
  try {
    base64 = await shrink(asset.uri, asset.width, asset.height);
  } catch {
    return { kind: "pick_failed" };
  }
  if (base64Bytes(base64) > MAX_IMAGE_BYTES) {
    return { kind: "too_large" };
  }
  return { kind: "picked", base64 };
}
