import type * as ImagePicker from "expo-image-picker";

import {
  PHOTO_OPTIONS,
  PHOTO_SIDE,
  photoSide,
  pickPhoto,
  type ShrinkPhoto,
} from "./pickPhoto";

const ASSET = { uri: "file:///me.heic", width: 3024, height: 3024 };

function picker({
  result = { canceled: false, assets: [ASSET] } as unknown,
  granted = true,
  fails = false,
} = {}) {
  const launch = jest.fn(async () => {
    if (fails) {
      throw new Error("no picker");
    }
    return result as ImagePicker.ImagePickerResult;
  });
  return {
    launchImageLibraryAsync: launch,
    launchCameraAsync: jest.fn(launch),
    requestCameraPermissionsAsync: jest.fn(
      async () => ({ granted }) as ImagePicker.CameraPermissionResponse,
    ),
  };
}

const shrink: ShrinkPhoto = jest.fn(async () => "aGVsbG8=");

test("the long side goes to 512 px, and a small picture stays as it is", () => {
  expect(PHOTO_SIDE).toBe(512);
  expect(photoSide(3024, 3024)).toEqual({ width: 512 });
  expect(photoSide(3000, 4000)).toEqual({ height: 512 });
  expect(photoSide(512, 512)).toBeNull();
  expect(photoSide(300, 200)).toBeNull();
});

test("a picture from the library is cropped by the phone, then shrunk to a JPEG", async () => {
  const fake = picker();
  expect(await pickPhoto("library", fake, shrink)).toEqual({
    kind: "picked",
    base64: "aGVsbG8=",
  });
  expect(fake.launchImageLibraryAsync).toHaveBeenCalledWith(PHOTO_OPTIONS);
  expect(fake.requestCameraPermissionsAsync).not.toHaveBeenCalled();
  expect(shrink).toHaveBeenCalledWith(ASSET.uri, ASSET.width, ASSET.height);
  expect(PHOTO_OPTIONS).toMatchObject({
    base64: false,
    allowsEditing: true,
    aspect: [1, 1],
    exif: false,
  });
});

test("the camera asks first; refused, it says so", async () => {
  const fake = picker({ granted: false });
  expect(await pickPhoto("camera", fake, shrink)).toEqual({ kind: "denied" });
  expect(fake.launchCameraAsync).not.toHaveBeenCalled();
  const allowed = picker();
  expect((await pickPhoto("camera", allowed, shrink)).kind).toBe("picked");
  expect(allowed.launchCameraAsync).toHaveBeenCalledWith(PHOTO_OPTIONS);
});

test("cancelled, failed, empty, unshrinkable and too large pictures", async () => {
  const cancelled = picker({ result: { canceled: true, assets: null } });
  expect(await pickPhoto("library", cancelled, shrink)).toEqual({ kind: "cancelled" });
  expect(await pickPhoto("library", picker({ fails: true }), shrink)).toEqual({
    kind: "pick_failed",
  });
  const none = { canceled: false, assets: [] };
  expect(await pickPhoto("library", picker({ result: none }), shrink)).toEqual({
    kind: "pick_failed",
  });
  const broken: ShrinkPhoto = async () => {
    throw new Error("no JPEG");
  };
  expect(await pickPhoto("library", picker(), broken)).toEqual({
    kind: "pick_failed",
  });
  // 13 333 340 characters of base64: 10 000 005 bytes.
  const huge: ShrinkPhoto = async () => "A".repeat(13_333_340);
  expect(await pickPhoto("library", picker(), huge)).toEqual({ kind: "too_large" });
});
