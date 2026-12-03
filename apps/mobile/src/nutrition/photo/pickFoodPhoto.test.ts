import type { ImagePickerAsset, ImagePickerResult } from "expo-image-picker";

import {
  FOOD_PHOTO_OPTIONS,
  FOOD_PHOTO_QUALITIES,
  foodPhotoSide,
  pickFoodPhoto,
} from "./pickFoodPhoto";

// The photo of a meal from the library (TASK-489 part M): at most 1024 px
// and a JPEG written again, before anything is sent.

function picker(result: ImagePickerResult | Error) {
  return {
    launchImageLibraryAsync: jest.fn(async () => {
      if (result instanceof Error) {
        throw result;
      }
      return result;
    }),
  };
}

function chosen(asset: Partial<ImagePickerAsset>): ImagePickerResult {
  return {
    canceled: false,
    assets: [{ uri: "file:///library/meal.heic", width: 4032, height: 3024, ...asset }],
  };
}

/** A JPEG of `bytes` bytes, in base64. */
function jpeg(bytes: number): string {
  return "A".repeat(Math.ceil(bytes / 3) * 4);
}

function shrinker(...sizes: number[]) {
  return jest.fn(async (_uri: string, _width: number, _height: number, _q: number) => ({
    uri: "file:///cache/ImageManipulator/meal.jpg",
    base64: jpeg(sizes.shift() ?? 0),
    width: 1024,
    height: 768,
  }));
}

test("the long side comes down to 1024 px, and a small photo is not made larger", () => {
  expect(foodPhotoSide(4032, 3024)).toEqual({ width: 1024 });
  expect(foodPhotoSide(3024, 4032)).toEqual({ height: 1024 });
  expect(foodPhotoSide(1024, 768)).toBeNull();
  expect(foodPhotoSide(640, 480)).toBeNull();
});

test("the photo is asked whole, without the shot's data, from the library", async () => {
  const library = picker(chosen({}));
  await pickFoodPhoto(library, shrinker(200_000));
  expect(library.launchImageLibraryAsync).toHaveBeenCalledWith(FOOD_PHOTO_OPTIONS);
  expect(FOOD_PHOTO_OPTIONS).toMatchObject({
    mediaTypes: ["images"],
    exif: false,
    allowsEditing: false,
  });
});

test("the photo chosen is written again as a JPEG before it goes", async () => {
  const shrink = shrinker(200_000);
  const picked = await pickFoodPhoto(picker(chosen({})), shrink);
  expect(picked).toEqual({
    kind: "picked",
    photo: {
      uri: "file:///cache/ImageManipulator/meal.jpg",
      base64: jpeg(200_000),
      width: 1024,
      height: 768,
    },
  });
  expect(shrink).toHaveBeenCalledTimes(1);
  expect(shrink).toHaveBeenCalledWith(
    "file:///library/meal.heic",
    4032,
    3024,
    FOOD_PHOTO_QUALITIES[0],
  );
});

test("a photo over the API's megabyte is compressed more, until it fits", async () => {
  const shrink = shrinker(1_200_000, 900_000);
  const picked = await pickFoodPhoto(picker(chosen({})), shrink);
  expect(picked.kind).toBe("picked");
  expect(shrink.mock.calls.map((call) => call[3])).toEqual([0.8, 0.6]);
});

test("a photo that never fits is too large; nothing is sent", async () => {
  const shrink = shrinker(1_500_000, 1_300_000, 1_100_000);
  expect(await pickFoodPhoto(picker(chosen({})), shrink)).toEqual({
    kind: "too_large",
  });
  expect(shrink).toHaveBeenCalledTimes(FOOD_PHOTO_QUALITIES.length);
});

test("closing the library, a library that fails and a photo that cannot be read", async () => {
  const shrink = shrinker(200_000);
  expect(await pickFoodPhoto(picker({ canceled: true, assets: null }), shrink)).toEqual(
    { kind: "cancelled" },
  );
  expect(await pickFoodPhoto(picker(new Error("no library")), shrink)).toEqual({
    kind: "pick_failed",
  });
  expect(await pickFoodPhoto(picker({ canceled: false, assets: [] }), shrink)).toEqual({
    kind: "pick_failed",
  });
  const broken = jest.fn(async () => {
    throw new Error("not a picture");
  });
  expect(await pickFoodPhoto(picker(chosen({})), broken)).toEqual({
    kind: "pick_failed",
  });
  expect(shrink).not.toHaveBeenCalled();
});
